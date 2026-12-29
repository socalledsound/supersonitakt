import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

const AUDIO_EXTS = new Set(['.wav', '.aif', '.aiff', '.flac', '.mp3', '.ogg', '.m4a']);

function listAudio(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => AUDIO_EXTS.has(path.extname(f).toLowerCase()))
    .sort();
}

function copyDirSync(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function supersonitaktAssetsPlugin() {
  let rootDir = process.cwd();
  const syncAssets = () => {
    const sndsDir = path.resolve(rootDir, 'public/snds');
    const manifest = {
      snds: listAudio(sndsDir),
      base_temp: listAudio(path.join(sndsDir, 'base_temp')).slice(0, 8),
    };
    fs.writeFileSync(path.resolve(rootDir, 'public/snds-manifest.json'), JSON.stringify(manifest, null, 2));

    const distSrc = path.resolve(rootDir, 'node_modules/supersonic-scsynth/dist');
    const coreSrc = path.resolve(rootDir, 'node_modules/supersonic-scsynth-core');
    const pubSonic = path.resolve(rootDir, 'public/supersonic');
    copyDirSync(distSrc, path.join(pubSonic, 'dist'));
    copyDirSync(coreSrc, path.join(pubSonic, 'core'));
  };

  return {
    name: 'supersonitakt-assets',
    configResolved(config) {
      rootDir = config.root;
    },
    buildStart() {
      syncAssets();
    },
    configureServer(server) {
      syncAssets();
      server.middlewares.use('/api/snds', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(listAudio(path.resolve(rootDir, 'public/snds'))));
      });
      server.middlewares.use('/api/base_temp', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(listAudio(path.resolve(rootDir, 'public/snds/base_temp')).slice(0, 8)));
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [supersonitaktAssetsPlugin()],
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  preview: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  optimizeDeps: {
    exclude: ['supersonic-scsynth', 'supersonic-scsynth-core'],
  },
});
