// Dev helper: serves site/ and gives scripts a page with three.js taken from node_modules.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const ROOT = path.resolve(import.meta.dirname, '..'), TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', woff2: 'font/woff2', json: 'application/json', bin: 'application/octet-stream' };
export async function open({ w = 1280, h = 800, dpr = 1, touch = false, port = 0 } = {}) {
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = u.startsWith('/_dev/') ? path.join(ROOT, 'tools', u.slice(6)) : path.join(ROOT, 'site', u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[f.split('.').pop()] || 'text/plain' }); r.end(e ? '' : d); }); });
  await new Promise((ok) => srv.listen(port, ok)); const base = `http://localhost:${srv.address().port}`;
  let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/')('playwright'); } // from this project, else wherever the machine has it
  const { chromium } = pw;
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch }); const page = await ctx.newPage(); page.setDefaultTimeout(5000); process.on('uncaughtException', (e) => { console.log('[test stopped]', String(e.message).split('\n').slice(0, 12).join('\n').slice(0, 900)); process.exit(1); });
  page.on('console', (m) => { if (m.type() !== 'debug') if (!/GL Driver|parallel_shader|out of date|ERR_FAILED|dynamically imported/.test(m.text())) console.log('[page]', m.type(), m.text().slice(0, 900)); }); page.on('pageerror', (e) => console.log('[error]', e.stack?.slice(0, 900)));
  return { page, base, ctx, close: async () => { await br.close(); srv.close(); } };
}
