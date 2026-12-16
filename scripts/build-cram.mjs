// node scripts/build-cram.mjs — 서버 없이 파일 하나로 여는 강의실용 문답 페이지.
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const [{ output }] = await build({
  root, configFile: false, publicDir: false, plugins: [react()],
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    write: false, lib: { entry: resolve(root,'src/cram/standalone.jsx'), name:'NA2Cram', formats:['iife'], fileName:'cram' },
    cssCodeSplit: false, minify:'esbuild',
  },
});
const js = output.find(file => file.type === 'chunk').code;
const css = output.find(file => file.fileName.endsWith('.css')).source;
const notices = [
  'public/fonts/licenses/Paperlogy-OFL.txt', 'public/fonts/licenses/GmarketSans-LICENSE-en.txt',
  'public/fonts/licenses/GmarketSans-LICENSE-ko.txt', 'node_modules/react/LICENSE',
  'node_modules/react-dom/LICENSE','node_modules/scheduler/LICENSE',
].map(file => readFileSync(resolve(root,file),'utf8')).join('\n\n');
const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>하루완성 필실기 뽀개기 · 네트워크관리사 2급</title>
<style>body{margin:0;background:#f3f5f2}${css}</style></head>
<body><main id="root"></main><script>${js.replace(/<\/script/gi, '<\\/script')}</script>
<script type="text/plain" id="licenses">${notices}</script></body></html>`;
mkdirSync(resolve(root,'dist'),{recursive:true});
const path = resolve(root,'dist/하루완성_필실기_뽀개기.html');
writeFileSync(path,html);
console.log(path);
