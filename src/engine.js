import { SuperSonic } from 'supersonic-scsynth';
import { FX_DEFS, SYNTH_DEFS, defaultsForFx, getTrackParam } from './state.js';

const ALL_SYNTHDEFS = [
  'dtSampleMono', 'dtSampleStereo',
  'dtSampleRevMono', 'dtSampleRevStereo',
  'dtSampleGranMono', 'dtSampleGranStereo',
  'dtMaster',
  ...Object.keys(FX_DEFS),
  ...Object.keys(SYNTH_DEFS),
];

const FX_BUS = { rev: 16, eq: 18, res: 20, del: 22, master: 24 };
const FX_NODE = { rev: 100, eq: 101, res: 102, del: 103, master: 104 };
const GROUP_SRC = 10;
const GROUP_FX = 11;
const GROUP_MASTER = 12;

export class AudioEngine {
  constructor() {
    this.sonic = null;
    this.ready = false;
    this.audioCtx = null;
    this._capProc = null;
    this._capMute = null;
    this._capChunksL = [];
    this._capChunksR = [];
  }

  async init(state) {
    const base = import.meta.env.BASE_URL || './';
    this.sonic = new SuperSonic({
      baseURL: `${base}supersonic/dist/`,
      coreBaseURL: `${base}supersonic/core/`,
      synthdefBaseURL: `${base}synthdefs/`,
      sampleBaseURL: `${base}snds/`,
    });
    await this.sonic.init();
    this.audioCtx = this.sonic.audioContext || new AudioContext();

    for (const defName of ALL_SYNTHDEFS) {
      await this.sonic.loadSynthDef(defName);
    }

    // Create source -> FX -> master group hierarchy
    this.sonic.send('/g_new', GROUP_SRC, 0, 0);
    this.sonic.send('/g_new', GROUP_FX, 3, GROUP_SRC);
    this.sonic.send('/g_new', GROUP_MASTER, 3, GROUP_FX);

    // Spawn persistent FX & master synths
    for (const slotKey of ['rev', 'eq', 'res', 'del']) {
      const defName = state.fxSlotDefs[slotKey];
      const args = Object.entries(state.fxParams[slotKey]).flat();
      this.sonic.send('/s_new', defName, FX_NODE[slotKey], 0, GROUP_FX, 'inBus', FX_BUS[slotKey], 'out', FX_BUS.master, ...args);
    }
    this.sonic.send('/s_new', 'dtMaster', FX_NODE.master, 0, GROUP_MASTER, 'inBus', FX_BUS.master, 'out', 0, 'vol', state.masterVol);

    this.ready = true;
  }

  setMasterVol(vol) {
    if (!this.ready) return;
    this.sonic.send('/n_set', FX_NODE.master, 'vol', vol);
  }

  setFxParam(fxKey, param, val) {
    if (!this.ready) return;
    this.sonic.send('/n_set', FX_NODE[fxKey], param, val);
  }

  swapFxSlot(state, slotKey, fxDefName) {
    if (!FX_DEFS[fxDefName]) return;
    const params = defaultsForFx(fxDefName);
    state.fxSlotDefs[slotKey] = fxDefName;
    state.fxParams[slotKey] = params;
    state.activeFxEdit = slotKey;
    state.fxKnobPage = 0;

    if (this.ready) {
      this.sonic.send('/n_free', FX_NODE[slotKey]);
      const args = Object.entries(params).flat();
      this.sonic.send('/s_new', fxDefName, FX_NODE[slotKey], 0, GROUP_FX, 'inBus', FX_BUS[slotKey], 'out', FX_BUS.master, ...args);
    }
  }

  async loadSampleFile(track, file) {
    const arrayBuf = await file.arrayBuffer();
    const ctx = this.audioCtx || new AudioContext();
    const audioBuf = await ctx.decodeAudioData(arrayBuf);
    const numChannels = Math.min(2, audioBuf.numberOfChannels);
    const duration = audioBuf.duration;
    const waveform = extractPeaks(audioBuf, 128);

    track.mode = 'sample';
    track.name = file.name;
    track.duration = duration;
    track.numChannels = numChannels;
    track.waveform = waveform;
    track.len = Math.max(0.02, duration);
    track.synthDef = null;

    if (this.ready) {
      await this.sonic.loadSample(track.bufnum, arrayBuf);
    }
  }

