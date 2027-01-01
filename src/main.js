import {
  NUM_TRACKS, STEPS_PER_PAGE, NUDGE_STEPS, NUDGE_LABELS,
  FX_SEND_SPECS, PROB_SPEC, GRAIN_FREQ_SPEC, FX_DEFS, SYNTH_DEFS,
  createInitialState, mapSpec, unmapSpec, getTrackParam,
} from './state.js';
import { AudioEngine } from './engine.js';
import { LaunchpadPro } from './launchpad.js';
import { drawOled, getActiveKnobSpecs, getEnvNodes, WAVE_RECT } from './oled.js';

const state = createInitialState();
const engine = new AudioEngine();
const launchpad = new LaunchpadPro();
const oledCanvas = document.getElementById('oled');

let seqTimer = null;
let blinkTimer = null;
let playheadRaf = null;
let dragEnvNode = null;
let nextStepTime = 0;
let exportSeqTimer = null;
let exportTailTimer = null;
let countdownTimer = null;

function cancelCountdown() {
  if (countdownTimer) { clearTimeout(countdownTimer); countdownTimer = null; }
  state.liveCountdown = null;
}

function toggleLiveMode() {
  if (state.isLiveRecording || state.liveCountdown !== null) {
    cancelCountdown();
    state.isLiveRecording = false;
    renderUI();
    return;
  }
  state.isRecording = false;
  state.isMuteMode = false;
  state.pLockStep = null;

  const beatMs = (60 / state.bpm) * 1000;
  let count = Math.max(1, state.tsNum || 4);
  state.liveCountdown = count;
  renderUI();

  const tick = () => {
    count -= 1;
    if (count >= 1) {
      state.liveCountdown = count;
      renderUI();
      countdownTimer = setTimeout(tick, beatMs);
    } else {
      countdownTimer = null;
      state.liveCountdown = null;
      state.isLiveRecording = true;
      startSeq();
      renderUI();
    }
  };
  countdownTimer = setTimeout(tick, beatMs);
}

function ensurePlayheadAnim() {
  if (playheadRaf !== null) return;
  const tick = () => {
    const now = performance.now() / 1000;
    const anyPlaying = state.tracks.some((t) => {
      if (t.playStartTime === null || t.duration <= 0) return false;
      const envDur = t.atk + t.len + t.rel;
      const maxPlay = (t.playEngine || 'main') === 'granular' ? envDur : Math.min(t.duration, envDur);
      return now - t.playStartTime < maxPlay;
    });
    drawOled(oledCanvas, state, dragEnvNode);
    if (anyPlaying) {
      playheadRaf = requestAnimationFrame(tick);
    } else {
      playheadRaf = null;
    }
  };
  playheadRaf = requestAnimationFrame(tick);
}

// OLED Envelope Node Dragging
oledCanvas.onmousedown = (e) => {
  const trk = state.tracks[state.selectedTrack];
  if (!trk.waveform) return;
  const rect = oledCanvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (oledCanvas.width / rect.width);
  const y = (e.clientY - rect.top) * (oledCanvas.height / rect.height);
  if (x < WAVE_RECT.x || x > WAVE_RECT.x + WAVE_RECT.w || y < WAVE_RECT.y || y > WAVE_RECT.y + WAVE_RECT.h) return;

  const nodes = getEnvNodes(state, trk);
  let best = 14;
  dragEnvNode = null;
  nodes.forEach((pt, idx) => {
    const d = Math.hypot(pt.x - x, pt.y - y);
    if (d < best) { best = d; dragEnvNode = idx; }
  });
  if (dragEnvNode === null) return;

  const onMove = (ev) => {
    const r = oledCanvas.getBoundingClientRect();
    const mx = (ev.clientX - r.left) * (oledCanvas.width / r.width);
    const my = (ev.clientY - r.top) * (oledCanvas.height / r.height);
    const dur = Math.max(0.001, trk.duration || 1.0);
    const rate = Math.abs(getTrackParam(state, state.selectedTrack, 'rate') || 1.0);
    const pStart = getTrackParam(state, state.selectedTrack, 'startPos') || 0;
    const pAtk = getTrackParam(state, state.selectedTrack, 'atk') || 0.005;
    const pLen = getTrackParam(state, state.selectedTrack, 'len') || 1.0;
    const newLvl = Math.max(0, Math.min(1, (WAVE_RECT.y + WAVE_RECT.h - 4 - my) / (WAVE_RECT.h - 8)));

    const setEnvParam = (key, val) => {
      if (state.pLockStep !== null) {
        state.pLocks[state.selectedTrack][state.pLockStep] ||= {};
        state.pLocks[state.selectedTrack][state.pLockStep][key] = val;
      } else {
        trk[key] = val;
      }
    };

    if (state.pLockStep !== null) {
      state.pLocks[state.selectedTrack][state.pLockStep] ||= {};
      state.pLocks[state.selectedTrack][state.pLockStep][`lvl${dragEnvNode}`] = newLvl;
    } else {
      trk.envLvls[dragEnvNode] = newLvl;
    }

    const isRev = (trk.sampleEngine || 'main') === 'reverse';
    const x0 = isRev ? WAVE_RECT.x + ((1 - pStart) * WAVE_RECT.w) : WAVE_RECT.x + (pStart * WAVE_RECT.w);
    const x1 = isRev ? x0 - ((pAtk * rate) / dur) * WAVE_RECT.w : x0 + ((pAtk * rate) / dur) * WAVE_RECT.w;
    const x2 = isRev ? x1 - ((pLen * rate) / dur) * WAVE_RECT.w : x1 + ((pLen * rate) / dur) * WAVE_RECT.w;
    if (dragEnvNode === 0) {
      const normX = (mx - WAVE_RECT.x) / WAVE_RECT.w;
      setEnvParam('startPos', Math.max(0, Math.min(0.99, isRev ? 1 - normX : normX)));
    } else if (dragEnvNode === 1) {
      const dx = isRev ? x0 - Math.max(WAVE_RECT.x, Math.min(x0, mx)) : Math.max(x0, Math.min(WAVE_RECT.x + WAVE_RECT.w, mx)) - x0;
      setEnvParam('atk', Math.max(0.001, Math.min(1.0, (dx / WAVE_RECT.w) * dur / rate)));
    } else if (dragEnvNode === 2) {
      const dx = isRev ? x1 - Math.max(WAVE_RECT.x, Math.min(x1, mx)) : Math.max(x1, Math.min(WAVE_RECT.x + WAVE_RECT.w, mx)) - x1;
      setEnvParam('len', Math.max(0.02, Math.min(dur * (getTrackParam(state, state.selectedTrack, 'stretch') || 1.0), (dx / WAVE_RECT.w) * dur / rate)));
    } else if (dragEnvNode === 3) {
      const dx = isRev ? x2 - Math.max(WAVE_RECT.x, Math.min(x2, mx)) : Math.max(x2, Math.min(WAVE_RECT.x + WAVE_RECT.w, mx)) - x2;
      setEnvParam('rel', Math.max(0.005, Math.min(2.0, (dx / WAVE_RECT.w) * dur / rate)));
    }
    renderUI();
  };
  const onUp = () => {
    dragEnvNode = null;
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    renderUI();
  };
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  renderUI();
};

// --- Boot Audio + Default Kit + Launchpad Pro ---
function wireStemDrop(el, extractPitch) {
  el.ondragover = (e) => { e.preventDefault(); el.classList.add('drag-over'); };
  el.ondragleave = () => el.classList.remove('drag-over');
  el.ondrop = async (e) => {
    e.preventDefault();
    el.classList.remove('drag-over');
    const status = document.getElementById('status-text');
    let arrayBuf = null;
    let label = '';
    const sndFilename = e.dataTransfer.getData('application/x-snd');
    if (sndFilename) {
      const base = import.meta.env.BASE_URL || './';
      const url = `${base}snds/${sndFilename.split('/').map(encodeURIComponent).join('/')}`;
      arrayBuf = await (await fetch(url)).arrayBuffer();
      label = sndFilename;
    } else if (e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      arrayBuf = await file.arrayBuffer();
      label = file.name;
    }
    if (!arrayBuf) return;
    const hits = await engine.analyzeStemTransients(arrayBuf, state, state.selectedTrack, 0.12, extractPitch);
    const kind = extractPitch ? 'MELODY' : 'STEM';
    status.textContent = `${kind} → T${String(state.selectedTrack + 1).padStart(2, '0')}: ${hits} HITS (${label})`;
    renderUI();
  };
}
wireStemDrop(document.getElementById('stem-drop'), false);
wireStemDrop(document.getElementById('melody-drop'), true);

