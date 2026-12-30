import { STEPS_PER_PAGE, FX_DEFS, SAMPLE_KNOB_SPECS, MASTER_SPECS, SYNTH_DEFS, getTrackParam } from './state.js';

const WAVE_RECT = { x: 12, y: 78, w: 468, h: 58 };

export function getActiveKnobSpecs(state) {
  if (state.isMasterEdit) return MASTER_SPECS;
  if (state.activeFxEdit) {
    const defName = state.fxSlotDefs[state.activeFxEdit];
    const allSpecs = FX_DEFS[defName] || [];
    const start = (state.fxKnobPage || 0) * 8;
    const slice = allSpecs.slice(start, start + 8);
    while (slice.length < 8) slice.push(null);
    return slice;
  }
  const trk = state.tracks[state.selectedTrack];
  if (trk.mode === 'synth' && trk.synthDef) return SYNTH_DEFS[trk.synthDef];
  return SAMPLE_KNOB_SPECS;
}

export function getEnvNodes(state, trk) {
  const dur = Math.max(0.001, trk.duration || 1.0);
  const rate = Math.abs(getTrackParam(state, state.selectedTrack, 'rate') || 1.0);
  const p0 = getTrackParam(state, state.selectedTrack, 'startPos') || 0;
  const atk = getTrackParam(state, state.selectedTrack, 'atk') || 0.005;
  const len = getTrackParam(state, state.selectedTrack, 'len') || 1.0;
  const rel = getTrackParam(state, state.selectedTrack, 'rel') || 0.05;
  const isRev = (trk.sampleEngine || 'main') === 'reverse';
  const x0 = isRev ? WAVE_RECT.x + (1 - p0) * WAVE_RECT.w : WAVE_RECT.x + p0 * WAVE_RECT.w;
  const x1 = isRev ? Math.max(WAVE_RECT.x, x0 - ((atk * rate) / dur) * WAVE_RECT.w) : Math.min(WAVE_RECT.x + WAVE_RECT.w, x0 + ((atk * rate) / dur) * WAVE_RECT.w);
  const x2 = isRev ? Math.max(WAVE_RECT.x, x1 - ((len * rate) / dur) * WAVE_RECT.w) : Math.min(WAVE_RECT.x + WAVE_RECT.w, x1 + ((len * rate) / dur) * WAVE_RECT.w);
  const x3 = isRev ? Math.max(WAVE_RECT.x, x2 - ((rel * rate) / dur) * WAVE_RECT.w) : Math.min(WAVE_RECT.x + WAVE_RECT.w, x2 + ((rel * rate) / dur) * WAVE_RECT.w);
  const yFor = (lvl) => WAVE_RECT.y + WAVE_RECT.h - 4 - Math.max(0, Math.min(1, lvl)) * (WAVE_RECT.h - 8);
  return [
    { x: x0, y: yFor(getTrackParam(state, state.selectedTrack, 'lvl0') ?? trk.envLvls[0]) },
    { x: x1, y: yFor(getTrackParam(state, state.selectedTrack, 'lvl1') ?? trk.envLvls[1]) },
    { x: x2, y: yFor(getTrackParam(state, state.selectedTrack, 'lvl2') ?? trk.envLvls[2]) },
    { x: x3, y: yFor(getTrackParam(state, state.selectedTrack, 'lvl3') ?? trk.envLvls[3]) },
  ];
}

