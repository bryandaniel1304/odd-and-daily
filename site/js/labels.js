// Everything printed in the shop (price cards, signs, covers) lives in one texture.
// `rect(key)` works without a DOM so the light baker gets the same UVs.
import { PRODUCTS, DEPTS, SHOP, money } from './catalog.js';

export const SIZE = 2048;
const INK = '#2a1c18', RED = '#7a1f24', PAPER = '#fbf7ef';
const D = "Caprasimo, 'Cooper Black', Georgia, serif", B = "'Instrument Sans', 'Helvetica Neue', Arial, sans-serif";
const items = {};
const def = (key, w, h, draw) => { items[key] = { w, h, draw }; };
const fill = (c, w, h, col) => { c.fillStyle = col; c.fillRect(0, 0, w, h); };
const text = (c, s, x, y, font, col, align = 'center', maxW) => { c.font = font; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(s, x, y, maxW); };
function wrap(c, s, x, y, w, lh) { let line = ''; for (const word of s.split(' ')) { const t = line ? line + ' ' + word : word; if (c.measureText(t).width > w && line) { c.fillText(line, x, y); y += lh; line = word; } else line = t; } c.fillText(line, x, y); return y; }

def('clock', 512, 512, (c, w) => {
  fill(c, w, w, '#fbf8f1'); c.translate(w / 2, w / 2);
  for (let i = 0; i < 60; i++) { c.save(); c.rotate(i * Math.PI / 30); c.fillStyle = INK; const h = i % 5 === 0; c.fillRect(h ? -6 : -2, -236, h ? 12 : 4, h ? 46 : 20); c.restore(); }
  text(c, SHOP.name, 0, 96, `34px ${D}`, RED);
});
def('record', 256, 256, (c, w) => { c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fillStyle = '#17151a'; c.fillRect(0, 0, w, w); c.fillStyle = '#b8432f'; c.fill(); c.fillStyle = '#f2dfb8'; c.beginPath(); c.arc(w / 2, w / 2, 122, Math.PI, 0); c.fill(); text(c, 'Side A', w / 2, 90, `34px ${D}`, INK); text(c, 'Slow mornings', w / 2, 196, `500 21px ${B}`, '#f7ead0'); c.beginPath(); c.arc(w / 2, w / 2, 9, 0, 7); c.fillStyle = '#222'; c.fill(); });
def('candle', 264, 184, (c, w, h) => { fill(c, w, h, PAPER); c.strokeStyle = RED; c.lineWidth = 4; c.strokeRect(10, 10, w - 20, h - 20); text(c, 'Cedar', w / 2, 84, `50px ${D}`, RED); text(c, 'black tea and smoke', w / 2, 118, `500 19px ${B}`, INK); text(c, '45 hours', w / 2, 148, `500 17px ${B}`, INK); });
def('notebook', 248, 160, (c, w, h) => { fill(c, w, h, PAPER); c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(9, 9, w - 18, h - 18); text(c, 'Notes', w / 2, 70, `42px ${D}`, INK); for (const y of [98, 124]) c.fillRect(34, y, w - 68, 2); });
def('neck', 100, 60, (c, w, h) => { fill(c, w, h, PAPER); text(c, SHOP.name, w / 2, 37, `16px ${D}`, RED); });
def('capmark', 136, 88, (c, w, h) => { fill(c, w, h, '#7a5238'); c.strokeStyle = '#d9b98c'; c.setLineDash([7, 5]); c.lineWidth = 2; c.strokeRect(8, 8, w - 16, h - 16); text(c, 'O&D', w / 2, 58, `38px ${D}`, '#f2dfc0'); });
def('tote', 400, 320, null);
def('pay', 640, 176, (c, w, h) => { fill(c, w, h, RED); text(c, 'Pay here', w / 2, 122, `104px ${D}`, '#fbeedd'); });
def('new', 480, 132, (c, w, h) => { fill(c, w, h, RED); text(c, 'Just in', w / 2, 92, `80px ${D}`, '#fbeedd'); });
def('thanks', 300, 200, (c, w, h) => { fill(c, w, h, PAPER); text(c, 'Thank you', w / 2, 96, `52px ${D}`, RED); text(c, 'Tap your card below', w / 2, 144, `500 22px ${B}`, INK); });
def('hours', 240, 240, (c, w, h) => { fill(c, w, h, PAPER); text(c, 'Open', w / 2, 88, `64px ${D}`, RED); text(c, 'Every day', w / 2, 134, `600 25px ${B}`, INK); text(c, '9 am to 9 pm', w / 2, 170, `500 25px ${B}`, INK); });
def('aboard', 380, 560, (c, w, h) => { fill(c, w, h, '#26211f'); c.strokeStyle = '#f0e6d4'; c.lineWidth = 3; c.strokeRect(16, 16, w - 32, h - 32); text(c, 'Come in', w / 2, 150, `76px ${D}`, '#fbeedd'); text(c, 'Pick things up.', w / 2, 230, `500 34px ${B}`, '#e9dcc6'); text(c, 'Turn them over.', w / 2, 276, `500 34px ${B}`, '#e9dcc6'); text(c, 'Free delivery', w / 2, 400, `46px ${D}`, '#e9a64e'); text(c, `over ${money(SHOP.freeOver)}`, w / 2, 448, `600 34px ${B}`, '#e9dcc6'); });
def('poster1', 330, 440, (c, w, h) => { fill(c, w, h, '#e8d9bd'); c.fillStyle = '#b8432f'; c.beginPath(); c.arc(w * .62, h * .36, 100, 0, 7); c.fill(); c.fillStyle = '#2f3d55'; c.beginPath(); c.moveTo(0, h * .82); c.bezierCurveTo(90, h * .5, 170, h * .95, w, h * .55); c.lineTo(w, h); c.lineTo(0, h); c.fill(); c.fillStyle = '#d89a3a'; c.beginPath(); c.moveTo(0, h * .92); c.bezierCurveTo(120, h * .74, 210, h, w, h * .78); c.lineTo(w, h); c.lineTo(0, h); c.fill(); });
def('poster2', 330, 440, (c, w, h) => { fill(c, w, h, '#2f3d55'); c.fillStyle = '#e8d9bd'; c.fillRect(w * .4, h * .3, w * .22, h * .5); c.beginPath(); c.ellipse(w * .51, h * .3, w * .11, 12, 0, 0, 7); c.fill(); c.fillStyle = '#b8432f'; for (const [x, y, r] of [[.36, .2, 40], [.55, .13, 48], [.7, .24, 36]]) { c.beginPath(); c.arc(w * x, h * y, r, 0, 7); c.fill(); } c.fillStyle = '#d89a3a'; c.fillRect(0, h * .8, w, h * .2); });
for (const d of DEPTS) def('dept:' + d.id, 640, 150, (c, w, h) => { fill(c, w, h, PAPER); text(c, d.name, w / 2, 106, `${d.name.length > 9 ? 72 : 90}px ${D}`, RED, 'center', w - 50); });
for (const p of PRODUCTS) def('tag:' + p.id, 224, 140, (c, w, h) => {
  fill(c, w, h, PAPER); c.fillStyle = INK; c.font = `600 23px ${B}`; c.textAlign = 'left'; wrap(c, p.name, 16, 36, w - 32, 26); text(c, money(p.price), 16, 122, `44px ${D}`, RED, 'left');
});