document.getElementById('boot-btn').onclick = async () => {
  const bootBtn = document.getElementById('boot-btn');
  const bootOverlay = document.getElementById('boot-overlay');
  const bootStatus = document.getElementById('boot-status-text');
  const status = document.getElementById('status-text');
  const setBootStatus = (msg) => {
    status.textContent = msg;
    if (bootStatus) bootStatus.textContent = msg;
  };
  bootBtn.disabled = true;
  bootBtn.textContent = 'BOOTING...';
  setBootStatus('AUDIO: BOOTING SUPERSONIC...');
  try {
    await engine.init(state);
    setBootStatus('AUDIO: LOADING SAMPLES...');
    try {
      const manifest = await (await fetch(`${import.meta.env.BASE_URL || './'}snds-manifest.json`)).json();
      const baseFiles = manifest.base_temp || [];
      for (let i = 0; i < Math.min(8, baseFiles.length); i++) {
        await engine.loadSampleUrl(state.tracks[i], `base_temp/${baseFiles[i]}`);
      }
    } catch (e) {
      console.warn('Could not load base_temp:', e);
    }
    setBootStatus('AUDIO: LOADING SYNTHS...');
    const first8Synths = Object.keys(SYNTH_DEFS).slice(0, 8);
    if (SYNTH_DEFS.hiphopKick) first8Synths[0] = 'hiphopKick';
    if (SYNTH_DEFS.snareCrisp) first8Synths[1] = 'snareCrisp';
    if (SYNTH_DEFS.dubHat) first8Synths[2] = 'dubHat';
    if (SYNTH_DEFS.additive) first8Synths[4] = 'additive';
    first8Synths.forEach((sym, i) => engine.loadSynthDef(state.tracks[8 + i], sym));

    const lpStatus = await launchpad.init({
      onTrackPad: (i) => {
        if (state.isSoloMode) {
          state.soloedTracks[i] = !state.soloedTracks[i];
          state.selectedTrack = i;
      } else if (state.isMuteMode) {
          state.mutedTracks[i] = !state.mutedTracks[i];
          state.selectedTrack = i;
        } else if (state.isLiveRecording) {
          const elapsedBeats = Math.min(0.25, Math.max(0, ((performance.now() / 1000) - state.lastStepTime) * (state.bpm / 60)));
          const target = elapsedBeats <= 0.125 ? state.lastPlayedStep : (state.lastPlayedStep + 1) % (state.numPages * STEPS_PER_PAGE);
          state.pattern[i][target] = true;
          state.microTiming[i][target] = elapsedBeats <= 0.125 ? elapsedBeats : elapsedBeats - 0.25;
          state.selectedTrack = i;
          engine.fireTrack(state, i);
          ensurePlayheadAnim();
        } else {
          state.pLockStep = null;
          state.selectedTrack = i;
          engine.fireTrack(state, i);
          ensurePlayheadAnim();
        }
        renderUI();
      },
      onStepPad: (stepIdx) => {
        if (!state.isRecording) return;
        const g = state.editPage * STEPS_PER_PAGE + stepIdx;
        state.pattern[state.selectedTrack][g] = !state.pattern[state.selectedTrack][g];
        if (!state.pattern[state.selectedTrack][g]) {
          state.pLocks[state.selectedTrack][g] = null;
          state.microTiming[state.selectedTrack][g] = 0;
          if (state.pLockStep === g) state.pLockStep = null;
        }
        renderUI();
      },
      onCC: (cc) => {
        if (cc === 10) {
          toggleLiveMode();
        } else if (cc === 19) {
          if (state.isPlaying) {
            state.isPlaying = false;
            state.isLiveRecording = false;
            clearInterval(seqTimer);
          } else {
            startSeq();
          }
          renderUI();
        } else if (cc === 1) {
          state.isRecording = !state.isRecording;
          if (state.isRecording) { state.isMuteMode = false; state.isLiveRecording = false; }
          else state.pLockStep = null;
          renderUI();
        } else if (cc === 8) {
          cancelExport();
          stopSeq();
          renderUI();
        } else if (cc === 3) {
          state.isMuteMode = !state.isMuteMode;
          if (state.isSoloMode) {
        state.soloedTracks[idx] = !state.soloedTracks[idx];
        state.selectedTrack = idx;
      } else if (state.isMuteMode) { state.isRecording = false; state.pLockStep = null; }
          renderUI();
        } else if (cc === 50) {
          const total = state.numPages * STEPS_PER_PAGE;
          state.pattern = Array.from({ length: NUM_TRACKS }, () => Array(total).fill(false));
          state.pLocks = Array.from({ length: NUM_TRACKS }, () => Array(total).fill(null));
          state.microTiming = Array.from({ length: NUM_TRACKS }, () => Array(total).fill(0));
          state.pLockStep = null;
          renderUI();
        }
      },
    });
    setBootStatus(`AUDIO: READY (${lpStatus})`);
    renderUI();
    bootOverlay.classList.add('hidden');
  } catch (err) {
    setBootStatus(`AUDIO ERROR: ${err.message}`);
    bootBtn.disabled = false;
    bootBtn.textContent = 'BOOT AUDIO';
    console.error(err);
  }
};

// --- Palettes (loaded for Option-click pad pickers) ---
let sndsPalette = [];
fetch(`${import.meta.env.BASE_URL || './'}snds-manifest.json`)
  .then((r) => r.json())
  .then((manifest) => { sndsPalette = manifest.snds || []; })
  .catch((err) => console.warn('Could not load /api/snds:', err));

// FX picker menu (Option-click an FX slot)

// --- Knobs (Master + 4x4 Grid) ---
const microKnobs = new Set();

function drawKnobCanvas(canvas, label, valText, norm, color, engaged, isMicro = false) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const cx = canvas.width / 2;
  const cy = 27;
  const r = 22;

  ctx.strokeStyle = engaged ? color : '#32323A';
  ctx.lineWidth = engaged ? 3 : 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.stroke();

  if (isMicro) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = engaged ? color : `${color}77`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 1, 0.75 * Math.PI, 0.75 * Math.PI + norm * 1.5 * Math.PI);
  ctx.stroke();

  ctx.fillStyle = 'rgb(16, 18, 17)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  const ang = 0.75 * Math.PI + norm * 1.5 * Math.PI;
  ctx.strokeStyle = engaged ? '#fff' : '#D0D0D8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ang) * (r - 4), cy + Math.sin(ang) * (r - 4));
  ctx.stroke();

  ctx.fillStyle = engaged ? color : '#F5B82E';
  ctx.font = 'bold 12px Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, 66);
  ctx.fillStyle = '#8E9AA0';
  ctx.font = '21px Menlo, monospace';
  ctx.fillText(valText, cx, 89);
}

function attachKnob(container, getSpecAndVal, onChange, id) {
  const c = document.createElement('canvas');
  c.width = 85;
  c.height = 94;
  container.appendChild(c);

  let startY = 0;
  let startNorm = 0;
  const onMove = (e) => {
    const info = getSpecAndVal();
    if (!info) return;
    const isMicro = microKnobs.has(id);
    const norm = Math.max(0, Math.min(1, startNorm + (startY - e.clientY) / (isMicro ? 1200 : 120)));
    let val = mapSpec(info.spec, norm);
    if (info.spec.step && !isMicro) val = Math.round(val / info.spec.step) * info.spec.step;
    onChange(val, info.spec);
    renderUI();
  };
  const onUp = () => {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
  };
  c.onmousedown = (e) => {
    const info = getSpecAndVal();
    if (!info) return;
    if (consumeOpt(e)) {
      if (microKnobs.has(id)) microKnobs.delete(id);
      else microKnobs.add(id);
      renderUI();
      return;
    }
    state.activeKnob = id;
    startY = e.clientY;
    startNorm = unmapSpec(info.spec, info.val);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    renderUI();
  };

  return () => {
    const info = getSpecAndVal();
    if (!info) drawKnobCanvas(c, '---', '---', 0, '#526773', false, false);
    else {
      const isMicro = microKnobs.has(id);
      const isInt = state.isMasterEdit && ['bpm', 'gstr', 'glen', 'swing', 'tlen', 'tsNum', 'tsDen'].includes(info.spec.key);
      const valText = isInt ? String(Math.round(info.val)) : Number(info.val).toFixed(info.spec.key === 'rateRand' || isMicro ? 3 : 2);
      drawKnobCanvas(c, info.spec.label, valText, unmapSpec(info.spec, info.val), info.spec.color, state.activeKnob === id, isMicro);
    }
  };
}

const knobDrawers = [];

