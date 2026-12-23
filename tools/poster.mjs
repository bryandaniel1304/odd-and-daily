// node tools/poster.mjs   writes site/poster.webp and site/poster-tall.webp (shown while the shop loads)
import path from 'node:path'; import fs from 'node:fs'; import { open } from './shot.mjs';
const out = path.resolve(import.meta.dirname, '../site');
await Promise.all([['poster', 1600, 900], ['poster-tall', 780, 1500]].map(async ([n, w, h]) => { const { page, base, close } = await open({ w, h }); await page.goto(base + '/'); await page.waitForFunction(() => window.floor, null, { timeout: 60000 });
  const d = await page.evaluate(() => { floor.fixed = true; floor.main = true; floor.draw(0); const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight; c.getContext('2d').drawImage(floor.canvas, 0, 0, c.width, c.height); return c.toDataURL('image/webp', .8); });
  const b = Buffer.from(d.split(',')[1], 'base64'); fs.writeFileSync(`${out}/${n}.webp`, b); console.log(n, w, h, Math.round(b.length / 1024) + ' KB'); await close(); }));
