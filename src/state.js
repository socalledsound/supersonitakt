export const NUM_TRACKS = 16;
export const STEPS_PER_PAGE = 16;
export const NUDGE_STEPS = [1 / 128, 1 / 64, 1 / 32, 1 / 16, 1 / 8, 1 / 4];
export const NUDGE_LABELS = ['1/128', '1/64', '1/32', '1/16', '1/8', '1/4'];

export const SAMPLE_KNOB_SPECS = [
  { key: 'amp',      label: 'AMP',   min: 0.0,   max: 1.5,  warp: 'lin', color: '#FF4D3D' },
  { key: 'rate',     label: 'RATE',  min: 0.25,  max: 2.0,  warp: 'lin', color: '#FF8C24' },
  { key: 'stretch',  label: 'STRCH', min: 0.25,  max: 4.0,  warp: 'exp', color: '#6EEB83' },
  { key: 'rateRand', label: 'WOBBLE', min: 0.0,   max: 0.5,  step: 0.005, warp: 'lin', color: '#F5B82E' },
  { key: 'startPos', label: 'START', min: 0.0,   max: 0.99, warp: 'lin', color: '#4DE1FF' },
  { key: 'atk',      label: 'ATK',   min: 0.001, max: 1.0,  warp: 'exp', color: '#5C8AFF' },
  { key: 'len',      label: 'LEN',   min: 0.02,  max: 4.0,  warp: 'exp', color: '#B36BFF' },
  { key: 'rel',      label: 'REL',   min: 0.005, max: 2.0,  warp: 'exp', color: '#FF5CA8' },
];

export const PROB_SPEC = { key: 'prob', label: 'PROB', min: 0, max: 100, step: 1, warp: 'lin', color: '#F5B82E' };
export const GRAIN_FREQ_SPEC = { key: 'grainFreq', label: 'G.FRQ', min: 1.0, max: 60.0, step: 0.1, warp: 'exp', color: '#4DE1FF' };

export const FX_SEND_SPECS = [
  { key: 'revAmt', label: 'FX1', min: 0, max: 1, warp: 'lin', color: '#6BE5C8' },
  { key: 'eqAmt',  label: 'FX2', min: 0, max: 1, warp: 'lin', color: '#6BA8FF' },
  { key: 'resAmt', label: 'FX3', min: 0, max: 1, warp: 'lin', color: '#C86BFF' },
  { key: 'delAmt', label: 'FX4', min: 0, max: 1, warp: 'lin', color: '#FF6BC8' },
];

export const MASTER_SPECS = [
  { key: 'mvol',  label: 'M.VOL', min: 0.0, max: 1.5, warp: 'lin', color: '#FF6B6B' },
  { key: 'bpm',   label: 'BPM',   min: 40,  max: 240, warp: 'lin', color: '#FFD166' },
  { key: 'gstr',  label: 'G.STR', min: 0,   max: 126, warp: 'lin', color: '#6EEB83' },
  { key: 'glen',  label: 'G.LEN', min: 4,   max: 128, warp: 'lin', color: '#00D4FF' },
  { key: 'swing', label: 'SWING', min: 50,  max: 75,  warp: 'lin', color: '#FF8C24' },
  { key: 'tlen',  label: 'T.LEN', min: 1,   max: 128, warp: 'lin', color: '#4DE1FF' },
  { key: 'tsNum', label: 'TS.N',  min: 1,   max: 16,  warp: 'lin', color: '#B36BFF' },
  { key: 'tsDen', label: 'TS.D',  min: 4,   max: 8,   step: 4, warp: 'lin', color: '#FF5CA8' },
];

