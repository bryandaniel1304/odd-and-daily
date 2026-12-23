"""Generates every tileable surface used in the shop. Run: python3 tools/textures.py"""
import numpy as np, os
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.join(os.path.dirname(__file__), '..', 'site', 'tex'); os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)

def noise(n, beta=2.0, fx=1.0, fy=1.0, lo=0, hi=1e9, m=None):
    """Tileable spectral noise, 0..1. fx/fy stretch it (bigger = finer along that axis)."""
    m = m or n
    u = np.fft.fftfreq(n)[None, :] * n / fx; v = np.fft.fftfreq(m)[:, None] * m / fy
    r = np.hypot(u, v); r[0, 0] = 1
    amp = r ** (-beta / 2); amp[(r < lo) | (r > hi)] = 0; amp[0, 0] = 0
    f = np.fft.ifft2(np.fft.fft2(rng.standard_normal((m, n))) * amp).real
    f = (f - f.mean()) / f.std()
    return np.clip(f / 6 + .5, 0, 1)

def srgb(h): return np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], float) / 255
def mix(a, b, t): return a * (1 - t[..., None]) + b * t[..., None]
def save(a, name, q=86, size=None):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(f'{OUT}/{name}.webp', quality=q, method=6)
    lin = np.where(a <= .04045, a / 12.92, ((np.clip(a,0,1) + .055) / 1.055) ** 2.4)
    print(name, im.size, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB  linear mean', np.round(lin.reshape(-1, a.shape[2] if a.ndim == 3 else 1).mean(0), 3))

def oak(n=1024):
    y = np.arange(n)[:, None] / n * np.ones((1, n))
    warp = (noise(n, 3.2, .35, 1.3) - .5) * 2.6 + (noise(n, 2.4, .6, 5) - .5) * .25
    ring = (y * 9 + warp * 2.1); saw = ring - np.floor(ring)
    ring = np.where(saw < .82, saw / .82, (1 - saw) / .18) ** 1.6
    fibre = noise(n, 1.1, .6, 60); fine = noise(n, .5, 3, 160, 0, 420)
    pores = (noise(n, .3, 7, 190) > .69).astype(float) * (ring * .7 + .3)
    tone = noise(n, 3, .4, 2)
    c = mix(srgb('#d9b98c'), srgb('#b98f5e'), np.clip(ring * .55 + (fibre - .5) * 1.0 + (tone - .5) * .7 + .1, 0, 1))
    c *= (1 - pores * .2 - (fine - .5) * .16)[..., None]
    save(c, 'oak')

def terrazzo(n=1024, s=2):
    N = n * s; im = Image.new('RGB', (N, N), (222, 214, 203)); d = ImageDraw.Draw(im)
    chips = ['#f4efe6', '#c9b9a4', '#8d8478', '#4b4541', '#7a2a2a', '#b98a5b', '#e7dccb', '#a7a39a', '#d8c6b0']
    w = [.24, .17, .12, .07, .07, .08, .13, .07, .05]
    for size, count in ((5, 9000), (11, 3400), (22, 1100), (36, 330)):
        for _ in range(count):
            cx, cy = rng.random(2) * N; k = rng.integers(5, 9); r = size * s / 2 * rng.uniform(.6, 1.25)
            a = np.sort(rng.random(k) * 2 * np.pi); rr = r * rng.uniform(.6, 1.1, k); sq = rng.uniform(.55, 1); ro = rng.random() * 3.14
            px = np.cos(a) * rr; py = np.sin(a) * rr * sq
            X = px * np.cos(ro) - py * np.sin(ro); Y = px * np.sin(ro) + py * np.cos(ro)
            col = srgb(chips[rng.choice(len(chips), p=w)]) * rng.uniform(.9, 1.07)
            col = tuple(int(v) for v in np.clip(col * 255, 0, 255))
            for ox in (-N, 0, N):
                for oy in (-N, 0, N):
                    if -60 < cx + ox < N + 60 and -60 < cy + oy < N + 60:
                        d.polygon([(cx + ox + a_, cy + oy + b_) for a_, b_ in zip(X, Y)], fill=col)
    a = np.asarray(im.resize((n, n), Image.LANCZOS), float) / 255
    a *= (1 + (noise(n, 2.6) - .5) * .12)[..., None]
    save(a, 'terrazzo', 84)

def plaster(n=512):
    g = .955 + (noise(n, 2.8, 2, 2) - .5) * .13 + (noise(n, 1.2) - .5) * .05
    save(np.repeat(g[..., None], 3, 2), 'plaster', 84)

def brick(n=1024):
    rows, cols = 12, 4; h = n // rows; H = h * rows
    img = np.zeros((H, n, 3)); mort = srgb('#8f8379')
    img[:] = mort * (1 + (noise(n, 1, m=H) - .5) * .4)[..., None]
    tex = noise(n, 1.4, 2, 2, m=H); tex2 = noise(n, .6, m=H); gap = 9
    pal = [srgb(c) for c in ('#84493a', '#7a3f33', '#93564a', '#6b362f', '#8c5140', '#5c322e')]
    yy, xx = np.mgrid[0:H, 0:n]
    for r in range(rows):
        w = n // cols; off = (r % 2) * w // 2
        for c in range(cols):
            col = pal[rng.integers(len(pal))] * rng.uniform(.88, 1.12); x0 = c * w + off
            wob = (noise(64, 2, m=64)[0, 0] - .5) * 3
            for ox in (0, -n):
                m = (yy >= r * h + gap / 2 + wob) & (yy < (r + 1) * h - gap / 2) & (xx >= x0 + ox + gap / 2) & (xx < x0 + ox + w - gap / 2)
                img[m] = col * (1 + (tex[m] - .5) * .7 + (tex2[m] - .5) * .35)[..., None]
    save(img, 'brick', 82, (n, n))

def paving(n=1024):
    rows, cols = 4, 2; h = n // rows; w = n // cols; gap = 7
    a = np.full((n, n, 3), .13); ro = np.full((n, n), .75)
    g = noise(n, 1.6, 2, 2); f = noise(n, .5); wet = noise(n, 3, 1.4, 1.4)
    yy, xx = np.mgrid[0:n, 0:n]
    for r in range(rows):
        off = (r % 2) * w // 2
        for c in range(cols):
            col = srgb(['#5b5a5c', '#525154', '#64615f', '#575a60'][rng.integers(4)]) * rng.uniform(.9, 1.1); x0 = c * w + off; br = rng.uniform(-.08, .08)
            for ox in (0, -n):
                m = (yy >= r * h + gap / 2) & (yy < (r + 1) * h - gap / 2) & (xx >= x0 + ox + gap / 2) & (xx < x0 + ox + w - gap / 2)
                a[m] = col * (1 + (g[m] - .5) * .5 + (f[m] - .5) * .22)[..., None]; ro[m] = .42 + br + (f[m] - .5) * .2
    p = np.clip((wet - .47) * 9, 0, 1); ro = ro * (1 - p) + .07 * p; a *= (1 - .32 * p)[..., None]
    save(a, 'paving', 82); save(np.repeat(ro[..., None], 3, 2), 'paving_r', 80, (512, 512))

def weave(n=256, t=32):
    y, x = np.mgrid[0:n, 0:n] / n * t
    over = ((np.floor(x) + np.floor(y)) % 2) == 0; fx = (x % 1) - .5; fy = (y % 1) - .5
    warp = np.cos(fx * np.pi) * (.72 + .28 * np.cos(fy * np.pi)); weft = np.cos(fy * np.pi) * (.72 + .28 * np.cos(fx * np.pi))
    g = np.where(over, warp, weft) ** .7
    g = .66 + g * .32 + (noise(n, 1.2, 3, 3) - .5) * .16
    save(np.repeat(g[..., None], 3, 2), 'weave', 84)

def knit(n=256, cols=8, rows=10):
    y, x = np.mgrid[0:n, 0:n] / n; X = x * cols; fx = X % 1
    leg = np.where(fx < .5, fx * 2, (1 - fx) * 2)
    phase = (y * rows + leg * .75) % 1
    bump = np.sin(phase * np.pi) ** .8 * np.sin(np.clip(leg, 0, 1) * np.pi) ** .55
    g = .5 + bump * .48 + (noise(n, 1, 2, 2) - .5) * .12
    save(np.repeat(g[..., None], 3, 2), 'knit', 84)

def wicker(n=256, t=8):
    y, x = np.mgrid[0:n, 0:n] / n * t
    s = np.where(np.floor(x) % 2 == 0, 0, .5); fy = ((y + s) % 1); fx = x % 1
    g = np.sin(fy * np.pi) ** .6 * (.7 + .3 * np.sin(fx * np.pi)); g = .38 + g * .6 + (noise(n, 1, 1, 6) - .5) * .2
    save(np.repeat(g[..., None], 3, 2), 'wicker', 82)

def tile(n=512, k=6):
    a = np.full((n, n), .34); yy, xx = np.mgrid[0:n, 0:n]; s = n / k; g = 5; mott = noise(n, 2.4, 3, 3)
    for r in range(k):
        for c in range(k):
            m = (yy >= r * s + g / 2) & (yy < (r + 1) * s - g / 2) & (xx >= c * s + g / 2) & (xx < (c + 1) * s - g / 2)
            ex = np.minimum(np.minimum(xx - c * s, (c + 1) * s - xx), np.minimum(yy - r * s, (r + 1) * s - yy)) / s
            a[m] = (rng.uniform(.68, .98) + (mott[m] - .5) * .34) * (.82 + .18 * np.clip(ex[m] * 9, 0, 1))
    save(np.repeat(a[..., None], 3, 2), 'tile', 84)

def speckle(n=512):
    im = Image.new('L', (n * 2, n * 2), 250); d = ImageDraw.Draw(im)
    for _ in range(1500):
        x, y = rng.random(2) * n * 2; r = rng.uniform(.7, 3.2) * (1 if rng.random() < .93 else 1.8); v = int(rng.uniform(80, 190))
        d.ellipse([x - r, y - r, x + r, y + r * rng.uniform(.6, 1.2)], fill=v)
    g = np.asarray(im.resize((n, n), Image.LANCZOS), float) / 255 * (1 + (noise(n, 2.4) - .5) * .1)
    save(np.stack([g ** .9, g, g ** 1.12], -1), 'speckle', 84)

def rug(n=1024, m=704):
    a = np.zeros((m, n, 3)); base, red, ink, och = map(srgb, ('#e4d8c6', '#7d2527', '#34302f', '#c08a4e'))
    a[:] = base; y, x = np.mgrid[0:m, 0:n]; b = 46
    fr = (x < b) | (x >= n - b) | (y < b) | (y >= m - b); a[fr] = red
    fr2 = ((x < b + 16) | (x >= n - b - 16) | (y < b + 16) | (y >= m - b - 16)) & ~fr; a[fr2] = base * .97
    inn = (x >= b + 34) & (x < n - b - 34) & (y >= b + 34) & (y < m - b - 34)
    U = (x - n / 2) / 118; V = (y - m / 2) / 118
    dia = np.abs(((U + .5) % 1) - .5) + np.abs(((V + .5) % 1) - .5)
    a[inn & (dia > .40) & (dia < .47)] = ink; a[inn & (dia < .24)] = red; a[inn & (dia < .11)] = och
    k = 4; ribs = .86 + .14 * np.abs(np.sin(y / k * np.pi)); a *= (ribs * (1 + (noise(n, 1, 3, 3, m=m) - .5) * .5))[..., None]
    save(a, 'rug', 82)

def street(n=2048, m=512):
    im = Image.new('RGB', (n, m), (10, 13, 24)); d = ImageDraw.Draw(im); x = 0
    while x < n:
        w = int(rng.integers(190, 330)); top = int(rng.integers(20, 150)); base = [(26, 27, 40), (34, 27, 34), (22, 28, 42), (38, 31, 36)][rng.integers(4)]
        d.rectangle([x, top, x + w, m], fill=base); d.rectangle([x, top, x + w, top + 6], fill=tuple(v + 10 for v in base))
        cw = int(rng.integers(44, 58)); c = (w - 24) // cw; mx = (w - c * cw) // 2; yy = top + 34
        while yy + 62 < m - 120:
            for i in range(c):
                X = x + mx + i * cw + 9; lit = rng.random()
                col = (15, 19, 34) if lit < .55 else ((255, 190, 112) if lit < .82 else ((214, 142, 84) if lit < .95 else (150, 178, 220)))
                d.rectangle([X, yy, X + cw - 20, yy + 44], fill=col)
                d.line([X + (cw - 20) / 2, yy, X + (cw - 20) / 2, yy + 44], fill=base, width=3); d.line([X, yy + 20, X + cw - 20, yy + 20], fill=base, width=3)
            yy += 72
        s = [(255, 206, 140), (240, 170, 110), (30, 34, 50), (120, 150, 170)][rng.integers(4)]
        d.rectangle([x + 16, m - 92, x + w - 16, m - 14], fill=s); d.rectangle([x + 10, m - 110, x + w - 10, m - 92], fill=tuple(int(v) for v in rng.integers(24, 80, 3)))
        for q in range(x + 16, x + w - 16, 46): d.rectangle([q, m - 92, q + 5, m - 14], fill=base)
        x += w
    save(np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)), float) / 255, 'street', 78)

for f in (oak, terrazzo, plaster, brick, paving, weave, knit, wicker, tile, speckle, rug, street): f()
