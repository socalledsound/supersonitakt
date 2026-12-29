import {
  NUM_TRACKS, STEPS_PER_PAGE, NUDGE_STEPS, NUDGE_LABELS,
  FX_SEND_SPECS, FX_DEFS, SYNTH_DEFS,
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
  let count = 4;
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
      const maxPlay = Math.min(t.duration, t.atk + t.len + t.rel);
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
    const newLvl = Math.max(0, Math.min(1, (WAVE_RECT.y + WAVE_RECT.h - 4 - my) / (WAVE_RECT.h - 8)));
    trk.envLvls[dragEnvNode] = newLvl;

    const x0 = WAVE_RECT.x + (trk.startPos * WAVE_RECT.w);
    const x1 = x0 + ((trk.atk * rate) / dur) * WAVE_RECT.w;
    const x2 = x1 + ((trk.len * rate) / dur) * WAVE_RECT.w;
    if (dragEnvNode === 0) {
      trk.startPos = Math.max(0, Math.min(0.99, (mx - WAVE_RECT.x) / WAVE_RECT.w));
    } else if (dragEnvNode === 1) {
      const clampedX = Math.max(x0, Math.min(WAVE_RECT.x + WAVE_RECT.w, mx));
      trk.atk = Math.max(0.001, Math.min(1.0, ((clampedX - x0) / WAVE_RECT.w) * dur / rate));
    } else if (dragEnvNode === 2) {
      const clampedX = Math.max(x1, Math.min(WAVE_RECT.x + WAVE_RECT.w, mx));
      trk.len = Math.max(0.02, Math.min(dur, ((clampedX - x1) / WAVE_RECT.w) * dur / rate));
    } else if (dragEnvNode === 3) {
      const clampedX = Math.max(x2, Math.min(WAVE_RECT.x + WAVE_RECT.w, mx));
      trk.rel = Math.max(0.005, Math.min(2.0, ((clampedX - x2) / WAVE_RECT.w) * dur / rate));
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
document.getElementById('boot-btn').onclick = async () => {
  const status = document.getElementById('status-text');
  status.textContent = 'AUDIO: BOOTING SUPERSONIC...';
  try {
    await engine.init(state);
    try {
      const manifest = await (await fetch(`${import.meta.env.BASE_URL || './'}snds-manifest.json`)).json();
      const baseFiles = manifest.base_temp || [];
      for (let i = 0; i < Math.min(8, baseFiles.length); i++) {
        await engine.loadSampleUrl(state.tracks[i], `base_temp/${baseFiles[i]}`);
      }
    } catch (e) {
      console.warn('Could not load base_temp:', e);
    }
    const first8Synths = Object.keys(SYNTH_DEFS).slice(0, 8);
    first8Synths.forEach((sym, i) => engine.loadSynthDef(state.tracks[16 + i], sym));

    const lpStatus = await launchpad.init({
      onTrackPad: (i) => {
        if (state.isMuteMode) {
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
        } else if (cc === 2) {
          cancelExport();
          stopSeq();
          renderUI();
        } else if (cc === 3) {
          state.isMuteMode = !state.isMuteMode;
          if (state.isMuteMode) { state.isRecording = false; state.pLockStep = null; }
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
    status.textContent = `AUDIO: READY (${lpStatus})`;
    renderUI();
  } catch (err) {
    status.textContent = `AUDIO ERROR: ${err.message}`;
    console.error(err);
  }
};

// --- Palettes ---
const sndsList = document.getElementById('snds-list');
fetch(`${import.meta.env.BASE_URL || './'}snds-manifest.json`)
  .then((r) => r.json())
  .then((manifest) => (manifest.snds || []))
  .then((files) => {
    files.forEach((filename) => {
      const el = document.createElement('div');
      el.className = 'drag-item snd';
      el.textContent = filename.replace(/\.[^.]+$/, '');
      el.title = filename;
      el.draggable = true;
      el.ondragstart = (e) => e.dataTransfer.setData('application/x-snd', filename);
      sndsList.appendChild(el);
    });
  })
  .catch((err) => console.warn('Could not load /api/snds:', err));

const synthsList = document.getElementById('synths-list');
Object.keys(SYNTH_DEFS).forEach((name) => {
  const el = document.createElement('div');
  el.className = 'drag-item synth';
  el.textContent = `\\${name}`;
  el.draggable = true;
  el.ondragstart = (e) => e.dataTransfer.setData('application/x-synth', name);
  synthsList.appendChild(el);
});

const fxList = document.getElementById('fx-list');
Object.keys(FX_DEFS).forEach((name) => {
  const el = document.createElement('div');
  el.className = 'drag-item fx';
  el.textContent = `\\${name}`;
  el.draggable = true;
  el.ondragstart = (e) => e.dataTransfer.setData('application/x-fx', name);
  fxList.appendChild(el);
});

// --- Knobs (Master + 4x4 Grid) ---
function drawKnobCanvas(canvas, label, valText, norm, color, engaged) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const cx = canvas.width / 2;
  const cy = 32;
  const r = 20;

  ctx.strokeStyle = engaged ? color : '#32323A';
  ctx.lineWidth = engaged ? 3 : 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = engaged ? color : `${color}77`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 1, 0.75 * Math.PI, 0.75 * Math.PI + norm * 1.5 * Math.PI);
  ctx.stroke();

  ctx.fillStyle = '#2C2C32';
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

  ctx.fillStyle = engaged ? color : '#C8C8D0';
  ctx.font = 'bold 9.5px Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, 68);
  ctx.fillStyle = '#8E9AA0';
  ctx.font = '9px Menlo, monospace';
  ctx.fillText(valText, cx, 80);
}

function attachKnob(container, getSpecAndVal, onChange, id) {
  const c = document.createElement('canvas');
  c.width = 68;
  c.height = 86;
  container.appendChild(c);

  let startY = 0;
  let startNorm = 0;
  const onMove = (e) => {
    const info = getSpecAndVal();
    if (!info) return;
    const norm = Math.max(0, Math.min(1, startNorm + (startY - e.clientY) / 120));
    onChange(mapSpec(info.spec, norm), info.spec);
    renderUI();
  };
  const onUp = () => {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
  };
  c.onmousedown = (e) => {
    const info = getSpecAndVal();
    if (!info) return;
    state.activeKnob = id;
    startY = e.clientY;
    startNorm = unmapSpec(info.spec, info.val);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    renderUI();
  };

  return () => {
    const info = getSpecAndVal();
    if (!info) drawKnobCanvas(c, '---', '---', 0, '#526773', false);
    else drawKnobCanvas(c, info.spec.label, Number(info.val).toFixed(2), unmapSpec(info.spec, info.val), info.spec.color, state.activeKnob === id);
  };
}

const knobDrawers = [];
knobDrawers.push(attachKnob(
  document.getElementById('knob-master-vol'),
  () => ({ spec: { label: 'M.VOL', min: 0, max: 1.5, warp: 'lin', color: '#FFFFFF' }, val: state.masterVol }),
  (v) => { state.masterVol = v; engine.setMasterVol(v); },
  'mvol'
));
knobDrawers.push(attachKnob(
  document.getElementById('knob-master-bpm'),
  () => ({ spec: { label: 'BPM', min: 40, max: 240, warp: 'lin', color: '#00E5A3' }, val: state.bpm }),
  (v) => { state.bpm = Math.round(v); },
  'mbpm'
));

const knobGrid = document.getElementById('knob-grid');
for (let k = 0; k < 16; k++) {
  const slot = document.createElement('div');
  slot.className = 'knob-slot';
  knobGrid.appendChild(slot);

  if (k < 8) {
    knobDrawers.push(attachKnob(
      slot,
      () => {
        const spec = getActiveKnobSpecs(state)[k];
        if (!spec) return null;
        const val = state.activeFxEdit
          ? state.fxParams[state.activeFxEdit][spec.key]
          : getTrackParam(state, state.selectedTrack, spec.key);
        return { spec, val: val ?? 0 };
      },
      (v, spec) => {
        const trk = state.tracks[state.selectedTrack];
        if (state.activeFxEdit) {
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
      const cur = state.currentStep;
      const nxt = (cur + 1) % total;
      state.lastPlayedStep = cur;
      state.lastStepTime = now;
      for (let t = 0; t < NUM_TRACKS; t++) {
        if (state.pattern[t][cur]) engine.fireTrack(state, t, cur);
      }
      ensurePlayheadAnim();
      state.currentStep = nxt;
      nextStepTime += stepDur;
      renderUI();
    }
  }, 15);
}

function stopSeq() {
  cancelCountdown();
  state.isPlaying = false;
  state.isLiveRecording = false;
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
document.getElementById('export-bars').onchange = (e) => {
  state.exportBars = Math.max(1, Math.min(64, parseInt(e.target.value, 10) || 4));
  e.target.value = state.exportBars;
};
document.getElementById('export-btn').onclick = () => {
  if (!engine.ready) return;
  if (state.isExporting) {
    cancelExport();
    stopSeq();
    renderUI();
    return;
  }
  const bars = Math.max(1, Math.min(64, parseInt(document.getElementById('export-bars').value, 10) || 4));
  state.exportBars = bars;
  stopSeq();
  if (!engine.startWavCapture()) return;
  state.isExporting = true;
  startSeq();
  renderUI();

  const patternMs = bars * 4 * (60 / state.bpm) * 1000;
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
        a.download = `supersonitakt-${bars}bars.wav`;
        a.click();
      }
      renderUI();
    }, 10000);
  }, patternMs);
};
document.getElementById('mute-btn').onclick = () => {
  state.isMuteMode = !state.isMuteMode;
  if (state.isMuteMode) { state.isRecording = false; state.pLockStep = null; }
  renderUI();
};
document.getElementById('func-btn').onclick = () => {
  state.editPage = (state.editPage + 1) % state.numPages;
  state.pLockStep = null;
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

// FX buttons (1..4 swappable slots + TRK; 2-page support for multi-param FX)
const fxBtnsEl = document.getElementById('fx-btns');
const fxKeys = ['rev', 'eq', 'res', 'del', 'trk'];
const fxEls = fxKeys.map((k, idx) => {
  const b = document.createElement('button');
  b.className = 'btn';
  b.textContent = k === 'trk' ? 'TRK' : `${idx + 1}\n${state.fxSlotDefs[k].slice(0, 8)}`;
  b.onclick = () => {
    if (k === 'trk') {
      state.activeFxEdit = null;
      state.fxKnobPage = 0;
    } else if (state.activeFxEdit === k) {
      const defName = state.fxSlotDefs[k];
      const numPages = Math.max(1, Math.ceil((FX_DEFS[defName]?.length || 0) / 8));
      if (state.fxKnobPage + 1 < numPages) {
        state.fxKnobPage += 1;
      } else {
        state.activeFxEdit = null;
        state.fxKnobPage = 0;
      }
    } else {
      state.activeFxEdit = k;
      state.fxKnobPage = 0;
    }
    renderUI();
  };
  if (k !== 'trk') {
    b.ondragover = (e) => e.preventDefault();
    b.ondrop = (e) => {
      e.preventDefault();
      const fxName = e.dataTransfer.getData('application/x-fx');
      if (fxName && FX_DEFS[fxName]) {
        engine.swapFxSlot(state, k, fxName);
        renderUI();
      }
    };
  }
  fxBtnsEl.appendChild(b);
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

// 32 Pads
const padGrid = document.getElementById('pad-grid');
const padEls = Array.from({ length: NUM_TRACKS }, (_, i) => {
  const b = document.createElement('button');
  b.className = 'pad';
  b.ondragover = (e) => e.preventDefault();
  b.ondrop = async (e) => {
    e.preventDefault();
    const synthName = e.dataTransfer.getData('application/x-synth');
    if (synthName) {
      engine.loadSynthDef(state.tracks[i], synthName);
      state.selectedTrack = i;
      renderUI();
      return;
    }
    const sndFilename = e.dataTransfer.getData('application/x-snd');
    if (sndFilename) {
      await engine.loadSampleUrl(state.tracks[i], sndFilename);
      state.selectedTrack = i;
      renderUI();
      return;
    }
    const file = e.dataTransfer.files[0];
    if (file) {
      await engine.loadSampleFile(state.tracks[i], file);
      state.selectedTrack = i;
      renderUI();
    }
  };
  b.onclick = (e) => {
    const g = state.editPage * STEPS_PER_PAGE + i;
    if (e.ctrlKey) {
      state.tracks[i].mode = 'empty';
      state.tracks[i].name = 'EMPTY';
      state.tracks[i].waveform = null;
    } else if (e.altKey && state.isRecording) {
      state.pattern[state.selectedTrack][g] = true;
      state.pLocks[state.selectedTrack][g] ||= {};
      state.pLockStep = state.pLockStep === g ? null : g;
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
  const expBtn = document.getElementById('export-btn');
  expBtn.textContent = state.isExporting ? '■ REC..' : 'EXPORT';
  expBtn.classList.toggle('active-rec', state.isExporting);

  fxEls.forEach((el, idx) => {
    const k = fxKeys[idx];
    el.textContent = k === 'trk' ? 'TRK' : `${idx + 1}\n${state.fxSlotDefs[k].slice(0, 8)}`;
    el.classList.toggle('active-trk', k === 'trk' && state.activeFxEdit === null);
    el.classList.toggle('active-fx', k !== 'trk' && state.activeFxEdit === k);
  });

  presetEls.forEach((el, p) => {
    el.classList.toggle('blink', state.activePreset === p && state.blinkOn);
  });

  const pageOffset = state.editPage * STEPS_PER_PAGE;
  const total = state.numPages * STEPS_PER_PAGE;
  const lastPlayed = (state.currentStep - 1 + total) % total;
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
    el.textContent = state.isRecording ? `${g + 1}` : `${i + 1}\n${trk.name}`;
    el.className = 'pad';
    if (trk.mode === 'sample') el.classList.add('loaded');
    if (trk.mode === 'synth') el.classList.add('synth');
    if (!state.isRecording && i === state.selectedTrack) el.classList.add('selected');
    if (state.isRecording && state.pattern[state.selectedTrack][g]) el.classList.add('step-on');
    if (state.isRecording && state.pLocks[state.selectedTrack][g]) el.classList.add('plock');
    if (state.isRecording && state.pLockStep === g) el.classList.add('plock-active');
    if (state.mutedTracks[i]) el.classList.add('muted');
    if (state.isPlaying && g === lastPlayed) el.classList.add('playhead');
  });

  launchpad.updateLEDs(state);
}

blinkTimer = setInterval(() => {
  if (state.activePreset !== null) {
    state.blinkOn = !state.blinkOn;
    renderUI();
  }
}, 400);

renderUI();
