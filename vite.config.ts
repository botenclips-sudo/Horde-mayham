import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Writes sw.js with the names of this build's files, so the phone can keep them all. */
const offline = (): Plugin => ({
  name: 'offline',
  enforce: 'post',
  generateBundle(_, bundle) {
    const files = Object.keys(bundle).filter((f) => f.startsWith('assets/'));
    const source = readFileSync('pwa/sw.js', 'utf8').replace('__FILES__', JSON.stringify(files));
    this.emitFile({ type: 'asset', fileName: 'sw.js', source });
  },
});

// `--mode single` inlines everything into one HTML file (handy for sharing a playable build).
export default defineConfig(({ mode, command }) => ({
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [offline()],
  define: {
    __PWA__: JSON.stringify(mode !== 'single'),
    __BUILT__: JSON.stringify(command === 'build' ? new Date().toISOString().slice(0, 16) : ''),
  },
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist' },
}));
