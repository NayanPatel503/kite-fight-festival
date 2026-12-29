"""Draws the player's hands: python3 tools/draw-hands.py (needs numpy and Pillow).

Each hand is a smooth solid made of rounded bones, lit and then inked. One unit is about a hand's length.
x runs right along the arm, y up, z towards the player.
"""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

SCALE = 230  # pixels per unit
LEFT, RIGHT, TOP, BOTTOM = -0.75, 6.2, 0.85, -1.75
OUT = Path(__file__).parent.parent / 'client/photos'
ARM = [((0.72, -0.05, 0), 0.185), ((1.1, -0.10, 0), 0.178), ((6.6, -1.05, 0.3), 0.45)]

# Each part is a chain of (point, radius). Parts in `palm` melt together; fingers keep a crease between them.
POSES = {
    'grip': {
        'palm': [ARM, [((0.7, -0.04, 0), 0.19), ((0.33, 0.0, -0.03), 0.215), ((0.16, 0.06, -0.06), 0.17)],
                 [((0.55, -0.12, 0.05), 0.15), ((0.2, -0.17, 0.0), 0.14)]],
        'fingers': [
            [((0.18, 0.15, -0.08), 0.10), ((-0.17, 0.17, -0.06), 0.088), ((-0.24, 0.05, 0.06), 0.08), ((-0.09, 0.0, 0.14), 0.072)],
            [((0.18, 0.02, -0.08), 0.10), ((-0.14, 0.01, -0.06), 0.088), ((-0.20, -0.10, 0.08), 0.082), ((-0.04, -0.13, 0.17), 0.074)],
            [((0.20, -0.10, -0.08), 0.095), ((-0.08, -0.13, -0.06), 0.083), ((-0.13, -0.235, 0.08), 0.077), ((0.03, -0.255, 0.17), 0.07)],
            [((0.24, -0.20, -0.08), 0.085), ((0.01, -0.255, -0.05), 0.072), ((-0.03, -0.345, 0.07), 0.066), ((0.10, -0.355, 0.15), 0.06)],
        ],
        'thumb': [((0.52, 0.05, 0.10), 0.13), ((0.24, 0.17, 0.19), 0.098), ((0.0, 0.185, 0.235), 0.083), ((-0.17, 0.125, 0.22), 0.07)],
        'nails': [((-0.155, 0.155, 0.285), (0.085, 0.055), -0.3)],
    },
    'open': {
        'palm': [ARM, [((0.7, -0.05, 0), 0.18), ((0.42, -0.02, 0), 0.20), ((0.2, 0.07, 0), 0.125)],
                 [((0.55, -0.14, 0.02), 0.15), ((0.2, -0.17, 0.0), 0.12)], [((0.22, 0.05, 0), 0.12), ((0.2, -0.15, 0), 0.12)]],
        'fingers': [
            [((0.2, 0.10, 0), 0.095), ((-0.10, 0.135, 0.02), 0.08), ((-0.31, 0.12, 0.08), 0.073), ((-0.46, 0.09, 0.15), 0.062)],
            [((0.18, 0.0, 0), 0.095), ((-0.14, 0.005, 0.02), 0.082), ((-0.38, -0.015, 0.08), 0.074), ((-0.55, -0.045, 0.16), 0.063)],
            [((0.19, -0.10, 0), 0.09), ((-0.11, -0.12, 0.02), 0.078), ((-0.33, -0.145, 0.08), 0.071), ((-0.49, -0.175, 0.16), 0.06)],
            [((0.23, -0.19, 0), 0.08), ((-0.02, -0.23, 0.02), 0.066), ((-0.18, -0.26, 0.07), 0.06), ((-0.31, -0.285, 0.13), 0.052)],
        ],
        'lines': [((0.2, 0.09), (0.36, 0.05), (0.42, -0.17)), ((0.12, 0.02), (0.28, 0.0), (0.36, -0.15)), ((0.13, -0.1), (0.2, -0.05), (0.17, 0.05))],
        'thumb': [((0.52, 0.05, 0.10), 0.14), ((0.30, 0.22, 0.12), 0.10), ((0.17, 0.41, 0.10), 0.082), ((0.10, 0.57, 0.07), 0.066)],
        'nails': [],
    },
    'pull': {
        'palm': [ARM, [((0.7, -0.03, 0), 0.185), ((0.36, 0.05, -0.04), 0.195), ((0.15, 0.09, -0.06), 0.14)],
                 [((0.55, -0.08, 0.02), 0.15), ((0.25, -0.04, -0.04), 0.14)]],
        'fingers': [
            [((0.17, 0.11, -0.05), 0.098), ((-0.15, 0.15, 0.0), 0.085), ((-0.35, 0.04, 0.06), 0.076), ((-0.42, -0.10, 0.11), 0.064)],
            [((0.18, 0.02, -0.09), 0.098), ((-0.12, 0.02, -0.06), 0.086), ((-0.25, -0.15, -0.02), 0.077), ((-0.25, -0.32, 0.03), 0.064)],
            [((0.22, -0.05, -0.12), 0.093), ((-0.03, -0.07, -0.1), 0.081), ((-0.12, -0.24, -0.05), 0.072), ((-0.11, -0.40, 0.0), 0.06)],
            [((0.29, -0.10, -0.14), 0.082), ((0.10, -0.15, -0.12), 0.069), ((0.03, -0.29, -0.07), 0.062), ((0.04, -0.42, -0.02), 0.052)],
        ],
        'thumb': [((0.50, 0.0, 0.10), 0.13), ((0.17, 0.0, 0.18), 0.095), ((-0.11, -0.02, 0.20), 0.081), ((-0.33, -0.085, 0.19), 0.066)],
        'nails': [((-0.315, -0.055, 0.25), (0.08, 0.05), -0.25)],
    },
}


