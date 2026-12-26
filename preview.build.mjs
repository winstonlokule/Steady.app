// Builds preview/steady-preview.html: the same screens in one file, with browser storage instead of SQLite.
import * as esbuild from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const out = await esbuild.build({
  stdin: { contents: `import {AppRegistry} from 'react-native'; import App from './App';
    AppRegistry.registerComponent('main', () => App); AppRegistry.runApplication('main', {rootTag: document.getElementById('root')});`, resolveDir: '.', loader: 'js' },
  bundle: true, minify: true, write: false, format: 'iife', jsx: 'automatic', charset: 'utf8', legalComments: 'none',
  resolveExtensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.jsx', '.js', '.json'],
  loader: { '.js': 'jsx' },
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.STEADY_PREVIEW': '"1"', 'process.env.EXPO_OS': '"web"', __DEV__: 'false', global: 'window' },
  alias: { 'react-native': './preview.rn.js', '@react-native/assets-registry/registry': './preview.stub.js' },
  plugins: [{ name: 'preview-store', setup(b) { b.onResolve({ filter: /store\/sqlite$/ }, () => ({ path: path.resolve('src/store/preview.ts') })); } }],
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
mkdirSync('preview', { recursive: true });
writeFileSync('preview/steady-preview.html', `<title>STEADY</title>
<meta name="claude:search" content="Prototype activity and exercise tracker. Log routine and one-off tasks, run a repeating 49-day plan or a general checklist, record body weight and view progress charts. Purple, phone-style layout with Today, Plans, Progress and Settings tabs.">
<meta charset="utf-8">
<style>
:root{--bg:#f3f3f0}
@media (prefers-color-scheme: dark){:root{--bg:#0f1013;color-scheme:dark}}
html,body{height:100%;margin:0;background:var(--bg)}
#root{display:flex;flex-direction:column;height:100%}
</style>
<div id="root"></div>
<script>${js}</script>
`);
