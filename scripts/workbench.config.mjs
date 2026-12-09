import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  root: fileURLToPath(new URL('../editor/workbench/', import.meta.url)),
  base: './',
  build: {
    outDir: fileURLToPath(new URL('../static/editor/workbench/', import.meta.url)),
    emptyOutDir: true,
    target: 'es2022'
  },
  worker: { format: 'es' },
  plugins: [
    {
      // The workbench injects its own scoped styles from CSS string imports.
      name: 'inline-workbench-css',
      enforce: 'pre',
      async resolveId(source, importer, options) {
        if (!source.endsWith('.css')) return null;
        const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
        if (resolved?.id.includes('/node_modules/@codingame/')) {
          return { ...resolved, id: resolved.id + '?inline' };
        }
        return null;
      }
    }
  ]
});
