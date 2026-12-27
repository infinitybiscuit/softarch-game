"""Sculpts a person as maths, for art/characters.py.

A character here is a signed distance field: a function that says how far any
point is from the surface of the body. Simple shapes (capsules, ellipsoids) are
melted together into a face, hands, folds of cloth and shoes. We then
  1. turn the field into a mesh (marching cubes) and thin it out for phones,
  2. paint it by asking, for every texel, "what is at this point of the body?",
     which gives a colour, a roughness and a fine surface normal.
Nothing is scanned, downloaded or traced, so every person stays original and
can be restyled from the CHARACTERS table.

Units are metres, z is up, the person faces +y and their left hand is at +x.
"""
import numpy as np


# ── Small maths kit ──────────────────────────────────────────
def A(*v):
    return np.array(v, np.float32)


def smin(a, b, k):
    """Union with a soft join about k wide."""
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bump(x, c, w):
    return np.exp(-((x - c) / w) ** 2)


def sphere(p, c, r):
    return np.linalg.norm(p - A(*c), axis=-1) - r


def ellipsoid(p, c, r):
    q = p - A(*c)
    k0 = np.linalg.norm(q / A(*r), axis=-1)
    k1 = np.linalg.norm(q / (A(*r) ** 2), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def cone(p, a, b, ra, rb):
    """A capsule whose radius changes from ra to rb. Also returns how far along we are."""
    a, b = A(*a), A(*b)
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    d = np.linalg.norm(p - a - t[..., None] * ab, axis=-1)
    return d - (ra + (rb - ra) * t)


def mirror(p):
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    return q


def _hash(ix, iy, iz, seed):
    n = (ix * 374761393 + iy * 668265263 + iz * 1274126177 + seed * 974711) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.0


def noise(p, freq, seed=0):
    """Smooth 3D noise in -1..1. freq can differ per axis, which gives streaks and strands."""
    q = p * np.asarray(freq, np.float32)
    i = np.floor(q)
    f = (q - i).astype(np.float32)
    f = f * f * (3 - 2 * f)
    i = i.astype(np.int64)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2])
                out = out + w * _hash(i[..., 0] + dx, i[..., 1] + dy, i[..., 2] + dz, seed)
    return (out * 2 - 1).astype(np.float32)


def fbm(p, freq, seed=0, octaves=3):
    f = np.asarray(freq, np.float32)
    s, a, t = 0, 1.0, 0
    for o in range(octaves):
        s = s + a * noise(p, f * 2 ** o, seed + o * 17)
        t += a
        a *= 0.5
    return s / t


def lin(h):
    """0xRRGGBB as 0..1 sRGB."""
    return A(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255)


# ── The person ───────────────────────────────────────────────
SHOULDER, ELBOW, WRIST = (0.180, -0.012, 1.398), (0.238, -0.022, 1.125), (0.264, 0.022, 0.890)
HIP, KNEE, ANKLE = (0.088, 0.0, 0.915), (0.096, 0.008, 0.505), (0.100, -0.022, 0.095)
EYE = (0.0315, 0.0755, 1.687)


