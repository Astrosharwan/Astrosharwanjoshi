import fs from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

const ROOT_STATIC_ENTRIES = [
  'index.html',
  'styles.css',
  'app.js',
  '_headers',
  'CNAME',
  '.nojekyll',
  'favicon.ico',
  'favicon-32x32.png',
  'favicon-48x48.png',
  'favicon-192x192.png',
  'apple-touch-icon.png',
  'assets',
];

function copyRootStatic(): Plugin {
  return {
    name: 'copy-root-static',
    apply: 'build',
    closeBundle() {
      const rootDir = import.meta.dirname;
      const outDir = path.resolve(rootDir, 'dist');
      fs.rmSync(outDir, { recursive: true, force: true });
      fs.mkdirSync(outDir, { recursive: true });
      for (const entry of ROOT_STATIC_ENTRIES) {
        const src = path.resolve(rootDir, entry);
        if (!fs.existsSync(src)) continue;
        fs.cpSync(src, path.join(outDir, entry), { recursive: true, force: true });
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [copyRootStatic()],
  build: {
    minify: true,
    cssMinify: true,
    sourcemap: false,
    assetsInlineLimit: 0,
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
  server: {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify—file watching is disabled to prevent flickering during agent edits.
    hmr: process.env.DISABLE_HMR !== 'true',
    // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
});