  async loadSampleUrl(track, filename) {
    const base = import.meta.env.BASE_URL || './';
    const url = `${base}snds/${filename.split('/').map(encodeURIComponent).join('/')}`;
    const res = await fetch(url);
    const arrayBuf = await res.arrayBuffer();
    const ctx = this.audioCtx || new AudioContext();
    const audioBuf = await ctx.decodeAudioData(arrayBuf);
    const numChannels = Math.min(2, audioBuf.numberOfChannels);
    const duration = audioBuf.duration;

    track.mode = 'sample';
    track.name = filename.split('/').pop();
    track.duration = duration;
    track.numChannels = numChannels;
    track.waveform = extractPeaks(audioBuf, 128);
    track.len = Math.max(0.02, duration);
    track.synthDef = null;

    if (this.ready) {
      await this.sonic.loadSample(track.bufnum, filename);
    }
  }

  loadSynthDef(track, defName) {
    const specs = SYNTH_DEFS[defName];
    if (!specs) return;
    track.mode = 'synth';
    track.name = `\\${defName.toUpperCase()}`;
    track.synthDef = defName;
    track.waveform = null;
    track.duration = 0;
    track.synthArgs = {};
    for (const s of specs) {
      track.synthArgs[s.key] = s.def;
    }
  }

  fireTrack(state, idx, step = null) {
    const hasSolo = state.soloedTracks?.some(Boolean);
    if (!this.ready || (hasSolo ? !state.soloedTracks[idx] : state.mutedTracks[idx])) return;
    const trk = state.tracks[idx];
    const prob = getTrackParam(state, idx, 'prob', step) ?? 100;
    if (step !== null && Math.random() * 100 >= prob) return;

    const fxArgs = [
      'out', FX_BUS.master,
      'revBus', FX_BUS.rev, 'eqBus', FX_BUS.eq, 'resBus', FX_BUS.res, 'delBus', FX_BUS.del,
      'revAmt', getTrackParam(state, idx, 'revAmt', step),
      'eqAmt', getTrackParam(state, idx, 'eqAmt', step),
      'resAmt', getTrackParam(state, idx, 'resAmt', step),
      'delAmt', getTrackParam(state, idx, 'delAmt', step),
    ];

    if (trk.mode === 'synth' && trk.synthDef) {
      const specs = SYNTH_DEFS[trk.synthDef] || [];
      const synthArgs = specs.flatMap((s) => [s.key, getTrackParam(state, idx, s.key, step)]);
      this.sonic.send('/s_new', trk.synthDef, -1, 0, GROUP_SRC, ...fxArgs, ...synthArgs);
    } else if (trk.mode === 'sample' && trk.duration > 0) {
      const eng = trk.sampleEngine || 'main';
      const isMono = trk.numChannels === 1;
      let defName = isMono ? 'dtSampleMono' : 'dtSampleStereo';
      if (eng === 'reverse') defName = isMono ? 'dtSampleRevMono' : 'dtSampleRevStereo';
      else if (eng === 'granular') defName = isMono ? 'dtSampleGranMono' : 'dtSampleGranStereo';
      const pStart = getTrackParam(state, idx, 'startPos', step);
      const pRateRand = getTrackParam(state, idx, 'rateRand', step) ?? 0;
      const pRate = getTrackParam(state, idx, 'rate', step);
      const pGrainFreq = getTrackParam(state, idx, 'grainFreq', step) ?? 14.0;
      const pStretch = getTrackParam(state, idx, 'stretch', step) ?? 1.0;
      this.sonic.send(
        '/s_new', defName, -1, 0, GROUP_SRC,
        'bufnum', trk.bufnum,
        'amp', getTrackParam(state, idx, 'amp', step),
        'rate', pRate,
        'rateRand', pRateRand,
        'grainFreq', pGrainFreq,
        'stretch', pStretch,
        'startPos', pStart,
        'atk', getTrackParam(state, idx, 'atk', step),
        'len', getTrackParam(state, idx, 'len', step),
        'rel', getTrackParam(state, idx, 'rel', step),
        'lvl0', getTrackParam(state, idx, 'lvl0', step) ?? trk.envLvls[0],
        'lvl1', getTrackParam(state, idx, 'lvl1', step) ?? trk.envLvls[1],
        'lvl2', getTrackParam(state, idx, 'lvl2', step) ?? trk.envLvls[2],
        'lvl3', getTrackParam(state, idx, 'lvl3', step) ?? trk.envLvls[3],
        ...fxArgs
      );
      const basePlayRate = Math.abs(pStretch - 1.0) > 0.005 ? 1 / pStretch : pRate;
      trk.playStartTime = performance.now() / 1000;
      trk.playEngine = eng;
      trk.playGrainFreq = pGrainFreq;
      if (eng === 'reverse') {
        trk.playStartPos = Math.max(0, Math.min(1, 1 - pStart));
        trk.playRate = -basePlayRate;
      } else {
        trk.playStartPos = pStart;
        trk.playRate = basePlayRate;
      }
    }
  }

