"""Turns a 360 photo (twice as wide as tall) into the four pictures the game uses.

python3 tools/cut-photo.py photo.jpg [centre] [brightness] [warmth] [name]
centre: which part of the photo is straight ahead, from 0 (left edge) to 1 (right edge)
name: the place it is for, as in shared/stages.js; roof if left out
"""
import sys
from pathlib import Path
from PIL import Image, ImageEnhance

Image.MAX_IMAGE_PIXELS = None
PARTS, TOP, BOTTOM = 4, 90, -60  # pictures all the way round, and degrees kept; the same numbers are in client/place.js
SIZE = 1600, 2000
LIMIT = 1_000_000

photo = Image.open(sys.argv[1]).convert('RGB')
centre, brightness, warmth = [float(v) for v in sys.argv[2:5] + ['0.5', '1', '1'][len(sys.argv[2:5]):]]
place = sys.argv[5] if len(sys.argv) > 5 else 'roof'
w, h = photo.size
# Turned so that straight ahead is in the middle.
behind = round(((centre + 0.5) % 1) * w)
wide = Image.new('RGB', (w, h))
wide.paste(photo, (-behind, 0))
wide.paste(photo, (w - behind, 0))
top, bottom = [round(h * (90 - angle) / 180) for angle in (TOP, BOTTOM)]
(Path(__file__).parent.parent / 'client/photos').mkdir(exist_ok=True)
for i in range(PARTS):
    part = wide.crop((w * i // PARTS, top, w * (i + 1) // PARTS, bottom)).resize(SIZE, Image.LANCZOS)
    part = ImageEnhance.Color(ImageEnhance.Brightness(part).enhance(brightness)).enhance(1.15)
    r, g, b = part.split()
    part = Image.merge('RGB', (r.point(lambda v: min(255, round(v * warmth))), g, b.point(lambda v: round(v / warmth))))
    out = Path(__file__).parent.parent / 'client/photos' / f'{place}-{i}.webp'
    quality = 86
    while True:
        part.save(out, quality=quality, method=5)
        if out.stat().st_size <= LIMIT:
            break
        quality -= 6
    print(out.name, out.stat().st_size, 'bytes, quality', quality)
