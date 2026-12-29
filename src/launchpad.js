import { STEPS_PER_PAGE } from './state.js';

export function lpTrackToNote(idx) {
  const row = 4 - Math.floor(idx / 8);
  const col = (idx % 8) + 1;
  return row * 10 + col;
}

export function lpStepToNote(idx) {
  const row = 8 - Math.floor(idx / 8);
  const col = (idx % 8) + 1;
  return row * 10 + col;
}

export class LaunchpadPro {
  constructor() {
    this.input = null;
    this.output = null;
    this.ledCache = new Int16Array(128).fill(-1);
    this.ccCache = new Int16Array(128).fill(-1);
    this.connected = false;
  }

  async init(handlers) {
    if (!navigator.requestMIDIAccess) {
      return 'Web MIDI not supported (use Chrome/Edge)';
    }
    let access;
    try {
      access = await navigator.requestMIDIAccess({ sysex: true });
    } catch (_) {
      access = await navigator.requestMIDIAccess({ sysex: false });
    }

    const pickPort = (portsMap) => {
      const all = Array.from(portsMap.values());
      const lpp = all.filter((p) => `${p.manufacturer || ''} ${p.name || ''}`.toLowerCase().includes('launchpad'));
      if (!lpp.length) return null;
      return (
        lpp.find((p) => (p.name || '').toLowerCase().includes('standalone')) ||
        lpp.find((p) => {
          const n = (p.name || '').toLowerCase();
          return n.includes('midi') && !n.includes('din');
        }) ||
        lpp[0]
      );
    };

    this.input = pickPort(access.inputs);
    this.output = pickPort(access.outputs);

    if (this.output) {
      try {
        this.output.send([0xF0, 0x00, 0x20, 0x29, 0x02, 0x10, 0x2C, 0x03, 0xF7]);
        this.output.send([0xF0, 0x00, 0x20, 0x29, 0x02, 0x0E, 0x0E, 0x01, 0xF7]);
      } catch (_) {}
      this.ledCache.fill(-1);
      this.ccCache.fill(-1);
    }

    if (this.input) {
      this.input.onmidimessage = (ev) => {
        const [status, d1, d2] = ev.data;
        const type = status & 0xF0;
        if (type === 0x90 && d2 > 0) {
          const row = Math.floor(d1 / 10);
          const col = d1 % 10;
          if (row >= 1 && row <= 8 && col >= 1 && col <= 8) {
            if (row <= 4) {
              handlers.onTrackPad((4 - row) * 8 + (col - 1));
            } else {
              handlers.onStepPad((8 - row) * 8 + (col - 1));
            }
          }
        } else if (type === 0xB0 && d2 > 0) {
          handlers.onCC(d1);
        }
      };
      this.connected = true;
      return `LP: ${this.input.name}`;
    }
    return 'LP: NOT FOUND';
  }

  updateLEDs(state) {
    if (!this.output) return;
    const pageOffset = state.editPage * STEPS_PER_PAGE;
    const total = state.numPages * STEPS_PER_PAGE;
    const lastPlayed = (state.currentStep - 1 + total) % total;
    const showSeq = state.isRecording || state.isLiveRecording;

    for (let i = 0; i < 32; i++) {
      const note = lpTrackToNote(i);
      const trk = state.tracks[i];
      let col = 0;
      if (state.mutedTracks[i]) col = 53;
      else if (i === state.selectedTrack) col = 37;
      else if (trk.mode === 'synth') col = 45;
      else if (trk.mode === 'sample') col = 9;
      if (this.ledCache[note] !== col) {
        this.output.send([0x90, note, col]);
        this.ledCache[note] = col;
      }
    }

    for (let i = 0; i < 32; i++) {
      const note = lpStepToNote(i);
      const g = pageOffset + i;
      let col = 0;
      if (showSeq) {
        if (state.isPlaying && g === lastPlayed) col = 3;
        else if (state.isRecording && state.pLockStep === g) col = 13;
        else if (state.pattern[state.selectedTrack][g]) col = 5;
      }
      if (this.ledCache[note] !== col) {
        this.output.send([0x90, note, col]);
        this.ledCache[note] = col;
      }
    }

    const ccs = [
      [10, state.isLiveRecording ? 5 : 7],
      [19, state.isPlaying ? 21 : 23],
      [1, state.isRecording ? 5 : 7],
      [8, state.isPlaying ? 3 : 1],
      [3, state.isMuteMode ? 53 : 55],
      [50, 7],
    ];
    for (const [cc, col] of ccs) {
      if (this.ccCache[cc] !== col) {
        this.output.send([0xB0, cc, col]);
        this.ccCache[cc] = col;
      }
    }
  }
}
