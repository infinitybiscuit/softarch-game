"""Paint Keystone's surface textures and clouds, as pictures that tile.

Run from the repo root (pip install numpy pillow scipy):
    python art/textures.py

Everything is made from noise and simple shapes in this file. Nothing is
photographed or downloaded. Each surface has three pictures:
  <name>.webp    colour, near white where the game tints it
  <name>_n.webp  relief (a normal map)
  <name>_r.webp  roughness, in the green channel, as glTF does it
"""
import os

import numpy as np
from PIL import Image
from scipy import ndimage

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'assets', 'textures')
rng = np.random.RandomState(7)


def cloud(n, beta=2.0, lo=1, hi=None, stretch=(1, 1), seed=0):
    """Tiling fractal noise with mean 0 and spread 1. stretch squeezes it along (y, x)."""
    h, w = (n, n) if np.isscalar(n) else n
    r = np.random.RandomState(seed)
    fy, fx = np.fft.fftfreq(h) * h * stretch[0], np.fft.rfftfreq(w) * w * stretch[1]
    k = np.sqrt(fy[:, None] ** 2 + fx[None] ** 2)
    amp = np.where((k >= lo) & (k <= (hi or max(h, w))), np.maximum(k, 1e-3) ** (-beta / 1.0), 0)
    s = np.fft.irfft2(amp * np.exp(2j * np.pi * r.rand(*k.shape)), s=(h, w))
    return ((s - s.mean()) / s.std()).astype(np.float32)