const knobGrid = document.getElementById('knob-grid');
for (let k = 0; k < 16; k++) {
  const slot = document.createElement('div');
  slot.className = 'knob-slot';
  knobGrid.appendChild(slot);

  if (k < 8) {
    knobDrawers.push(attachKnob(
      slot,
      () => {
        const baseSpec = getActiveKnobSpecs(state)[k];
        if (!baseSpec) return null;
        const total = state.numPages * STEPS_PER_PAGE;
        let spec = baseSpec;
        if (state.isMasterEdit && baseSpec.key === 'gstr') {
          spec = { ...baseSpec, max: Math.max(1, (state.globalTrackLen || 16) - 2) };
        } else if (state.isMasterEdit && baseSpec.key === 'tlen') {
          spec = { ...baseSpec, max: Math.max(1, total) };
        }
        let val = 0;
        if (state.isMasterEdit) {
          if (spec.key === 'mvol') val = state.masterVol;
          else if (spec.key === 'bpm') val = state.bpm;
          else if (spec.key === 'gstr') val = state.globalStartStep;
          else if (spec.key === 'glen') val = state.globalTrackLen;
          else if (spec.key === 'swing') val = state.swing;
          else if (spec.key === 'tlen') val = state.tracks[state.selectedTrack].stepLen ?? total;
          else if (spec.key === 'tsNum') val = state.tsNum || 4;
          else if (spec.key === 'tsDen') val = state.tsDen || 4;
        } else if (state.activeFxEdit) {
          val = state.fxParams[state.activeFxEdit][spec.key];
        } else {
          val = getTrackParam(state, state.selectedTrack, spec.key);
        }
        return { spec, val: val ?? 0 };
      },
      (v, spec) => {
        const trk = state.tracks[state.selectedTrack];
        if (state.isMasterEdit) {
          const total = state.numPages * STEPS_PER_PAGE;
          if (spec.key === 'mvol') {
            state.masterVol = v;
            engine.setMasterVol(v);
          } else if (spec.key === 'bpm') {
            state.bpm = Math.round(v);
          } else if (spec.key === 'gstr') {
            state.globalStartStep = Math.max(0, Math.min(Math.max(0, (state.globalTrackLen || 16) - 2), Math.round(v)));
          } else if (spec.key === 'glen') {
            state.globalTrackLen = Math.max(4, Math.min(128, Math.round(v)));
            state.globalStartStep = Math.min(state.globalStartStep || 0, Math.max(0, state.globalTrackLen - 2));
            const neededPages = Math.max(1, Math.min(8, Math.ceil(state.globalTrackLen / STEPS_PER_PAGE)));
            if (neededPages !== state.numPages) {
              state.numPages = neededPages;
              const totalAfter = state.numPages * STEPS_PER_PAGE;
              for (let t = 0; t < NUM_TRACKS; t++) {
                while (state.pattern[t].length < totalAfter) {
                  state.pattern[t].push(false);
                  state.pLocks[t].push(null);
                  state.microTiming[t].push(0);
                }
                state.pattern[t].length = totalAfter;
                state.pLocks[t].length = totalAfter;
                state.microTiming[t].length = totalAfter;
              }
              if (state.editPage >= state.numPages) state.editPage = state.numPages - 1;
              if (state.currentStep >= totalAfter) state.currentStep = 0;
              if (state.pLockStep !== null && state.pLockStep >= totalAfter) state.pLockStep = null;
            }
            const totalAfter = state.numPages * STEPS_PER_PAGE;
            state.tracks.forEach((t) => {
              t.stepLen = state.globalTrackLen === totalAfter ? null : state.globalTrackLen;
            });
          } else if (spec.key === 'swing') {
            state.swing = Math.max(50, Math.min(75, Math.round(v)));
          } else if (spec.key === 'tlen') {
            const tv = Math.max(1, Math.min(total, Math.round(v)));
            trk.stepLen = tv === total ? null : tv;
          } else if (spec.key === 'tsNum') {
            state.tsNum = Math.max(1, Math.min(16, Math.round(v)));
          } else if (spec.key === 'tsDen') {
            state.tsDen = v >= 6 ? 8 : 4;
          }
        } else if (state.activeFxEdit) {
          state.fxParams[state.activeFxEdit][spec.key] = v;
          engine.setFxParam(state.activeFxEdit, spec.key, v);
        } else if (state.pLockStep !== null) {
          state.pLocks[state.selectedTrack][state.pLockStep] ||= {};
          state.pLocks[state.selectedTrack][state.pLockStep][spec.key] = v;
        } else if (trk.mode === 'synth') {
          trk.synthArgs[spec.key] = v;
        } else {
          trk[spec.key] = v;
        }
      },
      k
    ));
  } else if (k === 8) {
    knobDrawers.push(attachKnob(
      slot,
      () => ({ spec: PROB_SPEC, val: getTrackParam(state, state.selectedTrack, 'prob') ?? 100 }),
      (v) => {
        if (state.pLockStep !== null) {
          state.pLocks[state.selectedTrack][state.pLockStep] ||= {};
          state.pLocks[state.selectedTrack][state.pLockStep].prob = Math.round(v);
        } else {
          state.tracks[state.selectedTrack].prob = Math.round(v);
        }
      },
      'prob'
    ));
  } else if (k === 9) {
    knobDrawers.push(attachKnob(
      slot,
      () => {
        const trk = state.tracks[state.selectedTrack];
        if (trk.mode === 'sample' && (trk.sampleEngine || 'main') === 'granular') {
          return { spec: GRAIN_FREQ_SPEC, val: getTrackParam(state, state.selectedTrack, 'grainFreq') ?? 14.0 };
        }
        return { spec: { label: 'AUX 2', min: 0, max: 1, warp: 'lin', color: '#6BA8FF' }, val: state.auxVals[1] };
      },
      (v) => {
        const trk = state.tracks[state.selectedTrack];
        if (trk.mode === 'sample' && (trk.sampleEngine || 'main') === 'granular') {
          if (state.pLockStep !== null) {
            state.pLocks[state.selectedTrack][state.pLockStep] ||= {};
            state.pLocks[state.selectedTrack][state.pLockStep].grainFreq = v;
          } else {
            trk.grainFreq = v;
          }
        } else {
          state.auxVals[1] = v;
        }
      },
      'aux1'
    ));
  } else if (k < 12) {
    const auxIdx = k - 8;
    knobDrawers.push(attachKnob(
      slot,
      () => ({ spec: { label: `AUX ${auxIdx + 1}`, min: 0, max: 1, warp: 'lin', color: '#6BA8FF' }, val: state.auxVals[auxIdx] }),
      (v) => { state.auxVals[auxIdx] = v; },
      `aux${auxIdx}`
    ));
  } else {
    const fxSpec = FX_SEND_SPECS[k - 12];
    knobDrawers.push(attachKnob(
      slot,
      () => ({ spec: fxSpec, val: getTrackParam(state, state.selectedTrack, fxSpec.key) ?? 0 }),
      (v) => {
        if (state.pLockStep !== null) {
          state.pLocks[state.selectedTrack][state.pLockStep] ||= {};
          state.pLocks[state.selectedTrack][state.pLockStep][fxSpec.key] = v;
        } else {
          state.tracks[state.selectedTrack][fxSpec.key] = v;
        }
      },
      `fxs${k - 12}`
    ));
  }
}

// --- Sequencer Lookahead Loop ---
function startSeq() {
  if (state.isPlaying) return;
  state.isPlaying = true;
  nextStepTime = performance.now() / 1000;
  seqTimer = setInterval(() => {
    const stepDur = 60 / state.bpm / 4;
    const now = performance.now() / 1000;
    const total = state.numPages * STEPS_PER_PAGE;
    while (nextStepTime <= now + 0.05) {
      const tick = state.masterTick;
      state.lastPlayedStep = tick % total;
      state.lastStepTime = now;
      const swingAmt = (((state.swing ?? 50) - 50) / 100) * 0.5;
      for (let t = 0; t < NUM_TRACKS; t++) {
        const trkLen = Math.max(1, Math.min(total, state.tracks[t].stepLen ?? total));
        const startStep = Math.max(0, Math.min(Math.max(0, trkLen - 2), state.globalStartStep || 0));
        const loopLen = Math.max(1, trkLen - startStep);
        const cur = startStep + (tick % loopLen);
        const nxt = startStep + ((tick + 1) % loopLen);
        const curOff = (state.microTiming[t][cur] || 0) + (cur % 2 === 1 ? swingAmt : 0);
        const nxtOff = (state.microTiming[t][nxt] || 0) + (nxt % 2 === 1 ? swingAmt : 0);
        if (state.pattern[t][cur] && curOff >= 0) {
          if (curOff === 0) {
            engine.fireTrack(state, t, cur);
          } else {
            const delayMs = curOff * (60 / state.bpm) * 1000;
            setTimeout(() => { if (state.isPlaying) engine.fireTrack(state, t, cur); }, delayMs);
          }
        }
        if (state.pattern[t][nxt] && nxtOff < 0) {
          const delayMs = Math.max(0, (0.25 + nxtOff) * (60 / state.bpm) * 1000);
          setTimeout(() => { if (state.isPlaying) engine.fireTrack(state, t, nxt); }, delayMs);
        }
      }
      ensurePlayheadAnim();
      state.masterTick = tick + 1;
      state.currentStep = state.masterTick % total;
      nextStepTime += stepDur;
      renderUI();
    }
  }, 15);
}

