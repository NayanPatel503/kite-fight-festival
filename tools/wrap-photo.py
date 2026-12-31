"""Needs Pillow and numpy. Turns a wide photo of a city, which has too little sky and ground, into the four pictures of a place.

python3 tools/wrap-photo.py photo.jpg name span horizon [brightness] [warmth] [centre]
span: degrees the photo covers. 180 is mirrored once, behind the player, and 90 is mirrored all the way round.
  Above 200 its two ends are joined instead.
brightness: below 0.5 it is night, and windows light up
horizon: where the horizon is, from 0 (top edge) to 1 (bottom edge)
centre: which part of the photo is straight ahead, from 0 to 1
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None
PARTS, TOP, BOTTOM = 4, 90, -60  # the same numbers are in client/place.js
SIZE = 1600, 2000
LIMIT = 1_000_000

source, place = sys.argv[1:3]
span, horizon, brightness, warmth, centre = [float(v) for v in sys.argv[3:8] + ['0', '0.5', '1', '1', '0.5'][len(sys.argv) - 3:]]
round_width = SIZE[0] * PARTS
photo = Image.open(source).convert('RGB')
rows_per_degree = SIZE[1] / (TOP - BOTTOM)
mirrored = span <= 200
copies = 2 * max(1, round(180 / span)) if mirrored else 1
across = round_width // copies
high = round(photo.height / photo.width * span * rows_per_degree)
if not mirrored:
    join = round(photo.width * 0.04)  # the ends melt into each other here
    band = np.asarray(photo, float)
    fade = np.linspace(0, 1, join)[None, :, None]
    band[:, :join] = band[:, -join:] * (1 - fade) + band[:, :join] * fade
    photo = Image.fromarray(band[:, :-join].astype('uint8'))
band = np.asarray(photo.resize((across, high), Image.LANCZOS), float)
if mirrored:
    band = np.tile(np.concatenate([band, band[:, ::-1]], axis=1), (1, copies // 2, 1))
band = np.roll(band, round(round_width / 2 - centre * across), axis=1)

above = round(TOP * rows_per_degree - horizon * high)  # rows of sky still to be made
below = SIZE[1] - above - high
sky_rows = round(horizon * high)

def soft(rows, radius):
    """Blurs all the way round, without a seam."""
    image = Image.fromarray(np.concatenate([rows, rows, rows], axis=1).astype('uint8')).filter(ImageFilter.GaussianBlur(radius))
    return np.asarray(image, float)[:, round_width:2 * round_width]

# Above: the photo's own sky turned over, which melts into one plain colour overhead.
turned = band[np.minimum(np.arange(above), round(sky_rows * 0.6))]
edge = soft(np.repeat(band[:4].mean(axis=0, keepdims=True), 900, axis=0), 280)[450]
overhead = edge.mean(axis=0) * [0.62, 0.74, 0.9]
rise = (np.arange(above) / above)[:, None, None]
plain = edge[None] * (1 - rise ** 0.8) + overhead * rise ** 0.8
keep = np.clip(1 - np.arange(above) / (sky_rows * 0.6), 0, 1)[:, None, None]
sky = (turned * keep + plain * (1 - keep))[::-1]
# Below: the lowest streets turned over and lost in shadow. The roofs in the game cover most of it.
depth = round((1 - horizon) * high * 0.7)
ground = soft(band[::-1][np.minimum(np.arange(below), depth)], 9) * np.linspace(0.9, 0.2, below)[:, None, None]
whole = np.concatenate([sky, band, ground]) * brightness * [warmth, 1, 1 / warmth]
if brightness < 0.5:  # night: lit windows and street lamps
    rng = np.random.default_rng(2)
    ys, xs = np.mgrid[-5:6, -5:6]
    for size, x, y in zip(rng.uniform(0.8, 2.2, 1100), rng.integers(6, round_width - 6, 1100), above + sky_rows + 12 + rng.beta(1, 2.6, 1100) * high * 0.45):
        spot = np.exp(-(xs ** 2 + ys ** 2) / (2 * size ** 2))[:, :, None]
        whole[round(y) - 5:round(y) + 6, x - 5:x + 6] += spot * [235, 165, 80] * rng.uniform(0.4, 1)
whole = np.clip(whole + np.random.default_rng(1).normal(0, 1.2, whole.shape), 0, 255)  # grain hides colour steps
whole = Image.fromarray(whole.astype('uint8'))

photos = Path(__file__).parent.parent / 'client/photos'
for i in range(PARTS):
    part = whole.crop((i * SIZE[0], 0, (i + 1) * SIZE[0], SIZE[1]))
    out = photos / f'{place}-{i}.webp'
    quality = 84
    while True:
        part.save(out, quality=quality, method=4)
        if out.stat().st_size <= LIMIT:
            break
        quality -= 8
    print(out.name, out.stat().st_size, 'bytes, quality', quality)
middle = whole.crop((round_width // 2 - 700, 830, round_width // 2 + 700, 1657))
middle.resize((440, 260), Image.LANCZOS).save(photos / f'{place}-small.webp', quality=80)