class Person:
    def __init__(self, look):
        g = look.get
        self.look = look
        self.fem = 1.0 if g('fem') else 0.0
        self.girth = g('girth', 0.0)            # metres added round the middle
        self.age = g('age', 0.3)                # 0 smooth .. 1 deeply lined
        self.seed = sum(map(ord, look['name']))
        self.jacket = bool(g('jacket'))
        rng = np.random.RandomState(self.seed)
        # Everyone's face is a little different.
        self.jaw = g('jaw', rng.uniform(-0.004, 0.004) - 0.005 * self.fem)
        self.nose = g('nose', rng.uniform(-0.003, 0.004) - 0.002 * self.fem)
        self.cheek = rng.uniform(-0.002, 0.003)
        self.hair = g('hair')
        self.style = g('style', 'short')
        self.hat = g('hat')
        self.hat_kind = g('hat_kind', 'cap')

    # ── Head ──
    def skull(self, p):
        m = mirror(p)
        j, n, fem = self.jaw, self.nose, self.fem
        d = ellipsoid(p, (0, -0.014, 1.712), (0.0765, 0.099, 0.089))
        d = smin(d, ellipsoid(p, (0, 0.026, 1.652), (0.0585, 0.063, 0.082)), 0.03)
        d = smin(d, cone(m, (0.052 + j, -0.004, 1.632), (0.016, 0.071, 1.586), 0.016, 0.015), 0.030)
        d = smin(d, sphere(p, (0, 0.0765, 1.584), 0.0165 + j * 0.4), 0.022)
        d = smin(d, sphere(m, (0.046, 0.055, 1.661), 0.020 + self.cheek), 0.026)
        d = smin(d, cone(m, (0.012, 0.0845, 1.704), (0.043, 0.071, 1.706), 0.0085 - 0.002 * fem, 0.008), 0.018)
        d = smax(d, -ellipsoid(m, (0.0325, 0.0965, 1.687), (0.0175, 0.0150, 0.0115)), 0.014)      # sockets
        # Nose
        d = smin(d, cone(p, (0, 0.0845, 1.697), (0, 0.1055 + n, 1.655), 0.0062, 0.0085), 0.013)
        d = smin(d, sphere(p, (0, 0.1065 + n, 1.6515), 0.0105 - 0.001 * fem), 0.008)
        d = smin(d, ellipsoid(m, (0.0125, 0.0955, 1.6495), (0.0075, 0.0105, 0.0075)), 0.010)
        d = smax(d, -ellipsoid(m, (0.0068, 0.1015, 1.6425), (0.0036, 0.0060, 0.0045)), 0.003)
        # Mouth: a muzzle, two lips and the line between them
        d = smin(d, ellipsoid(p, (0, 0.074, 1.617), (0.031, 0.0185, 0.0235)), 0.016)
        d = smin(d, cone(m, (0.0045, 0.0915, 1.6215), (0.0215, 0.0835, 1.6165), 0.0042, 0.0020), 0.006)
        d = smin(d, cone(m, (0.0, 0.0915, 1.6100), (0.0180, 0.0840, 1.6140), 0.0052 + 0.0008 * fem, 0.0022), 0.006)
        d = smax(d, -cone(m, (0.0, 0.0985, 1.6162), (0.0245, 0.0850, 1.6158), 0.0013, 0.0011), 0.004)
        d = smax(d, -cone(p, (0, 0.0965, 1.632), (0, 0.0995, 1.6265), 0.0030, 0.0030), 0.005)     # philtrum
        d = smax(d, -cone(m, (0, 0.0905, 1.5985), (0.012, 0.0860, 1.5995), 0.0030, 0.0020), 0.012)  # under the lip
        if self.age > 0.35:   # nose-to-mouth lines
            d = smax(d, -cone(m, (0.0205, 0.0870, 1.6440), (0.0320, 0.0760, 1.6150), 0.0022, 0.0018) - 0.0008 * self.age, 0.007)
        # Eyes: a ball behind two lids
        ball = sphere(m, EYE, 0.0122)
        lid = sphere(m, EYE, 0.0139)
        ex = m[..., 0] - EYE[0]
        up = EYE[2] + 0.0050 - 52 * ex * ex + 0.03 * ex
        lo = EYE[2] - 0.0050 + 40 * ex * ex + 0.03 * ex
        upper = smax(lid, up - p[..., 2], 0.0015)
        lower = smax(lid, p[..., 2] - lo, 0.0015)
        d = smin(d, upper, 0.004)
        d = smin(d, lower, 0.005)
        self._ball = ball
        # Ears
        ear = ellipsoid(m, (0.0785, -0.010, 1.673), (0.0085, 0.0185, 0.0315))
        ear = smax(ear, -ellipsoid(m, (0.0885, -0.006, 1.676), (0.0070, 0.0110, 0.0200)), 0.005)
        ear = smax(ear, -(m[..., 0] - 0.066), 0.004)
        d = smin(d, ear, 0.008)
        return d

    def neck(self, p):
        r = 0.054 - 0.009 * self.fem + self.girth * 0.12
        d = cone(p, (0, -0.030, 1.455), (0, -0.014, 1.63), r + 0.006, r - 0.002)
        m = mirror(p)
        d = smin(d, cone(m, (0.058, -0.02, 1.625), (0.016, 0.030, 1.480), 0.010, 0.009), 0.022)
        if not self.fem:
            d = smin(d, sphere(p, (0, 0.036, 1.548), 0.009), 0.018)
        return d

    def hair_field(self, p):
        """Hair, as a volume laid over the skull."""
        if not self.hair:
            return np.full(p.shape[:-1], 9.0, np.float32)
        m = mirror(p)
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        s = self.style
        thick = {'short': 0.011, 'neat': 0.012, 'balding': 0.007, 'bob': 0.018, 'bun': 0.010, 'long': 0.017, 'curly': 0.030, 'crop': 0.006}[s]
        cran = ellipsoid(p, (0, -0.016, 1.714), (0.0765 + thick, 0.099 + thick, 0.089 + thick))
        # The hairline: high on the forehead, down past the temples, round the ears, across the nape.
        front = 1.7585 - 1.2 * x * x + 0.0035 * noise(p, (150, 1, 1), self.seed + 2)
        if s in ('neat', 'short', 'crop'):      # higher at the temples than over the nose
            front = 1.7600 + 0.0075 * bump(np.abs(x), 0.044, 0.016) - 0.0022 * bump(x, 0, 0.018) + 0.0025 * noise(p, (260, 1, 1), self.seed + 2)
        line = np.where(y > 0.035, front + 0.012 * (s == 'neat') * (x > 0), 0)
        nape = {'bob': 1.590, 'long': 1.50}.get(s, 1.628)
        side = 1.668 + 0.02 * step(-0.02, 0.03, y)
        low = np.where(y > -0.030, side, nape + (side - nape) * step(-0.055, -0.030, y))
        t = step(0.020, 0.052, y)
        line = low * (1 - t) + np.where(line == 0, front, line) * t
        d = smax(cran, line - z, 0.010)
        if s in ('short', 'neat', 'curly', 'crop'):
            # A bit more on top than at the sides, and a parting or a sweep at the front.
            top = ellipsoid(p, (0, 0.004, 1.752), (0.066, 0.088, 0.058 + thick * 0.9))
            d = smin(d, smax(top, (front - 0.002) - z, 0.012), 0.016)
        if s in ('neat', 'short'):              # swept up and across, off the forehead
            d = smin(d, smax(cone(p, (-0.030, 0.050, 1.792), (0.040, 0.040, 1.786), 0.022, 0.018), front - z, 0.010), 0.034)
        if s == 'neat':
            d = smax(d, -cone(p, (-0.038, 0.07, 1.818), (-0.040, -0.05, 1.822), 0.0045, 0.004), 0.008)
        if s == 'balding':
            d = smax(d, -ellipsoid(p, (0, 0.035, 1.80), (0.058, 0.088, 0.062)), 0.014)
        if s in ('bob', 'long'):
            z1 = 1.585 if s == 'bob' else 1.475
            curtain = cone(m, (0.074, -0.030, 1.72), (0.078 - 0.012 * (s == 'long'), -0.032, z1), 0.024, 0.021)
            back = cone(p, (0, -0.070, 1.70), (0, -0.066, z1 - 0.01), 0.048, 0.044)
            d = smin(d, smin(curtain, back, 0.05), 0.02)
            fringe = ellipsoid(p, (0.012, 0.050, 1.757), (0.064, 0.042, 0.026))
            d = smin(d, fringe, 0.018)
        if s == 'bun':
            d = smin(d, sphere(p, (0, -0.108, 1.768), 0.036), 0.012)
        lock = noise(p, (90, 90, 22), self.seed) if s != 'curly' else noise(p, 95, self.seed) * 1.8
        return d - 0.0026 * lock - 0.0012 * noise(p, (260, 260, 50) if s != 'curly' else 200, self.seed + 1)

    def beard_field(self, p):
        if not self.look.get('beard'):
            return np.full(p.shape[:-1], 9.0, np.float32)
        m = mirror(p)
        full = cone(m, (0.055, 0.010, 1.640), (0.020, 0.066, 1.585), 0.020, 0.024)
        full = smin(full, ellipsoid(p, (0, 0.062, 1.577), (0.036, 0.032, 0.036)), 0.02)
        full = smax(full, -ellipsoid(p, (0, 0.105, 1.616), (0.026, 0.030, 0.0125)), 0.008)
        tash = cone(m, (0.004, 0.0935, 1.6290), (0.030, 0.0790, 1.6150), 0.0068, 0.0050)
        return smin(full, tash, 0.006) - 0.0022 * noise(p, (170, 170, 60), self.seed + 5)

    def hat_field(self, p):
        if not self.hat:
            return np.full(p.shape[:-1], 9.0, np.float32)
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        k = self.hat_kind
        shell = ellipsoid(p, (0, -0.012, 1.742), (0.094, 0.117, 0.082 if k == 'cap' else 0.092))
        d = smax(shell, 1.744 - z, 0.004)
        if k == 'hard':
            brim = smax(ellipsoid(p, (0, 0.006, 1.748), (0.112, 0.146, 0.030)), np.abs(z - 1.748) - 0.005, 0.004)
            ridge = smax(ellipsoid(p, (0, -0.012, 1.746), (0.012, 0.122, 0.098)), 1.75 - z, 0.004)
            d = smin(smin(d, brim, 0.012), ridge, 0.010)
        elif k == 'captain':
            band = smax(np.sqrt((x / 0.092) ** 2 + ((y + 0.012) / 0.114) ** 2) * 0.1 - 0.1, np.abs(z - 1.752) - 0.020, 0.004)
            crown = ellipsoid(p, (0, 0.000, 1.797), (0.122, 0.142, 0.026))
            peak = self._peak(p, 1.738, 0.056)
            d = smin(smin(band, crown, 0.018), peak, 0.004)
        else:
            d = smin(d, self._peak(p, 1.752, 0.075), 0.008)
            d = smin(d, sphere(p, (0, -0.012, 1.826), 0.007), 0.004)
        return d

    def _peak(self, p, z0, reach):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        disc = np.sqrt((x / 0.088) ** 2 + ((y - 0.075) / (reach + 0.018)) ** 2) * 0.09 - 0.09
        zz = z0 - 5.0 * x * x - 0.22 * (y - 0.09)
        return smax(smax(disc, np.abs(z - zz) - 0.0032, 0.003), 0.055 - y, 0.004)

    # ── Body and clothes ──
    def torso(self, p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        g, f = self.girth, self.fem
        zs = [0.80, 0.87, 0.95, 1.03, 1.12, 1.22, 1.32, 1.385, 1.44, 1.50]
        rx = np.array([0.150, 0.170, 0.176, 0.160, 0.152, 0.164, 0.174, 0.160, 0.112, 0.064]) + g * np.array([.3, .6, .9, 1, 1, .8, .5, .3, .1, 0])
        ry = np.array([0.105, 0.116, 0.116, 0.108, 0.106, 0.114, 0.119, 0.108, 0.080, 0.058]) + g * np.array([.3, .6, 1.2, 1.6, 1.7, 1.3, .7, .4, .1, 0])
        cy = np.array([-0.006, -0.008, -0.004, 0.004, 0.004, 0.000, -0.006, -0.014, -0.024, -0.030]) + g * np.array([0, .2, .7, 1, 1, .6, .2, 0, 0, 0])
        if f:
            rx += np.array([0.000, 0.002, 0.000, -0.014, -0.020, -0.018, -0.018, -0.016, -0.006, -0.006])
            ry += np.array([0.004, 0.006, 0.0, -0.010, -0.012, -0.010, -0.010, -0.006, 0, 0])
        if self.jacket:
            rx += 0.010 + 0.004 * np.array([1, 1, 1, 1, .5, 0, 0, 0, 0, 0]); ry += 0.012
        X, Y, C = (np.interp(z, zs, v).astype(np.float32) for v in (rx, ry, cy))
        e = 2.35
        k = ((np.abs(x) / X) ** e + (np.abs(y - C) / Y) ** e) ** (1 / e)
        d = (k - 1) * np.minimum(X, Y) * 0.96
        d = smax(d, z - 1.50, 0.02)
        d = smax(d, 0.80 - z, 0.03)
        m = mirror(p)
        sh = SHOULDER[0] - 0.016 * f
        d = smin(d, cone(m, (0.030, -0.030, 1.492), (sh - 0.015, -0.016, 1.405), 0.036, 0.040), 0.06)
        if f:
            d = smin(d, ellipsoid(m, (0.068, 0.062, 1.285), (0.062, 0.058, 0.060)), 0.05)
        d = smin(d, ellipsoid(m, (0.072, -0.070, 0.895), (0.074 - 0.006 * self.jacket, 0.058, 0.080)), 0.05)   # seat
        return d

    def arm(self, p):
        m = mirror(p)
        o = 0.009 if self.jacket else 0.0
        o -= 0.006 * self.fem
        s = (SHOULDER[0] - 0.016 * self.fem, *SHOULDER[1:])
        d = cone(m, s, ELBOW, 0.055 + o, 0.044 + o)
        w = tuple(np.array(ELBOW) + (np.array(WRIST) - np.array(ELBOW)) * (0.90 if self.jacket else 0.96))
        d = smin(d, cone(m, ELBOW, w, 0.044 + o, 0.033 + o), 0.02)
        a, b = A(*ELBOW), A(*WRIST)
        t = ((m - a) @ (b - a)) / ((b - a) @ (b - a))
        return smax(d, (t - (0.93 if self.jacket else 0.985)) * 0.24, 0.006)

    def cuff(self, p):
        """The shirt cuff showing below a jacket sleeve, or a buttoned cuff."""
        m = mirror(p)
        a, b = A(*ELBOW), A(*WRIST)
        t = ((m - a) @ (b - a)) / ((b - a) @ (b - a))
        d = cone(m, ELBOW, WRIST, 0.042 - 0.005 * self.fem, 0.0345 - 0.004 * self.fem)
        return smax(d, np.abs(t - 0.95) * 0.24 - 0.018, 0.004)

    def hand(self, p):
        m = mirror(p)
        s = 1 - 0.10 * self.fem
        W = A(*WRIST)
        q = (m - W) / s
        q0 = q
        d = cone(q, (-0.008, -0.022, 0.10), (0.002, 0.002, -0.010), 0.030, 0.0235)              # forearm and wrist
        # Palm: flat, facing the thigh (thin in x, wide in y)
        c = q - A(0.004, 0.010, -0.052)
        pal = np.linalg.norm(np.maximum(np.abs(c) - A(0.0055, 0.0285, 0.034), 0), axis=-1) - 0.0095
        d = smin(d, pal, 0.022)
        d = smin(d, cone(q, (-0.004, 0.030, -0.022), (-0.012, 0.040, -0.052), 0.0125, 0.0115), 0.016)
        for y0, L, r in ((0.0345, 0.070, 0.0088), (0.0145, 0.079, 0.0091), (-0.0055, 0.073, 0.0087), (-0.0245, 0.057, 0.0077)):
            a = (0.004, y0, -0.088)
            b = (-0.002, y0 * 1.04, -0.088 - L * 0.48)
            e = (-0.019, y0 * 1.02, -0.088 - L * 0.95)
            fin = smin(cone(q, a, b, r, r * 0.93), cone(q, b, e, r * 0.93, r * 0.78), 0.004)
            d = smin(d, fin, 0.006)
        th = smin(cone(q, (-0.012, 0.038, -0.045), (-0.020, 0.054, -0.076), 0.0110, 0.0098), cone(q, (-0.020, 0.054, -0.076), (-0.024, 0.056, -0.102), 0.0098, 0.0080), 0.004)
        d = smin(d, th, 0.010)
        return d * s

    def leg(self, p):
        m = mirror(p)
        f = self.fem
        d = cone(m, HIP, KNEE, 0.090 + 0.3 * self.girth, 0.063 - 0.004 * f)
        d = smin(d, cone(m, KNEE, (0.099, -0.012, 0.09), 0.063 - 0.004 * f, 0.056 - 0.005 * f), 0.03)
        d = smin(d, ellipsoid(m, (0.098, -0.028, 0.36), (0.050, 0.050, 0.12)), 0.03)
        # The hem falls lower at the back than over the laces.
        return smax(d, (0.062 + 0.10 * np.maximum(p[..., 1] + 0.01, 0)) - p[..., 2], 0.006)

    def shoe(self, p):
        m = mirror(p)
        z = p[..., 2]
        d = ellipsoid(m, (0.101, -0.038, 0.048), (0.038, 0.050, 0.052))
        d = smin(d, cone(m, (0.102, -0.02, 0.058), (0.108, 0.095, 0.034), 0.038, 0.030), 0.03)
        d = smin(d, ellipsoid(m, (0.110, 0.122, 0.028), (0.043, 0.062, 0.032)), 0.03)
        d = smin(d, cone(m, (0.100, -0.025, 0.06), (0.100, -0.024, 0.13), 0.040, 0.038), 0.02)
        welt = smax(d - 0.0045, z - 0.020, 0.003)
        return smax(np.minimum(d, welt), 0.001 - z, 0.003)

    def collar(self, p):
        """A turned-down shirt collar, or a ribbed neckband on plain tops. It lies on whatever is underneath."""
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        base = smin(self.torso(p), self.neck(p), 0.035)
        r = np.sqrt(x ** 2 + (y + 0.022) ** 2)
        rad = 0.060 - 0.008 * self.fem + self.girth * 0.12
        top = 1.523 - 0.34 * (y + 0.022)                       # higher at the back than under the chin
        away = (r - rad) + (top - z)                          # how far out from the top edge we are
        if self.look.get('collar') or self.look.get('tie'):
            front = step(0.01, 0.045, y)
            pts = 0.040 * step(0.030, 0.004, np.abs(np.abs(x) - 0.046)) * front
            open_ = 0.003 + 0.62 * np.maximum(top - 0.006 - z, 0) * front
            o = 0.007 * self.jacket * step(1.500, 1.480, z)
            d = smax(np.abs(base - 0.0085 - o) - 0.0066 , away - 0.052 - pts, 0.004)
            d = smax(d, z - top, 0.006)
            return np.where(y > 0, smax(d, open_ - np.abs(x), 0.004), d)
        d = smax(np.abs(base - 0.005) - 0.0070, away - 0.030, 0.006)
        return smax(d, z - top + 0.004, 0.007)

    def tie_field(self, p):
        if not self.look.get('tie'):
            return np.full(p.shape[:-1], 9.0, np.float32)
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        t = self.torso(p)
        half = 0.010 + 0.013 * step(1.43, 1.06, z) * self.look.get('tie_wide', 0.6)
        half = np.where(z < 1.055, np.maximum(half - (1.055 - z) * 0.7, 0.0), half)
        end = 1.09 if self.jacket else 1.022
        blade = smax(smax(np.abs(t - 0.006) - 0.0075, np.abs(x) - half, 0.003), smax(end - z, z - 1.462, 0.003), 0.003)
        blade = np.where(y > 0, blade, 9.0)
        knot = ellipsoid(p, (0, 0.056, 1.470), (0.0145, 0.012, 0.0155))
        return smin(blade, knot, 0.006)

    def apron_field(self, p):
        if not self.look.get('apron'):
            return np.full(p.shape[:-1], 9.0, np.float32)
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        t = self.torso(p)
        rx, ry = 0.179 + self.girth, 0.142 + self.girth * 1.4 - 0.008 * self.fem
        skirt = (np.sqrt((x / rx) ** 2 + (y / ry) ** 2) - 1) * ry + 0.006 * np.sin(x * 62)
        body = np.where(z > 0.99, t, smin(t, skirt, 0.04))
        shell = np.abs(body - 0.007) - 0.0065
        wide = np.where(z > 1.03, 0.105 + 0.03 * step(1.30, 1.05, z), 0.30)
        d = smax(shell, np.abs(x) - wide, 0.005)
        d = smax(d, smax(0.66 - z, z - 1.335, 0.005), 0.005)
        d = smax(d, 0.0 - y - 0.03 * (z < 1.03), 0.005)
        ties = smax(np.abs(t - 0.004) - 0.005, np.abs(z - 1.015) - 0.013, 0.004)
        strap = smax(np.abs(t - 0.004) - 0.005, np.abs(np.abs(x) - 0.085) - 0.011, 0.004)
        strap = np.where(z > 1.30, strap, 9.0)
        return np.minimum(np.minimum(d, ties), strap)

    # ── Folds of cloth ──
    def folds(self, p, limb):
        """How far cloth stands out from the body here. limb: 0 torso, 1 arm, 2 leg."""
        z, y = p[..., 2], p[..., 1]
        s = self.seed
        if limb == 1:
            k = 0.35 + 1.0 * bump(z, 1.135, 0.075) + 0.7 * bump(z, 1.37, 0.06) + 0.7 * bump(z, 0.95, 0.05)
            q = p.copy(); q[..., 2] += 0.9 * q[..., 0] * np.sign(p[..., 0]) + 0.9 * y
            n = noise(q, (10, 10, 24), s)
        elif limb == 2:
            k = 0.35 + 0.9 * bump(z, 0.50, 0.08) + 0.9 * bump(z, 0.86, 0.07) + 1.3 * bump(z, 0.11, 0.05)
            q = p.copy(); q[..., 2] += 0.9 * y + 0.5 * np.abs(p[..., 0])
            n = noise(q, (8, 8, 18), s + 3)
        else:
            k = 0.30 + 1.0 * bump(z, 1.02, 0.06) + 0.5 * bump(z, 1.36, 0.05)
            q = p.copy(); q[..., 2] += 0.6 * np.abs(q[..., 0])
            n = noise(q, (11, 11, 22), s + 7)
        r = 1 - np.abs(n) * 2                      # ridged: soft valleys, sharper crests
        n2 = 1 - 2 * np.abs(noise(q, (19, 19, 58), s + 40 + limb))
        return k * (0.0034 if not (self.jacket and limb != 2) else 0.0024) * (r + 0.55 * n2)

    # ── All of it ──
    PARTS = ['skin', 'eye', 'hair', 'beard', 'hat', 'neck', 'top', 'sleeve', 'cuff', 'hand', 'trousers', 'leg', 'shoe', 'collar', 'tie', 'apron']

    def parts(self, p, only=None):
        """Distance to each part, as {name: array}."""
        out = {}
        z = p[..., 2]
        head = only != 'body'
        body = only != 'head'
        if head:
            sk = smin(self.skull(p), self.neck(p), 0.020)
            out['skin'] = sk
            out['eye'] = self._ball
            out['hair'] = np.where(self.hat_cover(p), 9.0, self.hair_field(p)) if self.hat else self.hair_field(p)
            out['beard'] = self.beard_field(p)
            out['hat'] = self.hat_field(p)
        if body:
            if not head:
                out['neck'] = self.neck(p) + 0.004    # hidden: the head brings its own neck
            t = self.torso(p)
            hem = (0.835 if self.jacket else 0.985)
            top = smax(t - self.folds(p, 0), hem - z, 0.004)
            if self.jacket:   # open in a V over the shirt, with a slit down to the button
                v = np.abs(p[..., 0]) - np.interp(z, [0.80, 0.98, 1.12, 1.47], [0.030, 0.002, 0.004, 0.060]).astype(np.float32)
                out['shirt'] = np.where((p[..., 1] > 0) & (z > 1.0), t + 0.011, 9.0)
                top = np.where(p[..., 1] > 0, smax(top, -v, 0.004), top)
            out['top'] = top
            out['sleeve'] = self.arm(p) - self.folds(p, 1)
            # Sleeves melt into the shoulder, but not into the ribs.
            sh = step(1.33, 1.42, z)
            j = smin(out['top'], out['sleeve'], 0.03)
            out['top'] = np.where(sh > 0, out['top'] * (1 - sh) + np.minimum(j, out['top']) * sh, out['top'])
            out['cuff'] = self.cuff(p)
            out['hand'] = self.hand(p)
            trs = smax(t + 0.002 + 0.008 * self.jacket, z - 1.005, 0.004)
            leg = self.leg(p) - self.folds(p, 2)
            out['trousers'] = np.where(z < 1.0, smin(trs, leg, 0.035 * step(0.74, 0.86, z) + 0.002), trs)
            belt = smax(np.abs(t - 0.003 + 0.010 * self.jacket) - 0.0075, np.abs(z - 0.988) - 0.017, 0.003)
            if not self.jacket:
                out['belt'] = belt
            out['shoe'] = self.shoe(p)
            out['collar'] = self.collar(p)
            out['tie'] = self.tie_field(p)
            out['apron'] = self.apron_field(p)
            # Keep a sliver of air between the arms and the ribs, so an arm can lift away cleanly.
            armour = np.minimum(np.minimum(out['sleeve'], out['hand']), out['cuff'])
            air = np.where(z < 1.30, 0.011 - armour, -9.0)
            for k in ('top', 'trousers', 'apron', 'belt'):
                if k in out:
                    out[k] = np.maximum(out[k], air)
        return out

    def hat_cover(self, p):
        return p[..., 2] > (1.765 if self.hat_kind != 'captain' else 1.745)

    def field(self, p, only=None):
        d = None
        for v in self.parts(p, only).values():
            d = v if d is None else np.minimum(d, v)
        return d

    # ── Paint ──
    def paint(self, p, only):
        """Colour (sRGB 0..1), roughness, metalness and a fine relief height for each point."""
        L = self.look
        s = self.seed
        parts = self.parts(p, only)
        names = list(parts)
        which = np.argmin(np.stack([parts[n] for n in names]), 0)
        n = len(p)
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        ax = np.abs(x)
        col = np.zeros((n, 3), np.float32)
        rough = np.full(n, 0.8, np.float32)
        metal = np.zeros(n, np.float32)
        h = np.zeros(n, np.float32)
        is_ = lambda *k: np.isin(which, [names.index(q) for q in k if q in names])
        mix = lambda c, d, t: c + (d - c) * t[:, None]

        # Skin
        k = is_('skin', 'neck', 'hand')
        if k.any():
            q = p[k]; X, Y, Z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
            base = lin(L['skin'])
            c = np.repeat(base[None], len(q), 0)
            c = c * (1 + 0.05 * fbm(q, 60, s)[:, None] + 0.03 * noise(q, 420, s + 1)[:, None])
            warm = base * A(1.02, 0.74, 0.70)
            blush = 0.55 * np.exp(-(((X - 0.046) / 0.018) ** 2 + ((Z - 1.655) / 0.016) ** 2)) * (Y > 0.03)
            blush += 0.55 * np.exp(-((X / 0.014) ** 2 + ((Z - 1.650) / 0.012) ** 2)) * (Y > 0.09)
            blush += 0.5 * (X > 0.076) * (Z > 1.6)
            blush += 0.45 * bump(Z, 0.805, 0.010) * (X > 0.2) + 0.35 * step(0.775, 0.735, Z) * (X > 0.2)
            c = mix(c, warm, np.clip(blush * (0.7 + 0.3 * noise(q, 90, s + 2)), 0, 1))
            # Around the eyes
            ed = np.sqrt((X - EYE[0]) ** 2 + ((Z - EYE[2]) * 1.35) ** 2)
            c = mix(c, base * A(0.72, 0.60, 0.60), 0.50 * step(0.026, 0.012, ed) * (Y > 0.05))
            # Lips
            lipz = 1.6155 + 0.02 * X
            lip = step(0.0245, 0.019, X) * step(0.0125 - 0.24 * X, 0.0085 - 0.24 * X, np.abs(Z - lipz)) * (Y > 0.075)
            lipc = base * (A(0.80, 0.48, 0.46) if not self.fem else A(0.86, 0.42, 0.42))
            c = mix(c, lipc, 0.85 * lip)
            c = mix(c, base * 0.28, 0.9 * step(0.0024, 0.0008, np.abs(Z - 1.6160)) * step(0.026, 0.022, X) * (Y > 0.075))
            c = mix(c, base * 0.25, step(0.0050, 0.0030, np.sqrt((X - 0.0068) ** 2 + (Z - 1.6430) ** 2)) * (Y > 0.092))
            # Lash line and brows
            ex = X - EYE[0]
            up = EYE[2] + 0.0050 - 52 * ex * ex + 0.03 * ex
            lash = step(0.0022, 0.0008, np.abs(Z - up)) * step(0.0150, 0.0125, np.abs(ex)) * (Y > 0.06)
            c = mix(c, A(0.07, 0.05, 0.04), (0.75 + 0.2 * self.fem) * lash)
            hc = lin(L.get('hair') or L.get('beard') or 0x3a2a20)
            grey = hc.min() > 0.5
            bz = 1.7065 + 0.0035 * np.sin(np.clip((X - 0.012) / 0.036, 0, 1) * 2.4)
            thick = (0.0048 - 0.0016 * self.fem) * (1 - 0.6 * step(0.030, 0.050, X))
            brow = step(thick, thick * 0.35, np.abs(Z - bz)) * step(0.0105, 0.0150, X) * step(0.052, 0.046, X) * (Y > 0.04)
            brow *= 0.75 + 0.35 * noise(q, (520, 200, 260), s + 9)
            c = mix(c, hc * (0.75 if grey else 0.6), np.clip(brow * 1.35, 0, 1) * 0.95)
            if L.get('stubble', 0) and not self.fem:
                jawz = step(1.638, 1.618, Z + 0.10 * np.maximum(0.05 - Y, 0)) * step(1.545, 1.575, Z) * (Y > -0.01)
                jawz *= 1 - lip
                c = mix(c, hc * 0.7 + base * 0.15, L['stubble'] * jawz * (0.65 + 0.35 * noise(q, 700, s + 4)))
            # A close-cropped scalp under the hairline
            r = 0.50 + 0.07 * noise(q, 240, s + 3) - 0.10 * np.exp(-((X / 0.02) ** 2)) * (Z > 1.62) * (Y > 0.05)
            r = r - 0.06 * lip
            hh = 0.00016 * noise(q, 900, s + 6) + 0.00022 * noise(q, 380, s + 8)
            hh = hh + self.age * 0.0007 * (1 - np.abs(noise(q, (14, 14, 230), s + 11))) * step(1.722, 1.732, Z) * (Y > 0.03)
            crow = np.exp(-(((X - 0.056) / 0.010) ** 2 + ((Z - 1.686) / 0.012) ** 2))
            hh = hh + self.age * 0.0009 * crow * np.sin((Z - 1.686) * 1500 * (1 + (X - 0.056) * 12))
            nail = (X > 0.2) * step(0.752, 0.744, Z)
            c = mix(c, base * A(1.08, 0.92, 0.88) + 0.04, 0.35 * nail)
            col[k], rough[k], h[k] = c, r, hh

        # Eyes: a slightly off-white ball, an iris with fibres, a pupil
        k = is_('eye')
        if k.any():
            q = mirror(p[k])
            dx, dz = q[:, 0] - EYE[0], q[:, 2] - EYE[2] + 0.0004
            r = np.sqrt(dx * dx + dz * dz)
            c = np.repeat(A(0.86, 0.83, 0.80)[None], len(q), 0)
            c = mix(c, A(0.78, 0.55, 0.50), 0.35 * step(0.008, 0.012, np.abs(dx)))
            iris = lin(L.get('eyes', 0x5a4028))
            ang = np.arctan2(dz, dx)
            fib = 0.85 + 0.3 * np.sin(ang * 23 + np.sin(ang * 7) * 2) * step(0.002, 0.005, r)
            c = mix(c, iris * 0.35, step(0.0067, 0.0060, r))
            c = np.where((r < 0.0058)[:, None], iris[None] * fib[:, None] * (0.75 + 60 * r)[:, None], c)
            c = mix(c, A(0.015, 0.015, 0.018), step(0.0030, 0.0025, r))
            c = c * (1 - 0.45 * step(0.0010, 0.0055, q[:, 2] - EYE[2]))[:, None]      # the lid's shadow
            glint = step(0.0013, 0.0008, np.sqrt((dx + 0.0022) ** 2 + (dz - 0.0024) ** 2))
            c = mix(c, A(1, 1, 1), 0.85 * glint)
            col[k], rough[k] = c, 0.12

        # Hair and beard: fine strands
        for part, key in (('hair', 'hair'), ('beard', 'beard')):
            k = is_(part)
            if not k.any():
                continue
            q = p[k]
            curl = part == 'hair' and self.style == 'curly'
            top = step(1.76, 1.79, q[:, 2]) if part == 'hair' else np.zeros(len(q), np.float32)
            st = noise(q, (420, 420, 34) if not curl else 260, s + 21) * (1 - top) + noise(q, (420, 40, 420) if not curl else 260, s + 22) * top
            st2 = noise(q, (170, 170, 16), s + 23) * (1 - top) + noise(q, (170, 18, 170), s + 24) * top
            c = lin(L[key])[None] * (0.76 + 0.42 * st + 0.34 * st2)[:, None]
            col[k], rough[k] = np.clip(c, 0.01, 1), 0.66 + 0.14 * st
            h[k] = 0.0009 * st + 0.0014 * st2

        # Hats
        k = is_('hat')
        if k.any():
            q = p[k]
            c = np.repeat(lin(self.hat)[None], len(q), 0) * (1 + 0.04 * fbm(q, 60, s))[:, None]
            r = np.full(len(q), 0.34 if self.hat_kind == 'hard' else 0.85, np.float32)
            if self.hat_kind == 'captain':
                dark = q[:, 2] < 1.776
                c = np.where(dark[:, None], lin(0x141a24)[None], c)
                pk = (q[:, 2] < 1.742) & (q[:, 1] > 0.09)
                r = np.where(pk, 0.18, r)
                cord = np.abs(q[:, 2] - 1.741) < 0.004
                badge = np.sqrt(q[:, 0] ** 2 + (q[:, 2] - 1.760) ** 2) < 0.013
                gold = (cord | badge) & (q[:, 1] > 0.05)
                c = np.where(gold[:, None], lin(0xc9a04a)[None], c)
                r = np.where(gold, 0.35, r)
                metal[k] = gold * 0.8
            elif self.hat_kind == 'cap':
                h[k] = 0.0006 * noise(q, 700, s) - 0.0010 * step(0.003, 0.001, np.abs(q[:, 0])) * (q[:, 2] > 1.76)
            col[k], rough[k] = c, r

        # Cloth
        def cloth(part, rgb, r=0.86, weave=1.0, fade=0.06):
            k = is_(part)
            if not k.any():
                return
            q = p[k]
            c = np.repeat(lin(rgb)[None], len(q), 0)
            c = c * (1 + fade * fbm(q, 14, s + 31) + 0.05 * weave * noise(q, 560, s + 32))[:, None]
            col[k], rough[k] = c, r
            h[k] = 0.00030 * weave * noise(q, 620, s + 33) + 0.0022 * (1 - 2 * np.abs(noise(q + 0.03 * noise(q, 9, s + 35)[:, None], (15, 15, 44), s + 34)))

        top = L['top']
        shirt = L.get('collar') or (0xe9e6df if self.jacket else top)
        cloth('top', top)
        cloth('sleeve', top)
        cloth('shirt', shirt, 0.8, 0.6)
        cloth('collar', shirt if L.get('collar') else top, 0.8, 0.6)
        cloth('cuff', shirt if self.jacket else top, 0.8, 0.6)
        cloth('trousers', L.get('trousers', 0x2b3446), 0.88)
        cloth('apron', L.get('apron') or 0, 0.9, 1.6)
        k = is_('top')
        if k.any() and not self.jacket:
            q = p[k]; X, Z = q[:, 0], q[:, 2]
            fr = q[:, 1] > 0.03
            if L.get('collar') or L.get('tie'):     # a placket and buttons
                h[k] += np.where(fr, -0.0011 * step(0.0022, 0.0008, np.abs(np.abs(X) - 0.016)), 0)
                bz = (Z - 1.03) / 0.085
                b = np.sqrt(X ** 2 + ((bz - np.round(bz)) * 0.085) ** 2)
                on = fr & (b < 0.0055)
                col[k] = np.where(on[:, None], np.clip(lin(top) * 0.5 + 0.35, 0, 1)[None], col[k])
                h[k] += np.where(on, 0.0014, 0)
                # A chest pocket on the left
                pk = np.maximum(np.abs(X - 0.082) - 0.040, np.abs(Z - 1.285) - 0.046)
                h[k] += np.where(fr, 0.0011 * step(0.0015, -0.0010, pk) - 0.0009 * step(0.0020, 0.0006, np.abs(pk + 0.005)), 0)
            else:                                    # a knitted jumper with ribbing at the hem
                rib = np.sin(np.arctan2(X, q[:, 1]) * 105) * (Z < 1.03)
                h[k] += 0.0010 * rib + 0.0006 * np.sin(np.arctan2(X, q[:, 1]) * 190) * np.sin(Z * 900)
                rough[k] = 0.95
        if k.any() and self.jacket:                  # lapels, a button and pocket flaps
            q = p[k]; X, Z = np.abs(q[:, 0]), q[:, 2]
            fr = q[:, 1] > 0.0
            edge = np.interp(Z, [0.80, 0.98, 1.12, 1.47], [0.030, 0.002, 0.004, 0.060])
            wide = np.interp(Z, [1.10, 1.14, 1.36, 1.375, 1.44, 1.48], [0.0, 0.012, 0.062, 0.040, 0.034, 0.02])
            lap = (X - edge - wide)
            inl = fr & (Z > 1.10) & (lap < 0)
            h[k] += np.where(fr & (Z > 1.10), 0.0030 * step(0.0015, -0.0015, lap), 0)
            col[k] = np.where((fr & (Z > 1.10) & (np.abs(lap) < 0.0022))[:, None], col[k] * 0.45, col[k])
            col[k] = np.where(inl[:, None], col[k] * 1.06, col[k])
            pf = np.maximum(np.abs(X - 0.110) - 0.052, np.abs(Z - 0.965 - 0.12 * (X - 0.11)) - 0.018)
            h[k] += np.where(fr, 0.0022 * step(0.0015, -0.0015, pf), 0)
            col[k] = np.where((fr & (np.abs(pf) < 0.0018))[:, None], col[k] * 0.55, col[k])
            b = np.sqrt((q[:, 0] - 0.014) ** 2 + (Z - 1.085) ** 2)
            on = fr & (b < 0.0085)
            col[k] = np.where(on[:, None], lin(0x15171a)[None], col[k])
            h[k] += np.where(on, 0.002, 0); rough[k] = np.where(on, 0.3, rough[k])
        if L.get('stripe') and k.any():
            q = p[k]
            on = (np.abs(q[:, 2] - 1.10) < 0.022) | (np.abs(q[:, 2] - 1.30) < 0.022)
            col[k] = np.where(on[:, None], lin(0xc9d2d8)[None], col[k]); rough[k] = np.where(on, 0.35, rough[k])
        k = is_('trousers')
        if k.any():
            q = p[k]; X, Z = np.abs(q[:, 0]), q[:, 2]
            crease = step(0.0035, 0.001, np.abs(X - 0.097)) * (q[:, 1] > 0) * (Z < 0.80)
            h[k] += 0.0016 * crease
            fly = step(0.0022, 0.0008, np.abs(q[:, 0] + 0.012)) * (q[:, 1] > 0.05) * (Z > 0.87)
            seam = step(0.0022, 0.0008, np.abs(q[:, 1] + 0.002)) * (X > 0.12)
            h[k] -= 0.0012 * np.maximum(fly, seam)
            pocket = np.abs((X - 0.120) - (0.985 - Z) * 0.45)
            h[k] -= 0.0016 * step(0.0022, 0.0008, pocket) * (q[:, 1] > 0.02) * (Z > 0.86) * (Z < 0.975)
        k = is_('belt')
        if k.any():
            q = p[k]
            buckle = (np.abs(q[:, 0]) < 0.022) & (q[:, 1] > 0.04)
            hole = (np.abs(q[:, 0]) < 0.014) & (np.abs(q[:, 2] - 0.988) < 0.010)
            c = np.repeat(lin(0x2a1c14)[None], len(q), 0) * (1 + 0.15 * fbm(q, 90, s))[:, None]
            m = buckle & ~hole
            col[k] = np.where(m[:, None], lin(0xb8b0a0)[None], c)
            rough[k] = np.where(m, 0.28, 0.5); metal[k] = m * 1.0
        k = is_('tie')
        if k.any():
            q = p[k]
            c = np.repeat(lin(L['tie'])[None], len(q), 0)
            diag = np.sin((q[:, 0] + q[:, 2]) * 260) if L.get('tie_stripe') else 0 * q[:, 0]
            c = c * (1 + 0.35 * (diag > 0.6))[:, None]
            col[k], rough[k] = c, 0.42
            h[k] = 0.0002 * np.sin((q[:, 0] - q[:, 2]) * 2600)
        k = is_('shoe')
        if k.any():
            q = p[k]; X, Y, Z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
            c = np.repeat(lin(L.get('shoes', 0x241a14))[None], len(q), 0) * (1 + 0.25 * fbm(q, 45, s))[:, None]
            sole = Z < 0.021
            c = np.where(sole[:, None], lin(0x14110f)[None], c)
            lace = (np.abs(X - 0.105) < 0.017) & (Y > 0.02) & (Y < 0.085) & (Z > 0.05)
            bars = lace & (np.abs(((Y - 0.02) / 0.013) % 1 - 0.5) < 0.24)
            col[k] = np.where(bars[:, None], lin(0x0e0c0b)[None], c)
            rough[k] = np.where(sole, 0.9, 0.38 + 0.2 * fbm(q, 60, s + 2))
            h[k] = np.where(bars, 0.0016, 0) - 0.0012 * step(0.002, 0.0008, np.abs(Y - 0.098 + 6 * (X - 0.108) ** 2))
        return np.clip(col, 0.004, 1), np.clip(rough, 0.08, 1), metal, h