function stopSeq() {
  cancelCountdown();
  state.isPlaying = false;
  state.isLiveRecording = false;
  state.masterTick = 0;
  state.currentStep = 0;
  if (seqTimer) clearInterval(seqTimer);
  seqTimer = null;
}

// --- Transport, Page, Preset, FX Buttons ---
document.getElementById('live-btn').onclick = () => toggleLiveMode();
document.getElementById('rec-btn').onclick = () => {
  state.isRecording = !state.isRecording;
  if (state.isRecording) { state.isMuteMode = false; state.isLiveRecording = false; }
  else state.pLockStep = null;
  renderUI();
};
document.getElementById('play-btn').onclick = () => {
  if (state.isPlaying) { state.isPlaying = false; state.isLiveRecording = false; clearInterval(seqTimer); }
  else startSeq();
  renderUI();
};
function cancelExport() {
  if (!state.isExporting) return;
  state.isExporting = false;
  if (exportSeqTimer) { clearTimeout(exportSeqTimer); exportSeqTimer = null; }
  if (exportTailTimer) { clearTimeout(exportTailTimer); exportTailTimer = null; }
  engine.stopWavCapture();
}

document.getElementById('stop-btn').onclick = () => { cancelExport(); stopSeq(); renderUI(); };

const exportModal = document.getElementById('export-modal');
const exportSeqsSlider = document.getElementById('export-seqs-slider');
const exportSeqsVal = document.getElementById('export-seqs-val');
const exportTailSlider = document.getElementById('export-tail-slider');
const exportTailVal = document.getElementById('export-tail-val');

exportSeqsSlider.oninput = () => {
  state.exportSeqs = Math.max(1, Math.min(8, parseInt(exportSeqsSlider.value, 10) || 2));
  exportSeqsVal.textContent = String(state.exportSeqs);
};
exportTailSlider.oninput = () => {
  state.exportTail = Math.max(0, Math.min(10, parseFloat(exportTailSlider.value) || 0));
  exportTailVal.textContent = `${state.exportTail.toFixed(1)}s`;
};
document.getElementById('export-cancel-btn').onclick = () => {
  exportModal.classList.add('hidden');
};
document.getElementById('export-confirm-btn').onclick = () => {
  exportModal.classList.add('hidden');
  if (!engine.ready || state.isExporting) return;
  const seqCount = Math.max(1, Math.min(8, state.exportSeqs || 2));
  const tailSec = Math.max(0, Math.min(10, state.exportTail ?? 3.0));
  stopSeq();
  if (!engine.startWavCapture()) return;
  state.isExporting = true;
  startSeq();
  renderUI();

  const total = state.numPages * STEPS_PER_PAGE;
  const seqSteps = Math.max(1, (state.globalTrackLen ?? total) - (state.globalStartStep || 0));
  const playBeats = seqCount * seqSteps * 0.25;
  const patternMs = playBeats * (60 / state.bpm) * 1000;
  exportSeqTimer = setTimeout(() => {
    if (!state.isExporting) return;
    stopSeq();
    renderUI();
    exportTailTimer = setTimeout(() => {
      if (!state.isExporting) return;
      state.isExporting = false;
      const blob = engine.stopWavCapture();
      if (blob) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `supersonitakt-${seqCount}x.wav`;
        a.click();
      }
      renderUI();
    }, tailSec * 1000);
  }, patternMs);
};

document.getElementById('export-btn').onclick = () => {
  if (!engine.ready) return;
  if (state.isExporting) {
    cancelExport();
    stopSeq();
    renderUI();
    return;
  }
  exportSeqsSlider.value = String(state.exportSeqs || 2);
  exportSeqsVal.textContent = String(state.exportSeqs || 2);
  exportTailSlider.value = String(state.exportTail ?? 3.0);
  exportTailVal.textContent = `${(state.exportTail ?? 3.0).toFixed(1)}s`;
  exportModal.classList.remove('hidden');
};
document.getElementById('mute-btn').onclick = () => {
  state.isMuteMode = !state.isMuteMode;
  if (state.isMuteMode) { state.isRecording = false; state.isSoloMode = false; state.pLockStep = null; }
  renderUI();
};
document.getElementById('solo-btn').onclick = () => {
  state.isSoloMode = !state.isSoloMode;
  if (state.isSoloMode) { state.isRecording = false; state.isMuteMode = false; state.pLockStep = null; }
  renderUI();
};
document.getElementById('page-btn').onclick = () => {
  state.editPage = (state.editPage + 1) % state.numPages;
  state.pLockStep = null;
  renderUI();
};
document.getElementById('plus-page-btn').onclick = () => {
  state.numPages += 1;
  for (let t = 0; t < NUM_TRACKS; t++) {
    state.pattern[t].push(...Array(STEPS_PER_PAGE).fill(false));
    state.pLocks[t].push(...Array(STEPS_PER_PAGE).fill(null));
    state.microTiming[t].push(...Array(STEPS_PER_PAGE).fill(0));
  }
  renderUI();
};
document.getElementById('minus-page-btn').onclick = () => {
  if (state.numPages <= 1) return;
  state.numPages -= 1;
  const total = state.numPages * STEPS_PER_PAGE;
  for (let t = 0; t < NUM_TRACKS; t++) {
    state.pattern[t].length = total;
    state.pLocks[t].length = total;
    state.microTiming[t].length = total;
  }
  if (state.editPage >= state.numPages) state.editPage = state.numPages - 1;
  if (state.currentStep >= total) state.currentStep = 0;
  renderUI();
};

// Microtiming cross
document.getElementById('nudge-up').onclick = () => { state.nudgeIdx = (state.nudgeIdx + 1) % NUDGE_STEPS.length; renderUI(); };
document.getElementById('nudge-down').onclick = () => { state.nudgeIdx = (state.nudgeIdx - 1 + NUDGE_STEPS.length) % NUDGE_STEPS.length; renderUI(); };
document.getElementById('nudge-left').onclick = () => {
  if (state.isRecording && state.pLockStep !== null) {
    state.microTiming[state.selectedTrack][state.pLockStep] = Math.max(-0.242, (state.microTiming[state.selectedTrack][state.pLockStep] || 0) - NUDGE_STEPS[state.nudgeIdx]);
    renderUI();
  }
};
document.getElementById('nudge-right').onclick = () => {
  if (state.isRecording && state.pLockStep !== null) {
    state.microTiming[state.selectedTrack][state.pLockStep] = Math.min(0.242, (state.microTiming[state.selectedTrack][state.pLockStep] || 0) + NUDGE_STEPS[state.nudgeIdx]);
    renderUI();
  }
};

document.getElementById('kb-mode-pitch').onclick = () => { state.kbKeyboardMode = !state.kbKeyboardMode; renderUI(); };

// FX picker popup menu on Option-click
let fxPickerEl = null;
function closeFxPicker() {
  if (fxPickerEl) {
    fxPickerEl.remove();
    fxPickerEl = null;
  }
}
document.addEventListener('mousedown', (e) => {
  if (fxPickerEl && !fxPickerEl.contains(e.target)) closeFxPicker();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeFxPicker();
});
function openFxPicker(slotKey, anchorBtn) {
  closeFxPicker();
  const menu = document.createElement('div');
  menu.className = 'fx-picker-menu';
  const rect = anchorBtn.getBoundingClientRect();
  menu.style.left = `${rect.right + 6}px`;
  menu.style.top = `${rect.top}px`;
  Object.keys(FX_DEFS).forEach((name) => {
    const item = document.createElement('button');
    item.className = 'fx-picker-item';
    if (state.fxSlotDefs[slotKey] === name) item.classList.add('active');
    item.textContent = `\\${name}`;
    item.onclick = () => {
      engine.swapFxSlot(state, slotKey, name);
      closeFxPicker();
      renderUI();
    };
    menu.appendChild(item);
  });
  document.body.appendChild(menu);
  fxPickerEl = menu;
}

function openEnginePicker(anchorBtn) {
  const trk = state.tracks[state.selectedTrack];
  if (!trk || trk.mode !== 'sample') return;
  closeFxPicker();
  const menu = document.createElement('div');
  menu.className = 'fx-picker-menu';
  const rect = anchorBtn.getBoundingClientRect();
  menu.style.left = `${rect.left}px`;
  menu.style.top = `${rect.bottom + 6}px`;
  const curEng = trk.sampleEngine || 'main';
  [['main', 'MAIN'], ['reverse', 'REVERSE'], ['granular', 'GRANULAR']].forEach(([engKey, lbl]) => {
    const item = document.createElement('button');
    item.className = 'fx-picker-item';
    if (curEng === engKey) item.classList.add('active');
    item.textContent = lbl;
    item.onclick = () => {
      trk.sampleEngine = engKey;
      closeFxPicker();
      renderUI();
    };
    menu.appendChild(item);
  });
  document.body.appendChild(menu);
  fxPickerEl = menu;
}

