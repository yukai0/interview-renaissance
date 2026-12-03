import { build } from 'esbuild';
import { copyFile } from 'node:fs/promises';

const monaco = 'node_modules/monaco-editor';
const output = 'static/editor';
await build({
  entryPoints: {
    workspace: 'editor/workspace.mjs',
    'editor.worker': `${monaco}/esm/vs/editor/editor.worker.js`,
    'json.worker': `${monaco}/esm/vs/languages/features/json/json.worker.js`,
    'typescript.worker': `${monaco}/esm/vs/languages/features/typescript/ts.worker.js`
  },
  outdir: output,
  outExtension: { '.js': '.mjs' },
  bundle: true,
  splitting: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  legalComments: 'linked',
  loader: { '.ttf': 'file', '.woff2': 'file' }
});
for (const name of ['LICENSE', 'ThirdPartyNotices.txt']) {
  await copyFile(`${monaco}/${name}`, `${output}/${name}`);
}