  startWavCapture() {
    if (!this.ready || !this.sonic?.node || !this.audioCtx) return false;
    this._capChunksL = [];
    this._capChunksR = [];
    const proc = this.audioCtx.createScriptProcessor(4096, 2, 2);
    const mute = this.audioCtx.createGain();
    mute.gain.value = 0;
    proc.onaudioprocess = (ev) => {
      const inL = ev.inputBuffer.getChannelData(0);
      const inR = ev.inputBuffer.numberOfChannels > 1 ? ev.inputBuffer.getChannelData(1) : inL;
      this._capChunksL.push(new Float32Array(inL));
      this._capChunksR.push(new Float32Array(inR));
    };
    this.sonic.node.connect(proc);
    proc.connect(mute);
    mute.connect(this.audioCtx.destination);
    this._capProc = proc;
    this._capMute = mute;
    return true;
  }

  stopWavCapture() {
    if (this._capProc && this.sonic?.node) {
      try { this.sonic.node.disconnect(this._capProc); } catch (_) {}
      try { this._capProc.disconnect(); } catch (_) {}
      try { this._capMute?.disconnect(); } catch (_) {}
    }
    this._capProc = null;
    this._capMute = null;

    const sampleRate = this.audioCtx?.sampleRate || 48000;
    const totalLen = this._capChunksL.reduce((acc, c) => acc + c.length, 0);
    if (totalLen === 0) return null;
    const blob = encodeWav16(this._capChunksL, this._capChunksR, totalLen, sampleRate);
    this._capChunksL = [];
    this._capChunksR = [];
    return blob;
  }