let optMode = false;
const optBtn = document.getElementById('opt-btn');
if (optBtn) {
  optBtn.onclick = () => {
    optMode = !optMode;
    optBtn.classList.toggle('active', optMode);
  };
}
function consumeOpt(e) {
  if (e.altKey) return true;
  if (optMode) {
    optMode = false;
    if (optBtn) optBtn.classList.remove('active');
    return true;
  }
  return false;
}
function attachLongPress(el, onLongPress) {
  let timer = null;
  let fired = false;
  let startX = 0;
  let startY = 0;
  const clear = () => { if (timer) { clearTimeout(timer); timer = null; } };
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    fired = false;
    startX = e.clientX;
    startY = e.clientY;
    clear();
    timer = setTimeout(() => {
      fired = true;
      timer = null;
      onLongPress();
    }, 450);
  });
  el.addEventListener('pointerup', clear);
  el.addEventListener('pointercancel', clear);
  el.addEventListener('pointermove', (e) => {
    if (timer && (Math.abs(e.clientX - startX) > 10 || Math.abs(e.clientY - startY) > 10)) clear();
  });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  return () => {
    if (fired) { fired = false; return true; }
    return false;
  };
}

// FX buttons (MSTR, TRK directly over knobs; 4 FX slots under SOLO/MUTE)
const fxBtnsEl = document.getElementById('fx-btns');
const fxSlotBtnsEl = document.getElementById('fx-slot-btns');
const fxKeys = ['master', 'trk', 'rev', 'eq', 'res', 'del'];
const fxEls = fxKeys.map((k, idx) => {
  const isSlot = idx >= 2;
  const b = document.createElement('button');
  b.className = isSlot ? 'btn fx-slot-btn' : 'btn fx-mode-btn';
  if (isSlot) b.title = 'Click to edit FX · Option-click or hold to change FX';
  if (k === 'trk') b.title = 'Click to view track knobs · Option-click or hold to pick playback engine';
  b.textContent = k === 'trk' ? 'TRACK' : k === 'master' ? 'MASTER' : `${idx - 1}\n${state.fxSlotDefs[k].slice(0, 8)}`;
  const wasLongPress = (isSlot || k === 'trk')
    ? attachLongPress(b, () => {
        if (isSlot) openFxPicker(k, b);
        else if (k === 'trk') openEnginePicker(b);
      })
    : () => false;
  b.onclick = (e) => {
    if (wasLongPress()) return;
    if (isSlot && consumeOpt(e)) {
      openFxPicker(k, b);
      return;
    }
    if (k === 'trk' && consumeOpt(e)) {
      openEnginePicker(b);
      return;
    }
    closeFxPicker();
    if (k === 'trk') {
      state.activeFxEdit = null;
      state.isMasterEdit = false;
      state.fxKnobPage = 0;
    } else if (k === 'master') {
      state.isMasterEdit = !state.isMasterEdit;
      state.activeFxEdit = null;
      state.fxKnobPage = 0;
    } else if (state.activeFxEdit === k) {
      state.isMasterEdit = false;
      const defName = state.fxSlotDefs[k];
      const numPages = Math.max(1, Math.ceil((FX_DEFS[defName]?.length || 0) / 8));
      if (state.fxKnobPage + 1 < numPages) {
        state.fxKnobPage += 1;
      } else {
        state.activeFxEdit = null;
        state.fxKnobPage = 0;
      }
    } else {
      state.isMasterEdit = false;
      state.activeFxEdit = k;
      state.fxKnobPage = 0;
    }
    renderUI();
  };
  (isSlot ? fxSlotBtnsEl : fxBtnsEl).appendChild(b);
  return b;
});

// Preset buttons
const presetBtnsEl = document.getElementById('preset-btns');
const presetEls = Array.from({ length: 4 }, (_, p) => {
  const b = document.createElement('button');
  b.className = 'btn small';
  b.textContent = String(p + 1);
  b.onclick = () => {
    if (state.presetMode === 'save' && !state.presets[p]) {
      state.presets[p] = structuredClone({ bpm: state.bpm, numPages: state.numPages, pattern: state.pattern, pLocks: state.pLocks, microTiming: state.microTiming, mutedTracks: state.mutedTracks });
      state.activePreset = p;
      state.presetMode = null;
    } else if (state.presetMode === 'recall' && state.presets[p]) {
      Object.assign(state, structuredClone(state.presets[p]));
      state.activePreset = p;
      state.presetMode = null;
    }
    renderUI();
  };
  presetBtnsEl.appendChild(b);
  return b;
});
document.getElementById('preset-recall-btn').onclick = () => { state.presetMode = state.presetMode === 'recall' ? null : 'recall'; renderUI(); };
document.getElementById('preset-save-btn').onclick = () => { state.presetMode = state.presetMode === 'save' ? null : 'save'; renderUI(); };

// Save / Load JSON session
document.getElementById('save-btn').onclick = () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'supersonitakt-session.json';
  a.click();
};
document.getElementById('load-btn').onclick = () => document.getElementById('file-loader').click();
function loadGenrePreset(presetKey) {
  const total = state.numPages * STEPS_PER_PAGE;
  state.pattern = Array.from({ length: NUM_TRACKS }, () => Array(total).fill(false));
  state.pLocks = Array.from({ length: NUM_TRACKS }, () => Array(total).fill(null));
  state.microTiming = Array.from({ length: NUM_TRACKS }, () => Array(total).fill(0));
  state.pLockStep = null;
  state.globalStartStep = 0;
  state.globalTrackLen = 16;
  state.tracks.forEach((t) => {
    t.stepLen = total === 16 ? null : 16;
  });

  const applyTrackSteps = (trkIdx, defName, stepsList) => {
    const trk = state.tracks[trkIdx];
    if (trk.mode !== 'synth' || trk.synthDef !== defName) {
      engine.loadSynthDef(trk, defName);
    }
    for (const [s, ampVal, mt = 0, freqVal = null] of stepsList) {
      if (s < total) {
        state.pattern[trkIdx][s] = true;
        state.microTiming[trkIdx][s] = mt;
        state.pLocks[trkIdx][s] = { amp: ampVal };
        if (freqVal !== null) state.pLocks[trkIdx][s].freq = freqVal;
      }
    }
  };

  if (presetKey === 'hiphop1') {
    state.bpm = 90;
    applyTrackSteps(16, 'kick', [[0, 0.85, 0], [7, 0.72, 0.04], [10, 0.78, 0]]);
    applyTrackSteps(17, 'snare', [[4, 0.65, 0.015], [12, 0.65, 0.015]]);
    applyTrackSteps(18, 'hat', [
      [0, 0.28, 0], [2, 0.16, 0], [4, 0.25, 0], [6, 0.15, 0],
      [8, 0.28, 0], [10, 0.16, 0], [12, 0.25, 0], [14, 0.15, 0],
    ]);
  } else if (presetKey === 'house') {
    state.bpm = 124;
    applyTrackSteps(8, 'kick', [[0, 0.90, 0], [4, 0.90, 0], [8, 0.90, 0], [12, 0.90, 0]]);
    applyTrackSteps(9, 'snare', [[4, 0.72, 0], [12, 0.72, 0]]);
    applyTrackSteps(10, 'hat', [
      [2, 0.45, 0], [3, 0.16, 0.02], [6, 0.45, 0], [7, 0.16, 0.02],
      [10, 0.45, 0], [11, 0.16, 0.02], [14, 0.45, 0], [15, 0.16, 0.02],
    ]);
    applyTrackSteps(11, 'rim', [[3, 0.42, 0], [6, 0.35, 0], [14, 0.42, 0]]);
    applyTrackSteps(12, 'pad', [[0, 0.45, 0, 220]]);
  }

  state.selectedTrack = 8;
  state.editPage = 0;
  renderUI();
}