export function drawOled(canvas, state, dragNode = null) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const trk = state.tracks[state.selectedTrack];

  ctx.fillStyle = '#0D1216';
  ctx.fillRect(0, 0, w, h);

  // Track badge
  ctx.fillStyle = state.isRecording ? '#FF4D3D' : '#9BE2FF';
  ctx.fillRect(10, 8, 42, 20);
  ctx.fillStyle = '#0D1216';
  ctx.font = 'bold 11px Helvetica';
  ctx.textAlign = 'center';
  ctx.fillText(`T${String(state.selectedTrack + 1).padStart(2, '0')}`, 31, 22);

  // Title
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px Menlo, monospace';
  ctx.fillStyle = state.isMasterEdit || state.activeFxEdit ? '#F5B82E' : '#E6F7FF';
  let title = 'NO SAMPLE / SYNTH LOADED';
  if (state.isMasterEdit) {
    title = 'MASTER SETTINGS';
  } else if (state.activeFxEdit) {
    const defName = state.fxSlotDefs[state.activeFxEdit];
    const numPages = Math.max(1, Math.ceil((FX_DEFS[defName]?.length || 0) / 8));
    const pgStr = numPages > 1 ? ` (P${(state.fxKnobPage || 0) + 1}/${numPages})` : '';
    title = `FX ${state.activeFxEdit.toUpperCase()}${pgStr}: \\${defName}`;
  } else if (trk.mode === 'synth') title = `SYNTH: \\${trk.synthDef}`;
  else if (trk.mode === 'sample') title = `${trk.name} (${trk.duration.toFixed(2)}s)`;
  ctx.fillText(title, 62, 22);

  // Mode / BPM / Page
  ctx.font = '10px Menlo, monospace';
  ctx.fillStyle = state.isMasterEdit || state.activeFxEdit || state.pLockStep !== null ? '#F5B82E' : state.isRecording || state.isLiveRecording ? '#FF4D3D' : '#9BE2FF';
  let mode = 'READY';
  if (state.isMasterEdit) mode = 'EDIT MASTER';
  else if (state.activeFxEdit) mode = `EDIT ${state.activeFxEdit.toUpperCase()}`;
  else if (state.pLockStep !== null) mode = `P-LOCK S${state.pLockStep + 1}`;
  else if (state.isLiveRecording) mode = 'LIVE REC';
  else if (state.isRecording) mode = 'REC STEPS';
  else if (state.isPlaying) mode = 'PLAYING';
  ctx.fillText(`${state.bpm} BPM  |  PG ${state.editPage + 1}/${state.numPages}  |  ${mode}`, 12, 41);

  // 8 knob readouts
  const specs = getActiveKnobSpecs(state);
  ctx.font = '9.5px Menlo, monospace';
  specs.forEach((info, k) => {
    if (!info) return;
    const col = k % 4;
    const row = Math.floor(k / 4);
    let val = 0;
    if (state.isMasterEdit) {
      const total = state.numPages * STEPS_PER_PAGE;
      if (info.key === 'mvol') val = state.masterVol;
      else if (info.key === 'bpm') val = state.bpm;
      else if (info.key === 'gstr') val = state.globalStartStep;
      else if (info.key === 'glen') val = state.globalTrackLen;
      else if (info.key === 'swing') val = state.swing;
      else if (info.key === 'tlen') val = trk.stepLen ?? total;
      else if (info.key === 'tsNum') val = state.tsNum || 4;
      else if (info.key === 'tsDen') val = state.tsDen || 4;
    } else if (state.activeFxEdit) {
      val = state.fxParams[state.activeFxEdit][info.key];
    } else {
      val = getTrackParam(state, state.selectedTrack, info.key);
    }
    const isMasterInt = state.isMasterEdit && ['bpm', 'gstr', 'glen', 'swing', 'tlen', 'tsNum', 'tsDen'].includes(info.key);
    const valStr = isMasterInt
      ? String(Math.round(val ?? 0))
      : (val ?? 0).toFixed(info.key === 'rateRand' ? 3 : 2);
    ctx.fillStyle = state.activeKnob === k ? info.color : '#B8C8D0';
    ctx.fillText(`${info.label.padEnd(5, ' ')} ${valStr}`, 12 + col * 118, 56 + row * 14);
  });

  // Waveform box
  ctx.fillStyle = '#090D10';
  ctx.fillRect(WAVE_RECT.x, WAVE_RECT.y, WAVE_RECT.w, WAVE_RECT.h);
  ctx.strokeStyle = '#1F2B33';
  ctx.strokeRect(WAVE_RECT.x, WAVE_RECT.y, WAVE_RECT.w, WAVE_RECT.h);

  if (trk.waveform) {
    const bins = trk.waveform;
    const binW = WAVE_RECT.w / bins.length;
    const midY = WAVE_RECT.y + WAVE_RECT.h / 2;
    const halfH = WAVE_RECT.h / 2 - 4;
    const nodes = getEnvNodes(state, trk);
    const dur = Math.max(0.001, trk.duration);
    const rate = Math.abs(getTrackParam(state, state.selectedTrack, 'rate') || 1);
    const isRev = (trk.sampleEngine || 'main') === 'reverse';
    const rawStart = getTrackParam(state, state.selectedTrack, 'startPos') || 0;
    const p0 = isRev ? 1 - rawStart : rawStart;
    const dAtk = (getTrackParam(state, state.selectedTrack, 'atk') * rate) / dur;
    const dLen = (getTrackParam(state, state.selectedTrack, 'len') * rate) / dur;
    const dRel = (getTrackParam(state, state.selectedTrack, 'rel') * rate) / dur;
    const p1 = isRev ? p0 - dAtk : p0 + dAtk;
    const p2 = isRev ? p1 - dLen : p1 + dLen;
    const p3 = isRev ? p2 - dRel : p2 + dRel;
    const lvls = trk.envLvls;

    for (let b = 0; b < bins.length; b++) {
      const pos = b / bins.length;
      let gain = 0;
      if (isRev) {
        if (pos <= p0 && pos >= p3) {
          if (pos >= p1) gain = p0 > p1 ? lvls[0] + (lvls[1] - lvls[0]) * ((p0 - pos) / (p0 - p1)) : lvls[1];
          else if (pos >= p2) gain = p1 > p2 ? lvls[1] + (lvls[2] - lvls[1]) * ((p1 - pos) / (p1 - p2)) : lvls[2];
          else gain = p2 > p3 ? lvls[2] + (lvls[3] - lvls[2]) * ((p2 - pos) / (p2 - p3)) : lvls[3];
        }
      } else if (pos >= p0 && pos <= p3) {
        if (pos <= p1) gain = p1 > p0 ? lvls[0] + (lvls[1] - lvls[0]) * ((pos - p0) / (p1 - p0)) : lvls[1];
        else if (pos <= p2) gain = p2 > p1 ? lvls[1] + (lvls[2] - lvls[1]) * ((pos - p1) / (p2 - p1)) : lvls[2];
        else gain = p3 > p2 ? lvls[2] + (lvls[3] - lvls[2]) * ((pos - p2) / (p3 - p2)) : lvls[3];
      }
      ctx.fillStyle = `rgba(155, 226, 255, ${0.18 + gain * 0.82})`;
      const barH = Math.max(1, bins[b] * halfH);
      ctx.fillRect(WAVE_RECT.x + b * binW, midY - barH, Math.max(1, binW - 0.5), barH * 2);
    }

    // Envelope polyline + dots
    ctx.strokeStyle = '#FFE066';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(nodes[0].x, nodes[0].y);
    nodes.slice(1).forEach((pt) => ctx.lineTo(pt.x, pt.y));
    ctx.stroke();

    nodes.forEach((pt, idx) => {
      ctx.fillStyle = dragNode === idx ? '#fff' : '#FFE066';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, dragNode === idx ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Playhead
    if (trk.playStartTime !== null) {
      const elapsed = performance.now() / 1000 - trk.playStartTime;
      const eng = trk.playEngine || 'main';
      const envDur = (trk.atk || 0.005) + (trk.len || 1.0) + (trk.rel || 0.05);
      const maxPlay = eng === 'granular' ? envDur : Math.min(dur, envDur);
      if (elapsed >= 0 && elapsed < maxPlay) {
        let normPos;
        if (eng === 'granular') {
          const gIdx = Math.floor(elapsed * (trk.playGrainFreq || 14.0));
          const s = Math.sin(gIdx * 12.9898 + trk.playStartTime * 78.233) * 43758.5453;
          const h = Math.abs(s - Math.floor(s));
          const sp = trk.playStartPos || 0;
          normPos = Math.min(1, Math.max(0, sp + h * Math.max(0.05, 0.98 - sp)));
        } else {
          normPos = Math.min(1, Math.max(0, trk.playStartPos + (elapsed * trk.playRate) / dur));
        }
        ctx.strokeStyle = '#F5B82E';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(WAVE_RECT.x + normPos * WAVE_RECT.w, WAVE_RECT.y + 1);
        ctx.lineTo(WAVE_RECT.x + normPos * WAVE_RECT.w, WAVE_RECT.y + WAVE_RECT.h - 1);
        ctx.stroke();
      }
    }
  } else {
    ctx.fillStyle = trk.mode === 'synth' ? '#9BE2FF' : '#526773';
    ctx.font = '11px Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(trk.mode === 'synth' ? `SYNTHDEF: \\${trk.synthDef}` : 'DROP AUDIO OR SYNTH ON ANY PAD', w / 2, WAVE_RECT.y + 33);
  }

  // Mini step grid: up to 4 pages (1/4th height each)
  const stepW = (w - 24) / STEPS_PER_PAGE;
  const totalSteps = state.numPages * STEPS_PER_PAGE;
  const lastPlayed = (state.currentStep - 1 + totalSteps) % totalSteps;
  const startPage = state.numPages <= 4 ? 0 : Math.floor(state.editPage / 4) * 4;
  const selLen = Math.max(1, Math.min(totalSteps, state.tracks[state.selectedTrack].stepLen ?? totalSteps));
  const selStart = Math.max(0, Math.min(Math.max(0, selLen - 2), state.globalStartStep || 0));
  const selLoopLen = Math.max(1, selLen - selStart);
  const selLastPlayed = selStart + (Math.max(0, state.masterTick - 1) % selLoopLen);
  const rowH = 8;
  const rowStep = 9.5;
  for (let rowIdx = 0; rowIdx < 4; rowIdx++) {
    const p = startPage + rowIdx;
    if (p >= state.numPages) break;
    const ry = 143 + rowIdx * rowStep;
    const isEditRow = p === state.editPage;
    for (let i = 0; i < STEPS_PER_PAGE; i++) {
      const g = p * STEPS_PER_PAGE + i;
      const inLen = g >= selStart && g < selLen;
      const active = inLen && state.pattern[state.selectedTrack][g];
      ctx.fillStyle = active ? '#FF4D3D' : (!inLen ? '#090E12' : (isEditRow ? '#1F333E' : '#131E26'));
      ctx.fillRect(12 + i * stepW + 1, ry, Math.max(2, stepW - 2), rowH);
      if (state.isPlaying && inLen && g === selLastPlayed) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(12 + i * stepW + 1, ry, Math.max(2, stepW - 2), rowH);
      }
    }
  }

  if (state.liveCountdown !== null && state.liveCountdown !== undefined) {
    ctx.fillStyle = 'rgba(13, 18, 22, 0.75)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#FF4D3D';
    ctx.font = 'bold 82px Helvetica, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(state.liveCountdown), w / 2, h / 2 + 4);
    ctx.textBaseline = 'alphabetic';
  }
}

export { WAVE_RECT };
