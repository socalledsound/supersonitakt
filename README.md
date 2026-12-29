# SuperSonitakt

Web app port of `digitakt_clone_6.scd` using **SuperSonic** (`supersonic-scsynth` WASM + AudioWorklet), **Vite.js**, and **Vanilla JavaScript**.

## Setup

1. Install dependencies:
   ```bash
   cd supersonitakt
   npm install
   ```

2. Compile the SuperCollider SynthDefs into `public/synthdefs/*.scsyndef`:
   - Open `compile_synthdefs.scd` in SuperCollider IDE and evaluate it (`Cmd+Return`).
   - This writes `dtSampleMono`, `dtSampleStereo`, `dtMaster`, `dtReverb`, `dtEQ`, `dtResEQ`, `dtDelay`, `kick`, `snare`, `hat`, `rim`, and `pad` to `public/synthdefs/`.

3. Copy (or symlink) your `../snds` folder into `public/snds/` if you want built-in samples served automatically, or drag & drop local audio files directly onto any of the 32 pads.

4. Start the Vite dev server (COOP/COEP headers are configured in `vite.config.js` for `SharedArrayBuffer`):
   ```bash
   npm run dev
   ```

5. Click **BOOT AUDIO** in the top bar to initialize SuperSonic's `AudioWorklet` (required by browser autoplay policies).