export const FX_DEFS = {
  dtReverb: [
    { key: 'room',  label: 'ROOM', min: 0,   max: 1,     warp: 'lin', def: 0.78,  color: '#6BE5C8' },
    { key: 'damp',  label: 'DAMP', min: 0,   max: 1,     warp: 'lin', def: 0.45,  color: '#4DE1FF' },
    { key: 'lpf',   label: 'LPF',  min: 500, max: 16000, warp: 'exp', def: 12000, color: '#5C8AFF' },
    { key: 'level', label: 'LVL',  min: 0,   max: 1.5,   warp: 'lin', def: 1.0,   color: '#FF4D3D' },
  ],
  dtEQ: [
    { key: 'hpf',   label: 'HPF',  min: 20,  max: 4000,  warp: 'exp', def: 20,    color: '#6BA8FF' },
    { key: 'lpf',   label: 'LPF',  min: 400, max: 20000, warp: 'exp', def: 20000, color: '#4DE1FF' },
    { key: 'f1',    label: 'F1',   min: 20,  max: 20000, warp: 'exp', def: 100,   color: '#F5B82E' },
    { key: 'g1',    label: 'G1',   min: -18, max: 18,    warp: 'lin', def: 0,     color: '#FF8C24' },
    { key: 'q1',    label: 'Q1',   min: 0.3, max: 10,    warp: 'exp', def: 1.0,   color: '#FF5CA8' },
    { key: 'f2',    label: 'F2',   min: 20,  max: 20000, warp: 'exp', def: 400,   color: '#6EEB83' },
    { key: 'g2',    label: 'G2',   min: -18, max: 18,    warp: 'lin', def: 0,     color: '#6BE5C8' },
    { key: 'q2',    label: 'Q2',   min: 0.3, max: 10,    warp: 'exp', def: 1.0,   color: '#B36BFF' },
    { key: 'f3',    label: 'F3',   min: 20,  max: 20000, warp: 'exp', def: 1600,  color: '#F5B82E' },
    { key: 'g3',    label: 'G3',   min: -18, max: 18,    warp: 'lin', def: 0,     color: '#FF8C24' },
    { key: 'q3',    label: 'Q3',   min: 0.3, max: 10,    warp: 'exp', def: 1.0,   color: '#FF5CA8' },
    { key: 'f4',    label: 'F4',   min: 20,  max: 20000, warp: 'exp', def: 6400,  color: '#6EEB83' },
    { key: 'g4',    label: 'G4',   min: -18, max: 18,    warp: 'lin', def: 0,     color: '#6BE5C8' },
    { key: 'q4',    label: 'Q4',   min: 0.3, max: 10,    warp: 'exp', def: 1.0,   color: '#B36BFF' },
    { key: 'level', label: 'LVL',  min: 0,   max: 1.5,   warp: 'lin', def: 1.0,   color: '#FF4D3D' },
  ],
  dtResEQ: [
    { key: 'freq',  label: 'FREQ',  min: 80,   max: 8000, warp: 'exp', def: 800,  color: '#C86BFF' },
    { key: 'rq',    label: 'RES',   min: 0.02, max: 0.8,  warp: 'exp', def: 0.15, color: '#FF5CA8' },
    { key: 'drive', label: 'DRIVE', min: 0.5,  max: 4.0,  warp: 'lin', def: 1.2,  color: '#FF8C24' },
    { key: 'level', label: 'LVL',   min: 0,    max: 1.5,  warp: 'lin', def: 1.0,  color: '#FF4D3D' },
  ],
  dtDelay: [
    { key: 'time',     label: 'TIME',  min: 0.03, max: 1.2,  warp: 'exp', def: 0.375, color: '#FF6BC8' },
    { key: 'fb',       label: 'FB',    min: 0.0,  max: 0.95, warp: 'lin', def: 0.55,  color: '#FF8C24' },
    { key: 'randProb', label: 'RPROB', min: 0.0,  max: 1.0,  warp: 'lin', def: 0.35,  color: '#F5B82E' },
    { key: 'randRate', label: 'RRATE', min: 0.5,  max: 16.0, warp: 'exp', def: 4.0,   color: '#6EEB83' },
    { key: 'level',    label: 'LVL',   min: 0.0,  max: 1.5,  warp: 'lin', def: 1.0,   color: '#FF4D3D' },
  ],
  delayFx: [
    { key: 'delay',   label: 'DELAY', min: 0.05, max: 1.5,   warp: 'exp', def: 0.375, color: '#6BE5C8' },
    { key: 'fbGain',  label: 'FBGAI', min: 0,    max: 0.92,  warp: 'lin', def: 0.45,  color: '#4DE1FF' },
    { key: 'spread',  label: 'SPREA', min: 0,    max: 0.03,  warp: 'lin', def: 0.005, color: '#5C8AFF' },
    { key: 'hiCut',   label: 'HICUT', min: 800,  max: 12000, warp: 'exp', def: 3000,  color: '#B36BFF' },
    { key: 'verbMix', label: 'VERBM', min: 0,    max: 0.6,   warp: 'lin', def: 0.14,  color: '#FF5CA8' },
    { key: 'level',   label: 'LVL',   min: 0,    max: 1.5,   warp: 'lin', def: 1.0,   color: '#FF4D3D' },
  ],
  dubFx: [
    { key: 'verbAmt',  label: 'VERBA', min: 0,    max: 0.5,   warp: 'lin', def: 0.04,  color: '#6BE5C8' },
    { key: 'noiseAmt', label: 'NOISE', min: 0,    max: 0.1,   warp: 'lin', def: 0.01,  color: '#4DE1FF' },
    { key: 'flutter',  label: 'FLUTT', min: 0,    max: 1.0,   warp: 'lin', def: 0.1,   color: '#5C8AFF' },
    { key: 'lpf',      label: 'LPF',   min: 1500, max: 20000, warp: 'exp', def: 14000, color: '#B36BFF' },
    { key: 'drive',    label: 'DRIVE', min: 0.5,  max: 4.0,   warp: 'lin', def: 1.0,   color: '#FF5CA8' },
    { key: 'level',    label: 'LVL',   min: 0,    max: 1.5,   warp: 'lin', def: 1.0,   color: '#FF4D3D' },
  ],
  dubSnareFx: [
    { key: 'beat',      label: 'BEAT',  min: 0.1, max: 2.0,   warp: 'exp', def: 0.75, color: '#6BE5C8' },
    { key: 'delaySend', label: 'DELSN', min: 0,   max: 1.0,   warp: 'lin', def: 0.7,  color: '#4DE1FF' },
    { key: 'fbGain',    label: 'FBGAI', min: 0,   max: 0.94,  warp: 'lin', def: 0.78, color: '#5C8AFF' },
    { key: 'verbAmt',   label: 'VERBA', min: 0,   max: 0.4,   warp: 'lin', def: 0.05, color: '#B36BFF' },
    { key: 'lpf',       label: 'LPF',   min: 600, max: 12000, warp: 'exp', def: 3000, color: '#FF5CA8' },
    { key: 'level',     label: 'LVL',   min: 0,   max: 1.5,   warp: 'lin', def: 1.0,  color: '#FF4D3D' },
  ],
  ambientDrumFx: [
    { key: 'trigRate', label: 'TRIGR', min: 0.2, max: 20,  warp: 'exp', def: 4.0,  color: '#6BE5C8' },
    { key: 'prob',     label: 'PROB',  min: 0,   max: 1.0, warp: 'lin', def: 0.2,  color: '#4DE1FF' },
    { key: 'combFreq', label: 'COMBF', min: 30,  max: 400, warp: 'exp', def: 60,   color: '#5C8AFF' },
    { key: 'drive',    label: 'DRIVE', min: 0.5, max: 8.0, warp: 'lin', def: 4.0,  color: '#B36BFF' },
    { key: 'verbAmt',  label: 'VERBA', min: 0,   max: 0.4, warp: 'lin', def: 0.05, color: '#FF5CA8' },
    { key: 'level',    label: 'LVL',   min: 0,   max: 1.5, warp: 'lin', def: 1.0,  color: '#FF4D3D' },
  ],
  ambientPadFx: [
    { key: 'shimmer',  label: 'SHIMM', min: 0,    max: 0.5,   warp: 'lin', def: 0.16, color: '#6BE5C8' },
    { key: 'fbGain',   label: 'FBGAI', min: 0,    max: 0.92,  warp: 'lin', def: 0.82, color: '#4DE1FF' },
    { key: 'lpf',      label: 'LPF',   min: 500,  max: 12000, warp: 'exp', def: 3000, color: '#5C8AFF' },
    { key: 'duck',     label: 'DUCK',  min: 0,    max: 0.95,  warp: 'lin', def: 0.0,  color: '#B36BFF' },
    { key: 'duckRate', label: 'DUCKR', min: 0.25, max: 8.0,   warp: 'exp', def: 2.0,  color: '#FF5CA8' },
    { key: 'level',    label: 'LVL',   min: 0,    max: 1.5,   warp: 'lin', def: 1.0,  color: '#FF4D3D' },
  ],
  gantzReverb: [
    { key: 'wet',   label: 'WET',   min: 0,    max: 1.5,   warp: 'lin', def: 0.7,  color: '#6BE5C8' },
    { key: 'size',  label: 'SIZE',  min: 0.05, max: 1.5,   warp: 'lin', def: 0.2,  color: '#4DE1FF' },
    { key: 'decay', label: 'DECAY', min: 0.1,  max: 0.92,  warp: 'lin', def: 0.78, color: '#5C8AFF' },
    { key: 'lpf',   label: 'LPF',   min: 500,  max: 16000, warp: 'exp', def: 6000, color: '#B36BFF' },
    { key: 'hpf',   label: 'HPF',   min: 20,   max: 1000,  warp: 'exp', def: 100,  color: '#FF5CA8' },
    { key: 'level', label: 'LVL',   min: 0,    max: 1.5,   warp: 'lin', def: 1.0,  color: '#FF4D3D' },
  ],
  sun_fx: [
    { key: 'rate',    label: 'RATE',  min: 0.1, max: 4.0,  warp: 'exp', def: 0.6, color: '#6BE5C8' },
    { key: 'verbAmt', label: 'VERBA', min: 0,   max: 1.5,  warp: 'lin', def: 0.6, color: '#4DE1FF' },
    { key: 'delTime', label: 'DELTI', min: 0.1, max: 1.5,  warp: 'lin', def: 1.0, color: '#5C8AFF' },
    { key: 'lpf',     label: 'LPF',   min: 200, max: 8000, warp: 'exp', def: 800, color: '#B36BFF' },
    { key: 'hpf',     label: 'HPF',   min: 40,  max: 2000, warp: 'exp', def: 200, color: '#FF5CA8' },
    { key: 'level',   label: 'LVL',   min: 0,   max: 1.5,  warp: 'lin', def: 1.0, color: '#FF4D3D' },
  ],
  glowFx2: [
    { key: 'time',    label: 'TIME',  min: 0.1,  max: 2.0,  warp: 'lin', def: 1.0,  color: '#6BE5C8' },
    { key: 'fbGain',  label: 'FBGAI', min: 0,    max: 0.9,  warp: 'lin', def: 0.32, color: '#4DE1FF' },
    { key: 'shift',   label: 'SHIFT', min: 0.25, max: 2.0,  warp: 'lin', def: 0.5,  color: '#5C8AFF' },
    { key: 'lpf',     label: 'LPF',   min: 200,  max: 8000, warp: 'exp', def: 1200, color: '#B36BFF' },
    { key: 'hpf',     label: 'HPF',   min: 40,   max: 2000, warp: 'exp', def: 250,  color: '#FF5CA8' },
    { key: 'verbAmt', label: 'VERBA', min: 0,    max: 0.3,  warp: 'lin', def: 0.06, color: '#FF8C24' },
    { key: 'level',   label: 'LVL',   min: 0,    max: 1.5,  warp: 'lin', def: 1.0,  color: '#FF4D3D' },
  ],
};