// Pack once, tallest first.
{ let x = 4, y = 4, row = 0; for (const k of Object.keys(items).sort((a, b) => items[b].h - items[a].h || (a < b ? -1 : 1))) { const it = items[k]; if (x + it.w + 4 > SIZE) { x = 4; y += row + 8; row = 0; } it.x = x; it.y = y; x += it.w + 8; row = Math.max(row, it.h); if (y + it.h > SIZE) throw new Error('Label atlas is full'); } }
export function rect(key) { const i = items[key]; if (!i) throw new Error('No label ' + key); return [i.x / SIZE, 1 - (i.y + i.h) / SIZE, i.w / SIZE, i.h / SIZE]; }

export function drawAtlas() {
  const cv = document.createElement('canvas'); cv.width = cv.height = SIZE; const c = cv.getContext('2d'); c.fillStyle = '#888'; c.fillRect(0, 0, SIZE, SIZE);
  items.tote.draw = (q, w, h) => { q.clearRect(-4, -4, w + 8, h + 8); text(q, 'Odd', w / 2, 138, `128px ${D}`, '#9c3426'); text(q, '& Daily', w / 2, 250, `96px ${D}`, '#9c3426'); };
  for (const it of Object.values(items)) { c.save(); c.translate(it.x, it.y); c.beginPath(); c.rect(-3, -3, it.w + 6, it.h + 6); c.clip(); it.draw(c, it.w, it.h); c.restore(); }
  return cv;
}
