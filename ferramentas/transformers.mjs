// Refaz public/pecas/transformers.mjs: a biblioteca Transformers.js só com o Whisper, que é o único modelo que o Ensaio usa, ligada ao nosso motor (ort.mjs).
// Numa pasta à parte: npm i @huggingface/transformers@4.3.2 esbuild@0.25 ; depois: node <repo>/ferramentas/transformers.mjs <pasta>
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
const pasta = resolve(process.argv[2]), { build } = createRequire(join(pasta, 'x.js'))('esbuild'), src = join(pasta, 'node_modules/@huggingface/transformers/src');
const soWhisper = {
  name: 'so-whisper', setup(b) {
    b.onResolve({ filter: /^onnxruntime-(web|common)/ }, () => ({ path: './ort.mjs', external: true }));
    b.onResolve({ filter: /^(onnxruntime-node|sharp|node:.*|fs|path|url|stream.*)$/ }, a => ({ path: a.path, namespace: 'vazio' })); b.onLoad({ filter: /.*/, namespace: 'vazio' }, () => ({ contents: 'module.exports = {}', loader: 'js' }));
    b.onLoad({ filter: /src\/backends\/onnx-node\.js$/ }, () => ({ contents: 'export default {}' })); // só serve fora do navegador
    b.onLoad({ filter: /src\/models\/(models|feature_extractors|image_processors|processors|tokenizers)\.js$/ }, async a => ({ contents: (await readFile(a.path, 'utf8')).split('\n').filter(l => !l.startsWith('export * from') || /whisper|\/auto\//.test(l)).join('\n') }));
    b.onLoad({ filter: /src\/models\/registry\.js$/ }, async a => ({ contents: (await readFile(a.path, 'utf8')).replace(/(const CUSTOM_MAPPING = \[)[\s\S]*?\n\];/, '$1];').replace(/(CUSTOM_ARCHITECTURES_MAPPING = new Map\(\[)[\s\S]*?\n\]\);/, '$1]);').replace(/\[\s*'([^']+)',\s*'[^']+',?\s*\],?/g, (t, nome) => nome === 'whisper' ? t : '') }));
  },
};
await build({ stdin: { contents: `export { pipeline } from './pipelines.js'; export { env } from './env.js';`, resolveDir: src }, bundle: true, minify: true, format: 'esm', target: 'es2022', platform: 'browser', legalComments: 'inline', logOverride: { 'import-is-undefined': 'silent' }, plugins: [soWhisper], outfile: new URL('../public/pecas/transformers.mjs', import.meta.url).pathname, logLevel: 'info' });