  async analyzeStemTransients(arrayBuf, state, trkIdx, threshold = 0.12, extractPitch = false) {
    const ctx = this.audioCtx || new AudioContext();
    const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
    const sr = audioBuf.sampleRate;
    const ch = audioBuf.numberOfChannels;
    const ch0 = audioBuf.getChannelData(0);
    const ch1 = ch > 1 ? audioBuf.getChannelData(1) : null;
    const totalFrames = ch0.length;
    const hopFrames = Math.max(1, Math.floor(sr * 0.002));
    const energies = [];
    let maxE = 0;

    const detectPitchAt = (onsetFrame) => {
      const startFrame = Math.min(totalFrames - 1, onsetFrame + Math.floor(sr * 0.012));
      const winFrames = Math.floor(sr * 0.035);
      const maxLag = Math.min(winFrames - 1, Math.ceil(sr / 55));
      const minLag = Math.max(4, Math.floor(sr / 1800));
      const avail = Math.min(winFrames + maxLag, totalFrames - startFrame);
      if (avail <= minLag * 3) return null;
      const w = Math.min(winFrames, avail - maxLag);
      const cmnd = new Float32Array(maxLag + 1);
      cmnd[0] = 1;
      let runSum = 0;
      const mono = (idx) => (ch1 ? (ch0[idx] + ch1[idx]) * 0.5 : ch0[idx]);
      for (let lag = 1; lag <= maxLag; lag++) {
        let d = 0;
        for (let j = 0; j < w; j++) {
          const diff = mono(startFrame + j) - mono(startFrame + j + lag);
          d += diff * diff;
        }
        runSum += d;
        cmnd[lag] = runSum > 1e-9 ? (d * lag) / runSum : 1;
      }
      let bestLag = null;
      let minCmnd = 1;
      let minCmndLag = null;
      for (let lag = minLag; lag < maxLag; lag++) {
        if (cmnd[lag] < minCmnd) {
          minCmnd = cmnd[lag];
          minCmndLag = lag;
        }
        if (bestLag === null && cmnd[lag] < 0.25 && cmnd[lag] <= cmnd[lag - 1] && cmnd[lag] < cmnd[lag + 1]) {
          bestLag = lag;
        }
      }
      if (bestLag === null && minCmnd < 0.45) bestLag = minCmndLag;
      if (bestLag === null) return null;
      const freq = sr / bestLag;
      return Math.max(24, Math.min(108, Math.round(69 + 12 * Math.log2(freq / 440))));
    };

    for (let base = 0; base + hopFrames <= totalFrames; base += hopFrames) {
      let peak = 0;
      for (let f = 0; f < hopFrames; f++) {
        const idx = base + f;
        const s = ch1 ? (Math.abs(ch0[idx]) + Math.abs(ch1[idx])) * 0.5 : Math.abs(ch0[idx]);
        if (s > peak) peak = s;
      }
      energies.push(peak);
      if (peak > maxE) maxE = peak;
    }

    const stepDur = 60 / state.bpm / 4;
    const neededPages = Math.max(1, Math.min(16, Math.ceil(audioBuf.duration / (16 * stepDur))));
    if (neededPages > state.numPages) {
      const addSteps = (neededPages - state.numPages) * 16;
      state.numPages = neededPages;
      for (let t = 0; t < 16; t++) {
        state.pattern[t].push(...Array(addSteps).fill(false));
        state.pLocks[t].push(...Array(addSteps).fill(null));
        state.microTiming[t].push(...Array(addSteps).fill(0));
      }
    }

    const totalSteps = state.numPages * 16;
    state.pattern[trkIdx] = Array(totalSteps).fill(false);
    state.pLocks[trkIdx] = Array(totalSteps).fill(null);
    state.microTiming[trkIdx] = Array(totalSteps).fill(0);
    if (state.pLockStep !== null) state.pLockStep = null;

    if (maxE <= 0.0001 || energies.length < 3) return 0;

    const winSize = 40;
    const minGapSec = 0.04;
    let lastHitTime = -1;
    let hitCount = 0;
    let refMidi = null;
    const trk = state.tracks[trkIdx];
    const baseRate = trk.rate ?? 1.0;
    const baseAmp = trk.mode === 'synth' && trk.synthArgs.amp !== undefined ? trk.synthArgs.amp : (trk.amp ?? 0.8);

    for (let i = 1; i < energies.length - 1; i++) {
      const e = energies[i];
      const lo = Math.max(0, i - winSize);
      const hi = Math.min(energies.length - 1, i + winSize);
      let sum = 0;
      for (let j = lo; j <= hi; j++) sum += energies[j];
      const localAvg = sum / (hi - lo + 1);
      const peakT = (i * hopFrames) / sr;

      if (e >= energies[i - 1] && e > energies[i + 1] && e > localAvg * 2.1 && e > maxE * threshold && peakT - lastHitTime >= minGapSec) {
        let onsetIdx = i;
        while (onsetIdx > Math.max(0, i - 5) && energies[onsetIdx - 1] > e * 0.35) {
          onsetIdx--;
        }
        const t = (onsetIdx * hopFrames) / sr;
        const stepFloat = t / stepDur;
        const stepIdx = Math.round(stepFloat);
        const altIdx = stepFloat >= stepIdx ? stepIdx + 1 : stepIdx - 1;
        let chosenIdx = null;
        if (stepIdx >= 0 && stepIdx < totalSteps && !state.pattern[trkIdx][stepIdx]) chosenIdx = stepIdx;
        else if (altIdx >= 0 && altIdx < totalSteps && !state.pattern[trkIdx][altIdx]) chosenIdx = altIdx;

        if (chosenIdx !== null) {
          const normAmp = Math.max(0, Math.min(1, e / maxE));
          const offsetBeats = Math.max(-0.2421875, Math.min(0.2421875, (stepFloat - chosenIdx) * 0.25));
          state.pattern[trkIdx][chosenIdx] = true;
          state.microTiming[trkIdx][chosenIdx] = offsetBeats;
          state.pLocks[trkIdx][chosenIdx] ||= {};
          state.pLocks[trkIdx][chosenIdx].amp = Math.max(0.05, Math.min(1.5, baseAmp * (0.35 + 0.65 * normAmp)));
          if (extractPitch) {
            const midi = detectPitchAt(onsetIdx * hopFrames);
            if (midi !== null) {
              if (refMidi === null) refMidi = midi;
              if (trk.mode === 'synth') {
                state.pLocks[trkIdx][chosenIdx].freq = 440 * Math.pow(2, (midi - 69) / 12);
              } else if (trk.mode === 'sample') {
                state.pLocks[trkIdx][chosenIdx].rate = Math.max(0.25, Math.min(4.0, baseRate * Math.pow(2, (midi - refMidi) / 12)));
              }
            }
          }
          hitCount++;
        }
        lastHitTime = peakT;
      }
    }
    return hitCount;
  }
}

