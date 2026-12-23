// node tools/thumbs.mjs [only,these,ids]   writes site/thumbs/<id>-<colour>.webp
import fs from 'node:fs'; import path from 'node:path'; import { open } from './shot.mjs';
const out = path.resolve(import.meta.dirname, '../site/thumbs'), only = process.argv[2]?.split(','), { page, base, close } = await open({ w: 400, h: 400 }); fs.mkdirSync(out, { recursive: true });
await page.goto(base + '/_dev/thumbs.html'); await page.waitForFunction(() => window.ready, null, { timeout: 60000 }); let n = 0, size = 0;
for (const [pid, v] of await page.evaluate(() => jobs)) { if (only && !only.includes(pid)) continue; const b = Buffer.from((await page.evaluate(([p, c]) => shoot(p, c), [pid, v])).split(',')[1], 'base64'); fs.writeFileSync(`${out}/${pid}-${v}.webp`, b); n++; size += b.length; }
console.log(n, 'pictures,', Math.round(size / 1024), 'KB'); await close();