async function loadSessionPreset(filename) {
  const base = import.meta.env.BASE_URL || './';
  const res = await fetch(`${base}sessions/${filename}`);
  const data = await res.json();
  state.bpm = data.bpm ?? state.bpm;
  state.masterVol = data.masterVol ?? state.masterVol;
  engine.setMasterVol(state.masterVol);
  const rawStepCount = data.pattern?.[0]?.length || STEPS_PER_PAGE;
  const srcMap = Array.from({ length: NUM_TRACKS }, (_, i) => {
    if (i >= 8 && Array.isArray(data.tracks) && data.tracks.length > i + 8) {
      const unusedHere = !(data.pattern?.[i] || []).some(Boolean);
      const activeSynth = data.tracks[i + 8]?.mode === 'synth' && (data.pattern?.[i + 8] || []).some(Boolean);
      const emptyHere = data.tracks[i]?.mode === 'empty' && unusedHere;
      const hasSynth = data.tracks[i + 8]?.mode === 'synth' || (data.pattern?.[i + 8] || []).some(Boolean);
      if ((unusedHere && activeSynth) || (emptyHere && hasSynth)) return i + 8;
    }
    return i;
  });

  state.numPages = Math.max(data.numPages ?? 1, Math.ceil(rawStepCount / STEPS_PER_PAGE));
  const total = state.numPages * STEPS_PER_PAGE;
  state.pattern = srcMap.map((srcIdx) => {
    const row = (data.pattern?.[srcIdx] || []).slice(0, total);
    while (row.length < total) row.push(false);
    return row;
  });
  state.pLocks = srcMap.map((srcIdx) => {
    const row = (data.pLocks?.[srcIdx] || []).slice(0, total).map((pl) => (pl ? { ...pl } : null));
    while (row.length < total) row.push(null);
    return row;
  });
  state.microTiming = srcMap.map((srcIdx) => {
    const row = (data.microTiming?.[srcIdx] || []).slice(0, total);
    while (row.length < total) row.push(0);
    return row;
  });
  state.mutedTracks = srcMap.map((srcIdx) => Boolean(data.mutedTracks?.[srcIdx]));
  state.pLockStep = null;
  state.globalStartStep = 0;
  state.globalTrackLen = Math.min(rawStepCount, total);
  state.selectedTrack = Math.min(NUM_TRACKS - 1, data.selectedTrack ?? 0);
  state.editPage = 0;

  if (Array.isArray(data.tracks)) {
    await Promise.all(srcMap.map(async (srcIdx, idx) => {
      const saved = data.tracks[srcIdx];
      const trk = state.tracks[idx];
      if (!trk || !saved) return;
      if (saved.mode === 'synth' && saved.synthDef) {
        engine.loadSynthDef(trk, saved.synthDef);
        Object.assign(trk.synthArgs, saved.synthArgs || {});
      } else if (saved.relPath) {
        try {
          await engine.loadSampleUrl(trk, saved.relPath);
        } catch (err) {
          console.warn('Could not load session sample:', saved.relPath, err);
        }
      } else {
        trk.mode = 'empty';
        trk.name = 'EMPTY';
        trk.waveform = null;
        trk.duration = 0;
        trk.synthDef = null;
      }
      trk.amp = saved.amp ?? 0.8;
      trk.rate = saved.rate ?? 1.0;
      trk.stretch = saved.stretch ?? 1.0;
      trk.prob = saved.prob ?? 100;
      trk.revAmt = saved.revAmt ?? 0;
      trk.eqAmt = saved.eqAmt ?? 0;
      trk.resAmt = saved.resAmt ?? 0;
      trk.delAmt = saved.delAmt ?? 0;
      trk.startPos = saved.startPos ?? 0;
      trk.atk = saved.atk ?? 0.005;
      trk.len = saved.len ?? trk.len ?? 1.0;
      trk.rel = saved.rel ?? 0.05;
      trk.envLvls = [...(saved.envLvls || [0, 1, 1, 0])];
      trk.stepLen = null;
    }));
  }
  renderUI();
}

document.getElementById('preset-hiphop1-btn').onclick = () => loadSessionPreset('hiphop1.json');
document.getElementById('preset-house-btn').onclick = () => loadGenrePreset('house');
document.getElementById('preset-thing1-btn').onclick = () => loadSessionPreset('thing1.json');
document.getElementById('preset-thing2-btn').onclick = () => loadSessionPreset('thing2.json');
document.getElementById('preset-thing3-btn').onclick = () => loadSessionPreset('thing3.json');

document.getElementById('clear-btn').onclick = () => {
  const total = state.numPages * STEPS_PER_PAGE;
  state.pattern = Array.from({ length: NUM_TRACKS }, () => Array(total).fill(false));
  state.pLocks = Array.from({ length: NUM_TRACKS }, () => Array(total).fill(null));
  state.microTiming = Array.from({ length: NUM_TRACKS }, () => Array(total).fill(0));
  state.pLockStep = null;
  renderUI();
};
document.getElementById('file-loader').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const loaded = JSON.parse(await file.text());
  Object.assign(state, loaded);
  renderUI();
};

function openPadPicker(trackIdx, anchorBtn, forceSynth = null) {
  closeFxPicker();
  const menu = document.createElement('div');
  menu.className = 'fx-picker-menu';
  const rect = anchorBtn.getBoundingClientRect();
  menu.style.left = `${rect.right + 6}px`;
  menu.style.top = `${rect.top}px`;
  const showSynth = forceSynth !== null ? forceSynth : (trackIdx >= 8);
  if (!showSynth) {
    sndsPalette.forEach((filename) => {
      const item = document.createElement('button');
      item.className = 'fx-picker-item';
      const label = filename.replace(/\.[^.]+$/, '');
      if (state.tracks[trackIdx].mode === 'sample' && state.tracks[trackIdx].name === label) item.classList.add('active');
      item.textContent = label;
      item.onclick = async () => {
        await engine.loadSampleUrl(state.tracks[trackIdx], filename);
        state.selectedTrack = trackIdx;
        closeFxPicker();
        renderUI();
      };
      menu.appendChild(item);
    });
  } else {
    Object.keys(SYNTH_DEFS).forEach((name) => {
      const item = document.createElement('button');
      item.className = 'fx-picker-item';
      if (state.tracks[trackIdx].mode === 'synth' && state.tracks[trackIdx].synthDef === name) item.classList.add('active');
      item.textContent = `\\${name}`;
      item.onclick = () => {
        engine.loadSynthDef(state.tracks[trackIdx], name);
        state.selectedTrack = trackIdx;
        closeFxPicker();
        renderUI();
      };
      menu.appendChild(item);
    });
  }
  document.body.appendChild(menu);
  fxPickerEl = menu;
}

// 16 Pads
const padGrid = document.getElementById('pad-grid');
const padEls = Array.from({ length: NUM_TRACKS }, (_, i) => {
  const b = document.createElement('button');
  b.className = 'pad';
  b.title = i < 8 ? 'Option-click or hold to pick sound' : 'Option-click or hold to pick synth';
  const togglePadPLock = () => {
    const g = state.editPage * STEPS_PER_PAGE + i;
    if (state.pLockStep === g) state.pLockStep = null;
    else {
      state.pattern[state.selectedTrack][g] = true;
      if (!state.pLocks[state.selectedTrack][g]) state.pLocks[state.selectedTrack][g] = {};
      state.pLockStep = g;
    }
    renderUI();
  };
  const wasLongPress = attachLongPress(b, () => {
    if (state.isRecording) togglePadPLock();
    else openPadPicker(i, b);
  });
  b.ondragover = (e) => e.preventDefault();
  b.ondrop = async (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) {
      await engine.loadSampleFile(state.tracks[i], file);
      state.selectedTrack = i;
      renderUI();
    }
  };
  b.onclick = (e) => {
    if (wasLongPress()) return;
    const isOpt = consumeOpt(e);
    if (isOpt && !state.isRecording) {
      const showSynth = i < 8 ? e.shiftKey : !e.shiftKey;
      openPadPicker(i, b, showSynth);
      return;
    }
    closeFxPicker();
    const g = state.editPage * STEPS_PER_PAGE + i;
    if (e.ctrlKey) {
      state.tracks[i].mode = 'empty';
      state.tracks[i].name = 'EMPTY';
      state.tracks[i].waveform = null;
    } else if (isOpt && state.isRecording) {
      state.pattern[state.selectedTrack][g] = true;
      state.pLocks[state.selectedTrack][g] ||= {};
      state.pLockStep = state.pLockStep === g ? null : g;
    } else if (state.isSoloMode) {
      state.soloedTracks[i] = !state.soloedTracks[i];
      state.selectedTrack = i;
    } else if (state.isMuteMode) {
      state.mutedTracks[i] = !state.mutedTracks[i];
      state.selectedTrack = i;
    } else if (state.isLiveRecording) {
      const elapsedBeats = Math.min(0.25, Math.max(0, ((performance.now() / 1000) - state.lastStepTime) * (state.bpm / 60)));
      const target = elapsedBeats <= 0.125 ? state.lastPlayedStep : (state.lastPlayedStep + 1) % (state.numPages * STEPS_PER_PAGE);
      state.pattern[i][target] = true;
      state.microTiming[i][target] = elapsedBeats <= 0.125 ? elapsedBeats : elapsedBeats - 0.25;
      state.selectedTrack = i;
      engine.fireTrack(state, i);
      ensurePlayheadAnim();
    } else if (state.isRecording) {
      state.pattern[state.selectedTrack][g] = !state.pattern[state.selectedTrack][g];
      if (!state.pattern[state.selectedTrack][g]) state.pLocks[state.selectedTrack][g] = null;
    } else {
      state.pLockStep = null;
      state.selectedTrack = i;
      engine.fireTrack(state, i);
      ensurePlayheadAnim();
    }
    renderUI();
  };
  padGrid.appendChild(b);
  return b;
});

