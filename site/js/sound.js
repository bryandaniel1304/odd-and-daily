// All sound is synthesised. Nothing plays until the visitor walks in.
let c, out, music, on = true, timer;
const now = () => c.currentTime;
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
function tone(f, t, { type = 'sine', a = .005, d = .3, v = .2, to, dest = out, bend } = {}) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (bend) o.frequency.exponentialRampToValueAtTime(bend, t + d); env(g, t, a, v, d); o.connect(g).connect(to || dest); o.start(t); o.stop(t + a + d + .05); }
let nb; function noise(t, { f = 1000, q = 1, a = .002, d = .08, v = .2, type = 'bandpass', dest = out } = {}) { if (!nb) { nb = c.createBuffer(1, c.sampleRate, c.sampleRate); const x = nb.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; b.type = type; b.frequency.value = f; b.Q.value = q; env(g, t, a, v, d); s.connect(b).connect(g).connect(dest); s.start(t, Math.random() * .7); s.stop(t + a + d + .05); }
const CH = [[146.8, 220, 277.2, 329.6, 415.3], [123.5, 185, 246.9, 293.7, 370], [98, 196, 246.9, 293.7, 440], [110, 164.8, 220, 277.2, 329.6]]; let bar = 0;
function play() { if (!c || !on) return; const t = now() + .1, ch = CH[bar++ % 4]; ch.forEach((f, i) => { tone(f, t + i * .045, { type: 'triangle', a: .03, d: 3.4, v: i ? .028 : .05, dest: music }); tone(f * 2, t + i * .045, { a: .01, d: 1.4, v: .008, dest: music }); }); for (let i = 0; i < 3; i++) if (Math.random() < .6) tone(ch[1 + Math.floor(Math.random() * 4)] * 2, t + .9 + i * .85 + (Math.random() < .3 ? .42 : 0), { a: .008, d: 1.1, v: .022, dest: music }); }
export const sound = {
  start(enabled) { on = enabled; if (!c) { try { c = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } out = c.createGain(); out.gain.value = on ? .8 : 0; const cp = c.createDynamicsCompressor(); out.connect(cp).connect(c.destination); music = c.createBiquadFilter(); music.type = 'lowpass'; music.frequency.value = 1500; music.connect(out); timer = setInterval(play, 3800); play(); } c.resume?.().catch(() => {}); void timer; },
  set(v) { on = v; if (c) { c.resume?.().catch(() => {}); out.gain.linearRampToValueAtTime(v ? .8 : 0, now() + .2); } },
  step() { if (c) { const t = now(); noise(t, { f: 260 + Math.random() * 90, q: .8, d: .07, v: .10 }); noise(t + .012, { f: 1900, q: .6, d: .025, v: .018 }); } },
  chime() { if (c) { const t = now(); tone(1318.5, t, { d: 1.6, v: .10 }); tone(2637, t, { d: .7, v: .03 }); tone(1046.5, t + .2, { d: 1.9, v: .10 }); tone(2093, t + .2, { d: .8, v: .03 }); } },
  door() { if (c) noise(now(), { f: 420, q: .5, a: .2, d: .7, v: .05 }); },
  pick() { if (c) { const t = now(); noise(t, { f: 900, q: .7, d: .06, v: .09 }); tone(330, t, { a: .004, d: .09, v: .05, bend: 480 }); } },
  drop() { if (c) { const t = now(); tone(150, t, { d: .16, v: .28, bend: 70 }); noise(t, { f: 700, q: .7, d: .09, v: .16 }); noise(t + .05, { f: 2400, q: 1, d: .04, v: .04 }); } },
  like() { if (c) { const t = now(); tone(784, t, { d: .16, v: .09 }); tone(1174.7, t + .08, { d: .3, v: .09 }); } },
  beep() { if (c) tone(1960, now(), { type: 'square', a: .002, d: .09, v: .035 }); },
  pay() { if (c) { const t = now(); tone(988, t, { d: .16, v: .13 }); tone(1318.5, t + .13, { d: .5, v: .13 }); } },
  print() { if (c) for (let i = 0; i < 16; i++) noise(now() + i * .07, { f: 2600 + (i % 3) * 300, q: 3, d: .035, v: .05 }); },
};