export const SYNTH_DEFS = {
  kick: [
    { key: 'amp',   label: 'AMP',   min: 0, max: 1.5, warp: 'lin', def: 0.8,  color: '#FF4D3D' },
    { key: 'freq',  label: 'FREQ',  min: 28, max: 140, warp: 'exp', def: 52,  color: '#FF8C24' },
    { key: 'punch', label: 'PUNCH', min: 1, max: 6,   warp: 'lin', def: 3.2,  color: '#F5B82E' },
    { key: 'decay', label: 'DECAY', min: 0.05, max: 1.5, warp: 'exp', def: 0.35, color: '#6EEB83' },
    { key: 'click', label: 'CLICK', min: 0, max: 1,   warp: 'lin', def: 0.25, color: '#4DE1FF' },
    { key: 'drive', label: 'DRIVE', min: 0.5, max: 4, warp: 'lin', def: 1.2,  color: '#5C8AFF' },
  ],
  snare: [
    { key: 'amp',    label: 'AMP',    min: 0, max: 1.5,  warp: 'lin', def: 0.6,  color: '#FF4D3D' },
    { key: 'freq',   label: 'FREQ',   min: 90, max: 380, warp: 'exp', def: 185,  color: '#FF8C24' },
    { key: 'tone',   label: 'TONE',   min: 0, max: 1,    warp: 'lin', def: 0.5,  color: '#F5B82E' },
    { key: 'snappy', label: 'SNAPP',  min: 0, max: 1.2,  warp: 'lin', def: 0.7,  color: '#6EEB83' },
    { key: 'decay',  label: 'DECAY',  min: 0.04, max: 1, warp: 'exp', def: 0.22, color: '#4DE1FF' },
    { key: 'hpf',    label: 'HPF',    min: 300, max: 4000, warp: 'exp', def: 1100, color: '#5C8AFF' },
  ],
  hat: [
    { key: 'amp',   label: 'AMP',   min: 0, max: 1.5,   warp: 'lin', def: 0.45, color: '#FF4D3D' },
    { key: 'freq',  label: 'FREQ',  min: 1500, max: 14000, warp: 'exp', def: 6500, color: '#FF8C24' },
    { key: 'decay', label: 'DECAY', min: 0.015, max: 0.8, warp: 'exp', def: 0.08, color: '#F5B82E' },
    { key: 'tone',  label: 'TONE',  min: 0, max: 1,     warp: 'lin', def: 0.6,  color: '#6EEB83' },
    { key: 'res',   label: 'RES',   min: 0.1, max: 0.9, warp: 'lin', def: 0.35, color: '#4DE1FF' },
    { key: 'metal', label: 'METAL', min: 0, max: 1,     warp: 'lin', def: 0.5,  color: '#5C8AFF' },
  ],
  rim: [
    { key: 'amp',   label: 'AMP',   min: 0, max: 1.5,  warp: 'lin', def: 0.6,  color: '#FF4D3D' },
    { key: 'freq',  label: 'FREQ',  min: 180, max: 1200, warp: 'exp', def: 420, color: '#FF8C24' },
    { key: 'ring',  label: 'RING',  min: 1.1, max: 3.5, warp: 'lin', def: 1.8, color: '#F5B82E' },
    { key: 'decay', label: 'DECAY', min: 0.015, max: 0.4, warp: 'exp', def: 0.06, color: '#6EEB83' },
    { key: 'click', label: 'CLICK', min: 0, max: 1,    warp: 'lin', def: 0.6,  color: '#4DE1FF' },
    { key: 'bpf',   label: 'BPF',   min: 400, max: 5000, warp: 'exp', def: 1600, color: '#5C8AFF' },
  ],
  pad: [
    { key: 'amp',    label: 'AMP',    min: 0, max: 1.5,   warp: 'lin', def: 0.45, color: '#FF4D3D' },
    { key: 'freq',   label: 'FREQ',   min: 55, max: 880,  warp: 'exp', def: 220,  color: '#FF8C24' },
    { key: 'detune', label: 'DETUN',  min: 0, max: 0.05, warp: 'lin', def: 0.012, color: '#F5B82E' },
    { key: 'cutoff', label: 'CUTOF',  min: 200, max: 8000, warp: 'exp', def: 1400, color: '#6EEB83' },
    { key: 'atk',    label: 'ATK',    min: 0.01, max: 1.5, warp: 'exp', def: 0.25, color: '#4DE1FF' },
    { key: 'rel',    label: 'REL',    min: 0.1, max: 3.0,  warp: 'exp', def: 0.9,  color: '#5C8AFF' },
  ],
  snareTock: [
    { key: 'amp',      label: 'AMP',   min: 0, max: 1.5,    warp: 'lin', def: 0.7,   color: '#FF4D3D' },
    { key: 'freq',     label: 'FREQ',  min: 100, max: 600,  warp: 'exp', def: 230,   color: '#FF8C24' },
    { key: 'duration', label: 'DUR',   min: 0.05, max: 1.5, warp: 'exp', def: 0.35,  color: '#F5B82E' },
    { key: 'ringFreq', label: 'RINGF', min: 800, max: 10000, warp: 'exp', def: 5032, color: '#6EEB83' },
    { key: 'verbAmt',  label: 'VERBA', min: 0, max: 0.3,    warp: 'lin', def: 0.056, color: '#4DE1FF' },
    { key: 'drive',    label: 'DRIVE', min: 0.5, max: 6.0,  warp: 'lin', def: 2.5,   color: '#5C8AFF' },
  ],
  block: [
    { key: 'amp',   label: 'AMP',   min: 0, max: 1.5,  warp: 'lin', def: 0.7,  color: '#FF4D3D' },
    { key: 'freq',  label: 'FREQ',  min: 300, max: 3000, warp: 'exp', def: 1240, color: '#FF8C24' },
    { key: 'decay', label: 'DECAY', min: 0.02, max: 0.8, warp: 'exp', def: 0.2, color: '#F5B82E' },
    { key: 'pan',   label: 'PAN',   min: -1, max: 1,   warp: 'lin', def: 0.0,  color: '#6EEB83' },
  ],
  clave: [
    { key: 'amp',   label: 'AMP',   min: 0, max: 1.5,   warp: 'lin', def: 0.7,  color: '#FF4D3D' },
    { key: 'freq',  label: 'FREQ',  min: 300, max: 2400, warp: 'exp', def: 840, color: '#FF8C24' },
    { key: 'decay', label: 'DECAY', min: 0.03, max: 0.8, warp: 'exp', def: 0.2, color: '#F5B82E' },
    { key: 'bpf',   label: 'BPF',   min: 800, max: 8000, warp: 'exp', def: 3000, color: '#6EEB83' },
    { key: 'click', label: 'CLICK', min: 0, max: 2.0,   warp: 'lin', def: 1.0,  color: '#4DE1FF' },
  ],
  shaker: [
    { key: 'amp',   label: 'AMP',   min: 0, max: 1.5,     warp: 'lin', def: 0.7,  color: '#FF4D3D' },
    { key: 'freq',  label: 'FREQ',  min: 1500, max: 10000, warp: 'exp', def: 4342, color: '#FF8C24' },
    { key: 'atk',   label: 'ATK',   min: 0.001, max: 0.08, warp: 'exp', def: 0.01, color: '#F5B82E' },
    { key: 'decay', label: 'DECAY', min: 0.015, max: 0.4,  warp: 'exp', def: 0.06, color: '#6EEB83' },
    { key: 'pan',   label: 'PAN',   min: -1, max: 1,      warp: 'lin', def: 0.0,  color: '#4DE1FF' },
  ],
  conga: [
    { key: 'amp',   label: 'AMP',   min: 0, max: 1.5,   warp: 'lin', def: 0.7,  color: '#FF4D3D' },
    { key: 'freq',  label: 'FREQ',  min: 80, max: 600,  warp: 'exp', def: 230,  color: '#FF8C24' },
    { key: 'decay', label: 'DECAY', min: 0.04, max: 0.6, warp: 'exp', def: 0.15, color: '#F5B82E' },
    { key: 'bpf',   label: 'BPF',   min: 400, max: 4000, warp: 'exp', def: 1342, color: '#6EEB83' },
    { key: 'pan',   label: 'PAN',   min: -1, max: 1,    warp: 'lin', def: 0.0,  color: '#4DE1FF' },
  ],
  conga2: [
    { key: 'amp',   label: 'AMP',   min: 0, max: 1.5,   warp: 'lin', def: 0.7,  color: '#FF4D3D' },
    { key: 'freq',  label: 'FREQ',  min: 50, max: 350,  warp: 'exp', def: 100,  color: '#FF8C24' },
    { key: 'decay', label: 'DECAY', min: 0.03, max: 0.5, warp: 'exp', def: 0.1,  color: '#F5B82E' },
    { key: 'bpf',   label: 'BPF',   min: 400, max: 4000, warp: 'exp', def: 1342, color: '#6EEB83' },
    { key: 'pan',   label: 'PAN',   min: -1, max: 1,    warp: 'lin', def: 0.0,  color: '#4DE1FF' },
  ],
  clap: [
    { key: 'amp',     label: 'AMP',   min: 0, max: 1.5,    warp: 'lin', def: 0.7,   color: '#FF4D3D' },
    { key: 'hpf',     label: 'HPF',   min: 400, max: 4000, warp: 'exp', def: 1700,  color: '#FF8C24' },
    { key: 'lpf',     label: 'LPF',   min: 1500, max: 14000, warp: 'exp', def: 5000, color: '#F5B82E' },
    { key: 'verbAmt', label: 'VERBA', min: 0, max: 0.3,    warp: 'lin', def: 0.056, color: '#6EEB83' },
    { key: 'decay',   label: 'DECAY', min: 0.05, max: 0.8, warp: 'exp', def: 0.2,   color: '#4DE1FF' },
  ],
  snareCrisp: [
    { key: 'amp',      label: 'AMP',   min: 0, max: 1.5,   warp: 'lin', def: 0.7,   color: '#FF4D3D' },
    { key: 'freq',     label: 'FREQ',  min: 100, max: 500, warp: 'exp', def: 220,   color: '#FF8C24' },
    { key: 'duration', label: 'DUR',   min: 0.05, max: 1.2, warp: 'exp', def: 0.4,  color: '#F5B82E' },
    { key: 'snap',     label: 'SNAP',  min: 0, max: 2.0,   warp: 'lin', def: 1.0,   color: '#6EEB83' },
    { key: 'verbAmt',  label: 'VERBA', min: 0, max: 0.3,   warp: 'lin', def: 0.056, color: '#4DE1FF' },
  ],
  clap3: [
    { key: 'amp',      label: 'AMP',   min: 0, max: 1.5,    warp: 'lin', def: 0.7,  color: '#FF4D3D' },
    { key: 'bpf',      label: 'BPF',   min: 600, max: 4000, warp: 'exp', def: 1700, color: '#FF8C24' },
    { key: 'spread',   label: 'SPREA', min: 0, max: 1.0,    warp: 'lin', def: 0.3,  color: '#F5B82E' },
    { key: 'cutoff',   label: 'CUTOF', min: 2000, max: 16000, warp: 'exp', def: 8000, color: '#6EEB83' },
    { key: 'duration', label: 'DUR',   min: 0.05, max: 1.0, warp: 'exp', def: 0.25, color: '#4DE1FF' },
  ],
  hatShort: [
    { key: 'amp',   label: 'AMP',   min: 0, max: 1.5,     warp: 'lin', def: 0.7,  color: '#FF4D3D' },
    { key: 'hpf',   label: 'HPF',   min: 2000, max: 14000, warp: 'exp', def: 6000, color: '#FF8C24' },
    { key: 'decay', label: 'DECAY', min: 0.03, max: 0.6,  warp: 'exp', def: 0.15, color: '#F5B82E' },
    { key: 'pan',   label: 'PAN',   min: -1, max: 1,      warp: 'lin', def: 0.0,  color: '#6EEB83' },
  ],
  hiphopKick: [
    { key: 'amp',      label: 'AMP',   min: 0, max: 1.5,   warp: 'lin', def: 0.7,   color: '#FF4D3D' },
    { key: 'freq',     label: 'FREQ',  min: 30, max: 140,  warp: 'exp', def: 60,    color: '#FF8C24' },
    { key: 'duration', label: 'DUR',   min: 0.1, max: 2.0, warp: 'exp', def: 0.6,   color: '#F5B82E' },
    { key: 'velocity', label: 'VEL',   min: 0.1, max: 1.5, warp: 'lin', def: 1.0,   color: '#6EEB83' },
    { key: 'bend',     label: 'BEND',  min: -12, max: 12,  warp: 'lin', def: 0.0,   color: '#4DE1FF' },
    { key: 'grit',     label: 'GRIT',  min: 0, max: 0.8,   warp: 'lin', def: 0.316, color: '#5C8AFF' },
  ],
  hiphopClap: [
    { key: 'amp',     label: 'AMP',   min: 0, max: 1.5,    warp: 'lin', def: 0.7,   color: '#FF4D3D' },
    { key: 'bpf',     label: 'BPF',   min: 500, max: 3500, warp: 'exp', def: 1223,  color: '#FF8C24' },
    { key: 'verbAmt', label: 'VERBA', min: 0, max: 0.25,   warp: 'lin', def: 0.045, color: '#F5B82E' },
    { key: 'decay',   label: 'DECAY', min: 0.05, max: 1.2, warp: 'exp', def: 0.35,  color: '#6EEB83' },
  ],
  hiphopHat: [
    { key: 'amp',   label: 'AMP',   min: 0, max: 1.5,     warp: 'lin', def: 0.7,  color: '#FF4D3D' },
    { key: 'hpf',   label: 'HPF',   min: 2000, max: 14000, warp: 'exp', def: 6000, color: '#FF8C24' },
    { key: 'decay', label: 'DECAY', min: 0.02, max: 0.4,  warp: 'exp', def: 0.09, color: '#F5B82E' },
    { key: 'pan',   label: 'PAN',   min: -1, max: 1,      warp: 'lin', def: 0.0,  color: '#6EEB83' },
  ],
  dubHat: [
    { key: 'amp',     label: 'AMP',   min: 0, max: 1.5,     warp: 'lin', def: 0.7,   color: '#FF4D3D' },
    { key: 'hpf',     label: 'HPF',   min: 1500, max: 12000, warp: 'exp', def: 4000, color: '#FF8C24' },
    { key: 'decay',   label: 'DECAY', min: 0.02, max: 0.5,  warp: 'exp', def: 0.1,   color: '#F5B82E' },
    { key: 'verbAmt', label: 'VERBA', min: 0, max: 0.3,     warp: 'lin', def: 0.056, color: '#6EEB83' },
  ],
  dubHatOpen: [
    { key: 'amp',      label: 'AMP',   min: 0, max: 1.5,     warp: 'lin', def: 0.7,   color: '#FF4D3D' },
    { key: 'hpf',      label: 'HPF',   min: 1500, max: 12000, warp: 'exp', def: 4000, color: '#FF8C24' },
    { key: 'duration', label: 'DUR',   min: 0.1, max: 2.5,   warp: 'exp', def: 0.8,   color: '#F5B82E' },
    { key: 'verbAmt',  label: 'VERBA', min: 0, max: 0.3,     warp: 'lin', def: 0.056, color: '#6EEB83' },
  ],
  ghostSnare: [
    { key: 'amp',      label: 'AMP',  min: 0, max: 1.5,   warp: 'lin', def: 0.7,  color: '#FF4D3D' },
    { key: 'freq',     label: 'FREQ', min: 100, max: 600, warp: 'exp', def: 240,  color: '#FF8C24' },
    { key: 'duration', label: 'DUR',  min: 0.05, max: 1.2, warp: 'exp', def: 0.35, color: '#F5B82E' },
    { key: 'snap',     label: 'SNAP', min: 0, max: 2.0,   warp: 'lin', def: 1.0,  color: '#6EEB83' },
  ],
  rim2: [
    { key: 'amp',      label: 'AMP',  min: 0, max: 1.5,    warp: 'lin', def: 0.7,  color: '#FF4D3D' },
    { key: 'freq',     label: 'FREQ', min: 800, max: 6000, warp: 'exp', def: 3220, color: '#FF8C24' },
    { key: 'bpf',      label: 'BPF',  min: 1000, max: 8000, warp: 'exp', def: 3310, color: '#F5B82E' },
    { key: 'duration', label: 'DUR',  min: 0.03, max: 0.8, warp: 'exp', def: 0.2,  color: '#6EEB83' },
    { key: 'pan',      label: 'PAN',  min: -1, max: 1,    warp: 'lin', def: 0.0,  color: '#4DE1FF' },
  ],
  rim3: [
    { key: 'amp',      label: 'AMP',  min: 0, max: 1.5,    warp: 'lin', def: 0.7,  color: '#FF4D3D' },
    { key: 'freq',     label: 'FREQ', min: 400, max: 4000, warp: 'exp', def: 1520, color: '#FF8C24' },
    { key: 'bpf',      label: 'BPF',  min: 800, max: 6000, warp: 'exp', def: 2310, color: '#F5B82E' },
    { key: 'duration', label: 'DUR',  min: 0.03, max: 0.8, warp: 'exp', def: 0.2,  color: '#6EEB83' },
    { key: 'pan',      label: 'PAN',  min: -1, max: 1,    warp: 'lin', def: 0.0,  color: '#4DE1FF' },
  ],
  ambientSnare: [
    { key: 'amp',      label: 'AMP',   min: 0, max: 1.5,   warp: 'lin', def: 0.7,  color: '#FF4D3D' },
    { key: 'freq',     label: 'FREQ',  min: 100, max: 600, warp: 'exp', def: 240,  color: '#FF8C24' },
    { key: 'shift',    label: 'SHIFT', min: 0.5, max: 3.0, warp: 'lin', def: 1.6,  color: '#F5B82E' },
    { key: 'duration', label: 'DUR',   min: 0.05, max: 1.2, warp: 'exp', def: 0.4, color: '#6EEB83' },
  ],
  additive: [
    { key: 'amp',      label: 'AMP',  min: 0, max: 1.5,   warp: 'lin', def: 0.8,  color: '#FF4D3D' },
    { key: 'freq',     label: 'FREQ', min: 50, max: 800,  warp: 'exp', def: 200,  color: '#FF8C24' },
    { key: 'duration', label: 'DUR',  min: 0.05, max: 3.0, warp: 'exp', def: 0.6, color: '#F5B82E' },
  ],
  mallet: [
    { key: 'amp',      label: 'AMP',  min: 0, max: 1.5,    warp: 'lin', def: 0.8, color: '#FF4D3D' },
    { key: 'freq',     label: 'FREQ', min: 80, max: 2000,  warp: 'exp', def: 440, color: '#FF8C24' },
    { key: 'velocity', label: 'VEL',  min: 0.1, max: 1.5,  warp: 'lin', def: 1.0, color: '#F5B82E' },
    { key: 'pan',      label: 'PAN',  min: -1, max: 1,     warp: 'lin', def: 0.0, color: '#6EEB83' },
    { key: 'duration', label: 'DUR',  min: 0.05, max: 2.0, warp: 'exp', def: 0.9, color: '#4DE1FF' },
  ],
  organ1: [
    { key: 'amp',      label: 'AMP',  min: 0, max: 1.5,    warp: 'lin', def: 0.8, color: '#FF4D3D' },
    { key: 'freq',     label: 'FREQ', min: 55, max: 1760,  warp: 'exp', def: 440, color: '#FF8C24' },
    { key: 'pan',      label: 'PAN',  min: -1, max: 1,     warp: 'lin', def: 0.0, color: '#F5B82E' },
    { key: 'duration', label: 'DUR',  min: 0.05, max: 3.0, warp: 'exp', def: 0.5, color: '#6EEB83' },
  ],
  organ2: [
    { key: 'amp',      label: 'AMP',  min: 0, max: 1.5,    warp: 'lin', def: 0.8, color: '#FF4D3D' },
    { key: 'freq',     label: 'FREQ', min: 55, max: 1760,  warp: 'exp', def: 440, color: '#FF8C24' },
    { key: 'pan',      label: 'PAN',  min: -1, max: 1,     warp: 'lin', def: 0.0, color: '#F5B82E' },
    { key: 'duration', label: 'DUR',  min: 0.05, max: 3.0, warp: 'exp', def: 1.0, color: '#6EEB83' },
  ],
};