function renderUI() {
  drawOled(oledCanvas, state, dragEnvNode);
  knobDrawers.forEach((fn) => fn());

  document.getElementById('nudge-left').textContent = `◀ ${NUDGE_LABELS[state.nudgeIdx]}`;
  document.getElementById('nudge-right').textContent = `${NUDGE_LABELS[state.nudgeIdx]} ▶`;
  document.getElementById('rec-btn').classList.toggle('active-rec', state.isRecording);
  document.getElementById('live-btn').classList.toggle('active-rec', state.isLiveRecording || state.liveCountdown !== null);
  document.getElementById('play-btn').classList.toggle('active-play', state.isPlaying);
  document.getElementById('mute-btn').classList.toggle('active-mute', state.isMuteMode);
  document.getElementById('solo-btn').classList.toggle('active-solo', state.isSoloMode);
  const expBtn = document.getElementById('export-btn');
  expBtn.textContent = state.isExporting ? '■ REC..' : 'EXPORT';
  expBtn.classList.toggle('active-rec', state.isExporting);

  document.getElementById('kb-mode-pitch').classList.toggle('active-trk', state.kbKeyboardMode);

  fxEls.forEach((el, idx) => {
    const k = fxKeys[idx];
    el.textContent = k === 'trk' ? 'TRACK' : k === 'master' ? 'MASTER' : `${idx - 1}\n${state.fxSlotDefs[k].slice(0, 8)}`;
    el.classList.toggle('active-trk', k === 'trk' && state.activeFxEdit === null && !state.isMasterEdit);
    el.classList.toggle('active-fx', (k === 'master' && state.isMasterEdit) || (k !== 'trk' && k !== 'master' && state.activeFxEdit === k));
  });

  presetEls.forEach((el, p) => {
    el.classList.toggle('blink', state.activePreset === p && state.blinkOn);
  });

  const total = state.numPages * STEPS_PER_PAGE;
  const selLen = Math.max(1, Math.min(total, state.tracks[state.selectedTrack].stepLen ?? total));

  const pageOffset = state.editPage * STEPS_PER_PAGE;
  const lastPlayed = (state.currentStep - 1 + total) % total;
  const selStart = Math.max(0, Math.min(Math.max(0, selLen - 2), state.globalStartStep || 0));
  const selLoopLen = Math.max(1, selLen - selStart);
  const selLastPlayed = selStart + (Math.max(0, state.masterTick - 1) % selLoopLen);
  const playPage = Math.floor(lastPlayed / STEPS_PER_PAGE);
  const pageLedsEl = document.getElementById('page-leds');
  if (pageLedsEl) {
    if (pageLedsEl.children.length !== state.numPages) {
      pageLedsEl.innerHTML = '';
      for (let p = 0; p < state.numPages; p++) {
        const dot = document.createElement('div');
        dot.className = 'page-led';
        pageLedsEl.appendChild(dot);
      }
    }
    Array.from(pageLedsEl.children).forEach((dot, p) => {
      dot.className = 'page-led';
      if (state.isPlaying && p === playPage) dot.classList.add('play');
      else if (p === state.editPage) dot.classList.add('edit');
    });
  }
  padEls.forEach((el, i) => {
    const trk = state.tracks[i];
    const g = pageOffset + i;
    const inLen = g >= selStart && g < selLen;
    el.textContent = state.isRecording ? `${g + 1}` : `${i + 1}\n${trk.name}`;
    el.className = 'pad';
    if (trk.mode === 'sample') el.classList.add('loaded');
    if (trk.mode === 'synth') el.classList.add('synth');
    if (state.isRecording && !inLen) el.style.opacity = '0.3';
    else el.style.opacity = '1';
    if (!state.isRecording && i === state.selectedTrack) el.classList.add('selected');
    if (state.isRecording && inLen && state.pattern[state.selectedTrack][g]) el.classList.add('step-on');
    if (state.isRecording && inLen && state.pLocks[state.selectedTrack][g]) el.classList.add('plock');
    if (state.isRecording && inLen && state.pLockStep === g) el.classList.add('plock-active');
    if (state.mutedTracks[i]) el.classList.add('muted');
    if (state.soloedTracks[i]) el.classList.add('soloed');
    const isHead = state.isPlaying && (state.isRecording ? (inLen && g === selLastPlayed) : g === lastPlayed);
    if (isHead) el.classList.add('playhead');
  });

  drawKeyboard();
  launchpad.updateLEDs(state);
}

// --- 3-Octave Virtual + Laptop Keyboard (C0..C8, defaults to C4 in C3..B5) ---
const kbCanvas = document.getElementById('keyboard');
let kbBaseOctave = 3;
let kbOctave = 4;
const kbActiveNotes = new Set();
const kbHeldKeys = new Set();
const WHITE_SEMIS = [0, 2, 4, 5, 7, 9, 11];
const BLACK_DEFS = [[1, 1], [3, 2], [6, 4], [8, 5], [10, 6]];
const KEY_MAP = {
  a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6,
  g: 7, y: 8, h: 9, u: 10, j: 11, k: 12,
  o: 13, l: 14, p: 15, ';': 16, "'": 17,
};
const SEMI_TO_CHAR = {
  0: 'A', 1: 'W', 2: 'S', 3: 'E', 4: 'D', 5: 'F', 6: 'T',
  7: 'G', 8: 'Y', 9: 'H', 10: 'U', 11: 'J', 12: 'K',
  13: 'O', 14: 'L', 15: 'P', 16: ';', 17: "'",
};

function triggerKeyboardNote(midiNote) {
  const idx = state.selectedTrack;
  const trk = state.tracks[idx];
  const freq = 440 * Math.pow(2, (midiNote - 69) / 12);
  const rateRatio = Math.pow(2, (midiNote - 60) / 12);

  if (state.isLiveRecording) {
    const elapsedBeats = Math.min(0.25, Math.max(0, ((performance.now() / 1000) - state.lastStepTime) * (state.bpm / 60)));
    const target = elapsedBeats <= 0.125 ? state.lastPlayedStep : (state.lastPlayedStep + 1) % (state.numPages * STEPS_PER_PAGE);
    state.pattern[idx][target] = true;
    state.microTiming[idx][target] = elapsedBeats <= 0.125 ? elapsedBeats : elapsedBeats - 0.25;
    state.pLocks[idx][target] ||= {};
    if (trk.mode === 'synth') state.pLocks[idx][target].freq = freq;
    else if (trk.mode === 'sample') state.pLocks[idx][target].rate = rateRatio;
    engine.fireTrack(state, idx, target);
    ensurePlayheadAnim();
  } else if (state.isRecording && state.pLockStep !== null) {
    state.pLocks[idx][state.pLockStep] ||= {};
    if (trk.mode === 'synth') state.pLocks[idx][state.pLockStep].freq = freq;
    else if (trk.mode === 'sample') state.pLocks[idx][state.pLockStep].rate = rateRatio;
    engine.fireTrack(state, idx, state.pLockStep);
    ensurePlayheadAnim();
  } else {
    if (trk.mode === 'synth') trk.synthArgs.freq = freq;
    else if (trk.mode === 'sample') trk.rate = rateRatio;
    engine.fireTrack(state, idx);
    ensurePlayheadAnim();
  }
}