def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def normal(height, strength):
    """Relief from a height picture. strength is height units per texel."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5 * strength
    dy = (np.roll(height, 1, 0) - np.roll(height, -1, 0)) * 0.5 * strength
    n = np.stack([-dx, -dy, np.ones_like(dx)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5


def save(name, a, q=88):
    os.makedirs(OUT, exist_ok=True)
    a = np.clip(a, 0, 1)
    if a.ndim == 2:
        a = np.repeat(a[..., None], 3, -1)
    p = os.path.join(OUT, name + '.webp')
    Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(p, quality=q, method=6)
    print(name, os.path.getsize(p) // 1024, 'KB')


def surface(name, col, height, rough, strength, size=None):
    if np.ndim(col) == 2:
        col = np.repeat(col[..., None], 3, -1)
    save(name, col)
    save(name + '_n', normal(height, strength), 90)
    r = np.zeros((*rough.shape, 3)); r[..., 0] = 1; r[..., 1] = rough
    save(name + '_r', np.asarray(r)[::2, ::2], 86)


def cells(n, rows, cols, shift=0.5):
    """Which slab each texel is on, and how far it is from the nearest joint (in texels)."""
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    r = np.floor(y / n * rows).astype(int)
    xs = x / n * cols + shift * (r % 2)
    c = np.floor(xs).astype(int) % cols
    fy = y / n * rows - r
    fx = xs - np.floor(xs)
    edge = np.minimum(np.minimum(fx, 1 - fx) * n / cols, np.minimum(fy, 1 - fy) * n / rows)
    return r * cols + c, edge


def pits(n, thresh, seed):
    return sm(thresh, thresh + 0.6, cloud(n, 0.4, 40, 260, seed=seed))


def paving():
    """Big worn stone flags with sandy joints, stains and a few hairline cracks. 4 x 4 to a tile."""
    n = 1024
    slab, edge = cells(n, 4, 4)
    tone = np.random.RandomState(3).normal(0, 1, 16)[slab]
    warm = np.random.RandomState(4).normal(0, 1, 16)[slab]
    wob = edge + 1.8 * cloud(n, 1.2, 8, 200, seed=5)
    joint = 1 - sm(2.0, 6.5, wob)
    big, mid, fine = cloud(n, 1.7, 2, 60, seed=6), cloud(n, 1.1, 14, 260, seed=7), cloud(n, 0.3, 90, seed=8)
    pit = pits(n, 1.75, 9)
    crack = (1 - sm(0.0, 0.035, np.abs(cloud(n, 2.1, 2, 90, seed=10)))) * sm(0.7, 1.3, cloud(n, 2.2, 1, 6, seed=11))
    v = 0.60 + 0.035 * tone + 0.045 * big + 0.028 * mid + 0.022 * fine - 0.13 * pit - 0.22 * crack
    v = v * (1 - 0.12 * (1 - sm(4, 34, wob)))                       # grime gathers along the edges
    col = v[..., None] * (np.array([1.02, 1.0, 0.955]) + warm[..., None] * np.array([0.012, 0, -0.014]))
    dirt = np.array([0.30, 0.285, 0.25]) * (1 + 0.16 * fine)[..., None]
    col = col + (dirt - col) * (joint * 0.92)[..., None]
    moss = joint * sm(0.5, 1.5, cloud(n, 1.8, 2, 20, seed=12))
    col = col + (np.array([0.25, 0.30, 0.17]) - col) * (moss * 0.55)[..., None]
    tilt = np.random.RandomState(13).normal(0, 1, 16)[slab] * 0.6
    h = -7.0 * joint + 0.45 * mid + 0.35 * fine - 1.3 * pit - 2.0 * crack + 0.8 * big + tilt
    wet = sm(0.35, 1.25, cloud(n, 2.0, 1, 24, seed=14) - 0.5 * (h - h.mean()) / h.std())
    rough = 0.80 + 0.06 * fine + 0.08 * joint - 0.42 * wet
    surface('paving', col * (1 - 0.20 * wet)[..., None], h, np.clip(rough, 0.2, 1), 0.42)


def grain(n, boards, seed, knots=0.9):
    """Boards running up the picture, with grain, knots, checks and gaps. Returns tone, height, gap, id."""
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    b = np.floor(x / n * boards).astype(int)
    fx = x / n * boards - b
    edge = np.minimum(fx, 1 - fx) * n / boards
    r = np.random.RandomState(seed)
    off = (r.rand(boards) * n).astype(int)
    warp = cloud(n, 2.0, 1, 12, (1, 1), seed + 1) * 10
    tone, height = np.zeros((n, n), np.float32), np.zeros((n, n), np.float32)
    ring = cloud((n, n), 1.1, 3, 300, (9, 1), seed + 2)      # long fibres
    fibre = cloud((n, n), 0.5, 40, 512, (14, 1), seed + 3)
    for i in range(boards):
        m = b == i
        rr, ff = np.roll(ring, (off[i], off[i] * 3), (0, 1)), np.roll(fibre, off[i], 0)
        kx, ky = (i + 0.3 + 0.4 * r.rand()) * n / boards, r.rand() * n
        dy = (y - ky + n / 2) % n - n / 2
        d = np.sqrt(((x - kx) / 1.0) ** 2 + (dy / 2.2) ** 2)
        k = np.exp(-(d / (n / boards * 0.16)) ** 2) * (r.rand() < knots)
        rings = np.sin((np.sqrt((x - kx) ** 2 + (dy / 3.2) ** 2) + warp) * 0.33) * np.exp(-(d / (n / boards * 0.7)) ** 2)
        t = 0.10 * rr + 0.055 * ff + 0.10 * rings - 0.42 * k + r.normal(0, 0.055)
        tone[m], height[m] = t[m], (0.9 * rr + 0.7 * ff + 0.6 * rings - 1.0 * k + r.normal(0, 0.8))[m]
    check = sm(2.0, 2.7, cloud((n, n), 0.9, 6, 400, (16, 1), seed + 9))
    return tone - 0.30 * check, height - 3.0 * check, edge, b


def planks():
    """Sea-bleached deck boards with rusty nail heads."""
    n = 1024
    t, h, edge, b = grain(n, 6, 21, 0.4)
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    gap = 1 - sm(3.0, 7.0, edge + 0.6 * cloud(n, 1.0, 10, seed=22))
    grey = cloud(n, 1.8, 1, 30, seed=23)
    base = np.array([0.47, 0.435, 0.385]) + np.array([-0.012, 0.0, 0.016]) * np.clip(grey, -1.5, 1.5)[..., None]
    col = base * (1 + 0.95 * t)[..., None]
    w = n / 6
    for yy in (n * 0.25, n * 0.75):
        for i in range(6):
            for fx in (0.2, 0.8):
                d = np.sqrt((x - (i + fx) * w) ** 2 + (y - yy) ** 2)
                stain = np.exp(-(d / 13) ** 2) * 0.55 + np.exp(-(np.abs(x - (i + fx) * w) / 5) ** 2) * np.exp(-np.maximum(y - yy, 0) / 60) * (y > yy) * 0.3
                col = col + (np.array([0.20, 0.11, 0.06]) - col) * stain[..., None]
                h = h + 1.6 * (1 - sm(5.0, 6.5, d))
    col = col * (1 - 0.90 * gap)[..., None]
    wet = sm(0.6, 1.6, cloud(n, 2.0, 1, 18, seed=25))
    surface('planks', col * (1 - 0.22 * wet)[..., None], h - 11 * gap, np.clip(0.84 - 0.3 * wet + 0.05 * t, 0.2, 1), 0.42)


def wood():
    """Finished timber, near white so any wood colour can tint it."""
    t, h, edge, b = grain(512, 3, 41, 0.35)
    gap = 1 - sm(0.8, 2.6, edge)
    col = (0.90 + 0.62 * t) * (1 - 0.45 * gap)
    surface('wood', col[..., None] * np.array([1.02, 1.0, 0.97]), h - 5 * gap, np.clip(0.62 + 0.3 * -t, 0.3, 1), 0.30)


def paint():
    """Old paint over render or steel: brush marks, chips, soft stains and rain streaks. Near white."""
    n = 1024
    big, mid, fine = cloud(n, 1.9, 1, 40, seed=51), cloud(n, 1.0, 20, 300, seed=52), cloud(n, 0.2, 120, seed=53)
    streak = cloud((n, n), 1.1, 3, 220, (12, 1), seed=54)
    run = sm(0.7, 2.4, streak) * sm(-0.3, 1.4, cloud(n, 1.8, 1, 10, seed=55))
    chip = sm(2.35, 2.55, cloud(n, 1.0, 16, 260, seed=56))
    v = 0.925 + 0.024 * big + 0.012 * mid + 0.012 * fine - 0.17 * run
    col = v[..., None] * np.array([1.0, 0.995, 0.98]) - run[..., None] * np.array([0.0, 0.015, 0.035])
    col = col + (np.array([0.52, 0.47, 0.41]) - col) * (chip * 0.75)[..., None]
    h = 0.55 * mid + 0.35 * fine + 0.5 * big - 1.5 * chip
    surface('paint', col, h, np.clip(0.60 + 0.05 * big + 0.05 * fine + 0.2 * run + 0.25 * chip, 0.2, 1), 0.20)


def ripples():
    """The sea's surface close up: crossing wind ripples, sharper at the crests. Relief only."""
    n = 512
    y, x = np.mgrid[0:n, 0:n] / n * 2 * np.pi
    r = np.random.RandomState(61)
    h = np.zeros((n, n))
    for i in range(110):
        k = 2 + 34 * r.rand() ** 1.7
        a = r.normal(0.5, 0.75)
        kx, ky = np.round(k * np.sin(a)), np.round(k * np.cos(a))
        kk = np.hypot(kx, ky)
        if kk < 1:
            continue
        s = np.sin(kx * x + ky * y + r.rand() * 6.28)
        h += (np.exp(s * 0.9) - 1.2) * kk ** -1.25
    save('ripples_n', normal(h / h.std(), 5.2), 90)