export function defaultsForFx(defName) {
  const out = {};
  (FX_DEFS[defName] || []).forEach((s) => { out[s.key] = s.def; });
  return out;
}

export function createTrack(idx) {
  return {
    id: idx,
    mode: 'empty',
    name: 'EMPTY',
    bufnum: idx,
    numChannels: 1,
    duration: 0,
    waveform: null,
    synthDef: null,
    synthArgs: {},
    amp: 0.8,
    rate: 1.0,
    rateRand: 0.0,
    sampleEngine: 'main',
    grainFreq: 14.0,
    stretch: 1.0,
    prob: 100,
    revAmt: 0.0,
    eqAmt: 0.0,
    resAmt: 0.0,
    delAmt: 0.0,
    startPos: 0.0,
    atk: 0.005,
    len: 1.0,
    rel: 0.05,
    envLvls: [0.0, 1.0, 1.0, 0.0],
    playStartTime: null,
    playStartPos: 0.0,
    playRate: 1.0,
    stepLen: null,
  };
}

export function createInitialState() {
  return {
    bpm: 120,
    masterVol: 0.8,
    numPages: 1,
    tsNum: 4,
    tsDen: 4,
    masterTick: 0,
    editPage: 0,
    selectedTrack: 0,
    activeKnob: null,
    activeFxEdit: null,
    isMasterEdit: false,
    globalTrackLen: 16,
    globalStartStep: 0,
    swing: 50,
    fxKnobPage: 0,
    fxSlotDefs: {
      rev: 'dtReverb',
      eq:  'dtEQ',
      res: 'dtResEQ',
      del: 'dtDelay',
    },
    isRecording: false,
    isLiveRecording: false,
    liveCountdown: null,
    isMuteMode: false,
    isSoloMode: false,
    kbKeyboardMode: false,
    isPlaying: false,
    exportSeqs: 2,
    exportTail: 3.0,
    isExporting: false,
    currentStep: 0,
    lastPlayedStep: 0,
    lastStepTime: 0,
    pLockStep: null,
    nudgeIdx: 2,
    presetMode: null,
    activePreset: null,
    blinkOn: false,
    presets: [null, null, null, null],
    tracks: Array.from({ length: NUM_TRACKS }, (_, i) => createTrack(i)),
    pattern: Array.from({ length: NUM_TRACKS }, () => Array(STEPS_PER_PAGE).fill(false)),
    pLocks: Array.from({ length: NUM_TRACKS }, () => Array(STEPS_PER_PAGE).fill(null)),
    microTiming: Array.from({ length: NUM_TRACKS }, () => Array(STEPS_PER_PAGE).fill(0)),
    mutedTracks: Array(NUM_TRACKS).fill(false),
    soloedTracks: Array(NUM_TRACKS).fill(false),
    fxParams: {
      rev: defaultsForFx('dtReverb'),
      eq:  defaultsForFx('dtEQ'),
      res: defaultsForFx('dtResEQ'),
      del: defaultsForFx('dtDelay'),
    },
    auxVals: [0.5, 0.5, 0.5, 0.5],
  };
}

export function mapSpec(spec, norm) {
  const n = Math.max(0, Math.min(1, norm));
  if (spec.warp === 'exp') {
    return spec.min * Math.pow(spec.max / spec.min, n);
  }
  return spec.min + n * (spec.max - spec.min);
}

export function unmapSpec(spec, val) {
  if (spec.warp === 'exp') {
    return Math.max(0, Math.min(1, Math.log(Math.max(spec.min, val) / spec.min) / Math.log(spec.max / spec.min)));
  }
  return Math.max(0, Math.min(1, (val - spec.min) / (spec.max - spec.min)));
}

export function getTrackParam(state, idx, key, step = null) {
  const trk = state.tracks[idx];
  const s = step ?? (idx === state.selectedTrack ? state.pLockStep : null);
  if (s !== null && state.pLocks[idx][s] && state.pLocks[idx][s][key] !== undefined) {
    return state.pLocks[idx][s][key];
  }
  if (trk.mode === 'synth' && trk.synthArgs[key] !== undefined) {
    return trk.synthArgs[key];
  }
  return trk[key];
}