function drawKeyboard() {
  if (!kbCanvas) return;
  const ctx = kbCanvas.getContext('2d');
  const w = kbCanvas.width;
  const h = kbCanvas.height;
  const whiteW = w / 21;
  const blackW = whiteW * 0.6;
  const blackH = h * 0.6;
  ctx.clearRect(0, 0, w, h);

  for (let wIdx = 0; wIdx < 21; wIdx++) {
    const oct = Math.floor(wIdx / 7);
    const octNum = kbBaseOctave + oct;
    const semi = WHITE_SEMIS[wIdx % 7];
    const midi = (octNum + 1) * 12 + semi;
    const x = wIdx * whiteW;
    const isActive = kbActiveNotes.has(midi);
    const relSemi = midi - (kbOctave + 1) * 12;
    const keyLbl = SEMI_TO_CHAR[relSemi];

    ctx.fillStyle = isActive ? '#9BE2FF' : (octNum === kbOctave ? '#F2F4F8' : '#CFD4DC');
    ctx.fillRect(x, 0, whiteW, h);
    ctx.strokeStyle = '#1B1B1E';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, 0, whiteW, h);

    if (semi === 0) {
      ctx.fillStyle = '#44505C';
      ctx.font = 'bold 9px Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`C${octNum}`, x + 3, h - 22);
    }
    if (keyLbl) {
      ctx.fillStyle = '#1B1B1E';
      ctx.font = 'bold 10px Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(keyLbl, x + whiteW / 2, h - 7);
    }
  }

  for (let oct = 0; oct < 3; oct++) {
    const octNum = kbBaseOctave + oct;
    for (const [semi, boundary] of BLACK_DEFS) {
      const midi = (octNum + 1) * 12 + semi;
      const bx = (oct * 7 + boundary) * whiteW - blackW / 2;
      const isActive = kbActiveNotes.has(midi);
      const relSemi = midi - (kbOctave + 1) * 12;
      const keyLbl = SEMI_TO_CHAR[relSemi];

      ctx.fillStyle = isActive ? '#4DE1FF' : '#181A20';
      ctx.fillRect(bx, 0, blackW, blackH);
      ctx.strokeStyle = '#000';
      ctx.strokeRect(bx, 0, blackW, blackH);

      if (keyLbl) {
        ctx.fillStyle = isActive ? '#000' : '#fff';
        ctx.font = 'bold 9.5px Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(keyLbl, bx + blackW / 2, blackH - 6);
      }
    }
  }

  const octBadge = document.getElementById('kb-oct-badge');
  if (octBadge) octBadge.innerHTML = `OCT C${kbOctave}<br>(◀/▶)`;
}

function keyAtPoint(x, y) {
  const whiteW = kbCanvas.width / 21;
  const blackW = whiteW * 0.6;
  const blackH = kbCanvas.height * 0.6;
  if (y <= blackH) {
    for (let oct = 0; oct < 3; oct++) {
      for (const [semi, boundary] of BLACK_DEFS) {
        const bx = (oct * 7 + boundary) * whiteW - blackW / 2;
        if (x >= bx && x <= bx + blackW) {
          return (kbBaseOctave + oct + 1) * 12 + semi;
        }
      }
    }
  }
  const wIdx = Math.max(0, Math.min(20, Math.floor(x / whiteW)));
  const oct = Math.floor(wIdx / 7);
  return (kbBaseOctave + oct + 1) * 12 + WHITE_SEMIS[wIdx % 7];
}

let mouseKbNote = null;
kbCanvas.onmousedown = (e) => {
  const r = kbCanvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (kbCanvas.width / r.width);
  const y = (e.clientY - r.top) * (kbCanvas.height / r.height);
  mouseKbNote = keyAtPoint(x, y);
  kbActiveNotes.add(mouseKbNote);
  triggerKeyboardNote(mouseKbNote);
  renderUI();
};
window.addEventListener('mouseup', () => {
  if (mouseKbNote !== null) {
    kbActiveNotes.delete(mouseKbNote);
    mouseKbNote = null;
    drawKeyboard();
  }
});

const GRID_KEY_MAP = {
  '1': 0, '2': 1, '3': 2, '4': 3,
  q: 4, w: 5, e: 6, r: 7,
  a: 8, s: 9, d: 10, f: 11,
  z: 12, x: 13, c: 14, v: 15,
};

window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.ctrlKey && !e.altKey && !e.metaKey && (e.code === 'KeyL' || (e.key || '').toLowerCase() === 'l')) {
    e.preventDefault();
    toggleLiveMode();
    return;
  }
  if (e.code === 'Space' || e.key === ' ' || e.key === '\u00a0') {
    e.preventDefault();
    if (e.altKey) {
      state.isRecording = !state.isRecording;
      if (state.isRecording) { state.isMuteMode = false; state.isSoloMode = false; state.isLiveRecording = false; }
      else state.pLockStep = null;
      renderUI();
    } else {
      if (state.isPlaying) {
        cancelExport();
        stopSeq();
      } else {
        startSeq();
      }
      renderUI();
    }
    return;
  }
  const c = (e.key || '').toLowerCase();
  if (!e.ctrlKey && !e.altKey && !e.metaKey && c === 'k') {
    if (!e.repeat) {
      state.kbKeyboardMode = !state.kbKeyboardMode;
      renderUI();
    }
    return;
  }
  if (state.kbKeyboardMode) {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      kbOctave = Math.min(8, kbOctave + 1);
      kbBaseOctave = Math.max(0, Math.min(6, kbOctave - 1));
      drawKeyboard();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      kbOctave = Math.max(0, kbOctave - 1);
      kbBaseOctave = Math.max(0, Math.min(6, kbOctave - 1));
      drawKeyboard();
      return;
    }
    const semi = KEY_MAP[c];
    if (semi !== undefined && !kbHeldKeys.has(c)) {
      const midi = (kbOctave + 1) * 12 + semi;
      kbHeldKeys.add(c);
      kbActiveNotes.add(midi);
      triggerKeyboardNote(midi);
      renderUI();
    }
  } else if (state.isRecording) {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      state.editPage = (state.editPage + 1) % state.numPages;
      state.pLockStep = null;
      renderUI();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      state.editPage = (state.editPage - 1 + state.numPages) % state.numPages;
      state.pLockStep = null;
      renderUI();
      return;
    }
    const idx = GRID_KEY_MAP[c];
    if (idx !== undefined && idx < STEPS_PER_PAGE && !kbHeldKeys.has(c)) {
      const g = state.editPage * STEPS_PER_PAGE + idx;
      kbHeldKeys.add(c);
      state.pattern[state.selectedTrack][g] = !state.pattern[state.selectedTrack][g];
      if (!state.pattern[state.selectedTrack][g]) {
        state.pLocks[state.selectedTrack][g] = null;
        state.microTiming[state.selectedTrack][g] = 0;
        if (state.pLockStep === g) state.pLockStep = null;
      }
      renderUI();
    }
  } else {
    const idx = GRID_KEY_MAP[c];
    if (idx !== undefined && idx < NUM_TRACKS && !kbHeldKeys.has(c)) {
      kbHeldKeys.add(c);
      if (state.isSoloMode) {
        state.soloedTracks[idx] = !state.soloedTracks[idx];
        state.selectedTrack = idx;
      } else if (state.isMuteMode) {
        state.mutedTracks[idx] = !state.mutedTracks[idx];
        state.selectedTrack = idx;
      } else if (state.isLiveRecording) {
        const elapsedBeats = Math.min(0.25, Math.max(0, ((performance.now() / 1000) - state.lastStepTime) * (state.bpm / 60)));
        const target = elapsedBeats <= 0.125 ? state.lastPlayedStep : (state.lastPlayedStep + 1) % (state.numPages * STEPS_PER_PAGE);
        state.pattern[idx][target] = true;
        state.microTiming[idx][target] = elapsedBeats <= 0.125 ? elapsedBeats : elapsedBeats - 0.25;
        state.selectedTrack = idx;
        engine.fireTrack(state, idx);
        ensurePlayheadAnim();
      } else {
        state.pLockStep = null;
        state.selectedTrack = idx;
        engine.fireTrack(state, idx);
        ensurePlayheadAnim();
      }
      renderUI();
    }
  }
});

window.addEventListener('keyup', (e) => {
  const c = (e.key || '').toLowerCase();
  const semi = KEY_MAP[c];
  kbHeldKeys.delete(c);
  if (semi !== undefined) {
    for (let o = 0; o <= 9; o++) kbActiveNotes.delete((o + 1) * 12 + semi);
    drawKeyboard();
  }
});

blinkTimer = setInterval(() => {
  if (state.activePreset !== null) {
    state.blinkOn = !state.blinkOn;
    renderUI();
  }
}, 400);

const helpModal = document.getElementById('help-modal');
document.getElementById('help-btn').onclick = () => helpModal.classList.remove('hidden');
document.getElementById('help-close-btn').onclick = () => helpModal.classList.add('hidden');
helpModal.onclick = (e) => { if (e.target === helpModal) helpModal.classList.add('hidden'); };

renderUI();

// Window resize scaling (scales all interface elements proportionally; minimum 80% of initial size)
const appEl = document.getElementById('app');
const baseAppW = appEl.offsetWidth;
const baseAppH = appEl.offsetHeight;
function updateAppScale() {
  if (!baseAppW || !baseAppH) return;
  const vw = Math.max(100, window.innerWidth - 32);
  const vh = Math.max(100, window.innerHeight - 32);
  const s = Math.max(0.8, Math.min(vw / baseAppW, vh / baseAppH));
  appEl.style.transform = `scale(${s})`;
  appEl.style.transformOrigin = 'top center';
  document.body.style.minHeight = `${Math.ceil(baseAppH * s) + 32}px`;
}
window.addEventListener('resize', updateAppScale);
updateAppScale();
