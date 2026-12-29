import { readFileSync } from 'node:fs';
import type { Rule, Plugin as StylePlugin } from 'postcss';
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

/**
 * Browsers from before 2023 don't know color-mix() and paint nothing at all. Behind every rule with it comes one for them:
 * borders and letters in the first color, surfaces in the second.
 */
const plainColors: StylePlugin = {
  postcssPlugin: 'plain-colors',
  Once(sheet, { AtRule }) {
    const mixed = new Set<Rule>();
    sheet.walkDecls((d) => void (d.value.includes('color-mix(') && mixed.add(d.parent as Rule)));
    for (const rule of mixed) {
      const plain = rule.clone();
      plain.walkComments((c) => void c.remove());
      plain.walkDecls((d) => {
        if (!d.value.includes('color-mix(')) return void d.remove();
        const first = /^(border|color)/.test(d.prop);
        d.value = d.value.replace(/color-mix\(in srgb, ((?:[^(),]|\([^()]*\))+?) \d+%, ((?:[^(),]|\([^()]*\))+)\)/g, (_, a, b) => (first ? a : b));
      });
      rule.after(new AtRule({ name: 'supports', params: 'not (color: color-mix(in srgb, red, red))', nodes: [plain] }));
    }
  },
};

// `--mode single` inlines everything into one HTML file (handy for sharing a playable build).
export default defineConfig(({ mode, command }) => ({
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [offline()],
  define: {
    __PWA__: JSON.stringify(mode !== 'single'),
    __BUILT__: JSON.stringify(command === 'build' ? new Date().toISOString().slice(0, 16) : ''),
  },
  css: { postcss: { plugins: mode === 'single' ? [] : [plainColors] } },
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist' },
}));