def melt(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def bone(p, a, ra, b, rb):
    a, b = np.array(a, np.float32), np.array(b, np.float32)
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)


def chain(p, joints, k=0.02):
    d = None
    for (a, ra), (b, rb) in zip(joints, joints[1:]):
        one = bone(p, a, ra, b, rb)
        d = one if d is None else melt(d, one, k)
    return d


def solid(p, pose):
    d = None
    for part in pose['palm']:
        one = chain(p, part, 0.08)
        d = one if d is None else melt(d, one, 0.09)
    fingers = None
    for joints in pose['fingers']:
        one = chain(p, joints)
        fingers = one if fingers is None else melt(fingers, one, 0.012)
    d = melt(d, fingers, 0.045)
    return melt(d, chain(p, pose['thumb'], 0.03), 0.028)


def noise(shape, cell, rng):
    h, w = shape
    small = rng.random((h // cell + 3, w // cell + 3)).astype(np.float32)
    return np.asarray(Image.fromarray(small).resize((w, h), Image.BICUBIC)) - 0.5


def draw(name):
    pose = POSES[name]
    rng = np.random.default_rng(5)
    w, h = round((RIGHT - LEFT) * SCALE), round((TOP - BOTTOM) * SCALE)
    xs = LEFT + (np.arange(w, dtype=np.float32) + 0.5) / SCALE
    ys = TOP - (np.arange(h, dtype=np.float32) + 0.5) / SCALE
    X, Y = np.meshgrid(xs, ys)
    z = np.full(X.shape, 1.0, np.float32)
    live = np.ones(X.shape, bool)
    hit = np.zeros(X.shape, bool)
    for _ in range(70):
        iy, ix = np.nonzero(live)
        if not len(iy):
            break
        d = solid(np.stack([X[iy, ix], Y[iy, ix], z[iy, ix]], -1), pose)
        z[iy, ix] -= d * 0.9
        near = d < 0.0012
        hit[iy[near], ix[near]] = True
        gone = near | (z[iy, ix] < -0.8)
        live[iy[gone], ix[gone]] = False

    iy, ix = np.nonzero(hit)
    p = np.stack([X[iy, ix], Y[iy, ix], z[iy, ix]], -1)
    e = 0.004
    n = np.stack([solid(p + np.eye(3, dtype=np.float32)[i] * e, pose) - solid(p - np.eye(3, dtype=np.float32)[i] * e, pose) for i in range(3)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    shut = sum(np.clip((s - solid(p + n * s, pose)) / s, 0, 1) for s in (0.03, 0.07, 0.14)) / 3  # corners the light misses

    sun = np.array([-0.45, 0.72, 0.53], np.float32)
    lit = np.clip(n @ sun * 0.62 + 0.38, 0, 1)
    side = 1 - np.clip(n[:, 2], 0, 1)
    dark, mid, light = [np.array(c, np.float32) for c in ((150, 82, 52), (217, 146, 103), (247, 193, 150))]
    skin = np.where(lit[:, None] < 0.5, dark + (mid - dark) * (lit[:, None] * 2), mid + (light - mid) * (lit[:, None] * 2 - 1))
    # Warmer at the finger ends, and the fine unevenness of real skin.
    tips = [j[-1][0] for j in pose['fingers'] + [pose['thumb']]]
    warm = np.clip(1 - np.min([np.linalg.norm(p - np.array(t, np.float32), axis=-1) for t in tips], 0) / 0.17, 0, 1)
    skin += warm[:, None] * np.array([6, -16, -14], np.float32)
    grain = (noise(X.shape, 3, rng) * 9 + noise(X.shape, 9, rng) * 8 + noise(X.shape, 60, rng) * 12)[iy, ix]
    skin += grain[:, None] * np.array([1, 0.9, 0.8], np.float32)
    skin *= (1 - 0.55 * shut)[:, None]
    skin += (np.clip(n @ np.array([-0.25, 0.55, 0.8], np.float32), 0, 1) ** 26 * 26)[:, None]
    skin *= (1 - 0.25 * side ** 3)[:, None]

    for centre, (long, wide), tilt in pose['nails']:
        dx, dy = p[:, 0] - centre[0], p[:, 1] - centre[1]
        u, v = dx * np.cos(tilt) - dy * np.sin(tilt), dx * np.sin(tilt) + dy * np.cos(tilt)
        r = np.sqrt((u / long) ** 2 + (v / wide) ** 2)
        front = p[:, 2] > centre[2] - 0.09
        nail = (np.clip((1 - r) * 9, 0, 1) * front)[:, None]
        rim = (np.clip(1 - np.abs(r - 1) * 9, 0, 1) * front)[:, None]
        skin = skin * (1 - nail) + (np.array([246, 205, 184], np.float32) * (0.75 + 0.3 * lit[:, None])) * nail
        skin = skin * (1 - rim * 0.55) + np.array([110, 52, 34], np.float32) * rim * 0.55

    # Creases across the joints, on the side facing the player.
    for joints in pose['fingers'] + [pose['thumb']]:
        for (a, _), (b, rb), (c, _) in zip(joints, joints[1:], joints[2:]):
            a, b, c = [np.array(v, np.float32) for v in (a, b, c)]
            way = (c - a) / np.linalg.norm(c - a)
            near = np.linalg.norm(p - b, axis=-1) < rb * 1.25
            along = (p - b) @ way
            over = (p - b)[:, 0] * -way[1] + (p - b)[:, 1] * way[0]  # across the finger, for a slightly curved fold
            for shift, deep in ((0, 0.34), (0.021, 0.14)):
                fade = np.clip(1 - (np.abs(over) / (rb * 0.85)) ** 2, 0, 1)
                line = np.exp(-((along - shift - over ** 2 * 1.6) / 0.0055) ** 2) * near * fade * np.clip(n[:, 2], 0, 1)
                skin *= (1 - deep * line)[:, None]
    for (x0, y0), (x1, y1), (x2, y2) in pose.get('lines', []):
        t = np.linspace(0, 1, 40, dtype=np.float32)[:, None]
        curve = (1 - t) ** 2 * np.array([x0, y0]) + 2 * t * (1 - t) * np.array([x1, y1]) + t ** 2 * np.array([x2, y2])
        gap = np.linalg.norm(p[:, None, :2] - curve[None].astype(np.float32), axis=-1)
        k = gap.argmin(1)
        skin *= (1 - 0.42 * np.exp(-(gap.min(1) / 0.006) ** 2) * np.sin(np.pi * np.clip(t[k, 0] * 0.9 + 0.05, 0, 1)))[:, None]

    # Ink where one part passes in front of another, and round the outside.
    depth = np.where(hit, z, -3).astype(np.float32)
    step = np.zeros_like(depth)
    for ax in (0, 1):
        for s in (1, 2, -1, -2):
            step = np.maximum(step, np.roll(depth, s, ax) - depth)
    ink = np.clip((step - 0.028) / 0.03, 0, 1) * hit
    rgb = np.zeros((*X.shape, 3), np.float32) + np.array([38, 22, 18], np.float32)
    rgb[iy, ix] = np.clip(skin, 0, 255)
    rgb = rgb * (1 - ink[..., None] * 0.85) + np.array([38, 22, 18], np.float32) * ink[..., None] * 0.85
    mask = Image.fromarray((hit * 255).astype(np.uint8))
    alpha = mask.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(1))
    soft = np.asarray(mask.filter(ImageFilter.GaussianBlur(0.8)), np.float32)[..., None] / 255
    rgb = rgb * soft + np.array([38, 22, 18], np.float32) * (1 - soft)
    image = Image.fromarray(np.dstack([rgb, np.asarray(alpha, np.float32)]).clip(0, 255).astype(np.uint8), 'RGBA')
    image.save(OUT / f'hand-{name}.webp', quality=88, method=5)
    return name, image.size, (OUT / f'hand-{name}.webp').stat().st_size


if __name__ == '__main__':
    with ProcessPoolExecutor(3) as pool:
        for done in pool.map(draw, POSES):
            print(*done)