function encodeWav16(chunksL, chunksR, totalFrames, sampleRate) {
  const numChannels = 2;
  const byteLength = 44 + totalFrames * numChannels * 2;
  const buf = new ArrayBuffer(byteLength);
  const view = new DataView(buf);

  const writeStr = (off, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, byteLength - 8, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, totalFrames * numChannels * 2, true);

  let offset = 44;
  for (let c = 0; c < chunksL.length; c++) {
    const l = chunksL[c];
    const r = chunksR[c];
    for (let i = 0; i < l.length; i++) {
      const sL = Math.max(-1, Math.min(1, l[i]));
      const sR = Math.max(-1, Math.min(1, r[i]));
      view.setInt16(offset, sL < 0 ? sL * 0x8000 : sL * 0x7FFF, true);
      view.setInt16(offset + 2, sR < 0 ? sR * 0x8000 : sR * 0x7FFF, true);
      offset += 4;
    }
  }
  return new Blob([buf], { type: 'audio/wav' });
}

function extractPeaks(audioBuf, numBins) {
  const ch0 = audioBuf.getChannelData(0);
  const ch1 = audioBuf.numberOfChannels > 1 ? audioBuf.getChannelData(1) : null;
  const total = ch0.length;
  const peaks = new Float32Array(numBins);
  let maxPeak = 0;

  for (let b = 0; b < numBins; b++) {
    const start = Math.floor((b / numBins) * total);
    const end = Math.max(start + 1, Math.floor(((b + 1) / numBins) * total));
    let p = 0;
    const step = Math.max(1, Math.floor((end - start) / 64));
    for (let i = start; i < end; i += step) {
      const v = Math.max(Math.abs(ch0[i]), ch1 ? Math.abs(ch1[i]) : 0);
      if (v > p) p = v;
    }
    peaks[b] = p;
    if (p > maxPeak) maxPeak = p;
  }
  if (maxPeak > 0) {
    for (let b = 0; b < numBins; b++) peaks[b] /= maxPeak;
  }
  return peaks;
}