def clouds():
    """An overcast sky wrapped round a sphere, as brightness in red, cover in green. The game tints it."""
    w, h = 2048, 1024
    v = (np.arange(h) + 0.5) / h
    el = (0.5 - v) * np.pi                                   # up is positive
    az = (np.arange(w) + 0.5) / w * 2 * np.pi
    flat = 1.0 / np.maximum(np.sin(np.maximum(el, 0.0)) + 0.13, 0.05)     # clouds sit on a flat ceiling
    X, Y = flat[:, None] * np.cos(az), flat[:, None] * np.sin(az)
    tile = 1024
    layers = [(cloud(tile, 1.75, 2, 400, seed=71), 0.055), (cloud(tile, 1.5, 3, 500, seed=72), 0.13)]

    def look(X, Y):
        s = 0
        for t, f in layers:
            s = s + ndimage.map_coordinates(t, [(Y * f % 1) * tile, (X * f % 1) * tile], order=1, mode='grid-wrap') * (0.65 if f < 0.1 else 0.42)
        return s
    d = look(X, Y)
    lit = look(X + 0.35, Y + 0.22)
    cover = sm(-0.55, 0.85, d)
    shade = 0.62 + 0.24 * np.tanh((d - lit) * 1.3) - 0.17 * sm(0.3, 1.8, d) + 0.05 * d
    fade = sm(0.0, 0.16, el)[:, None]
    cover = cover * fade
    shade = 0.6 + (shade - 0.6) * (0.25 + 0.75 * sm(0.02, 0.4, el)[:, None])
    save('clouds', np.stack([shade, cover, np.zeros_like(cover)], -1)[:h // 2 + 8], 90)


if __name__ == '__main__':
    paving(); planks(); wood(); paint(); ripples(); clouds()
