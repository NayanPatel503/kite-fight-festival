"""Turns a 360 photo (twice as wide as tall) into the two pictures the game uses.

python3 tools/cut-photo.py photo.jpg [centre] [brightness] [warmth]
centre: which part of the photo is straight ahead, from 0 (left edge) to 1 (right edge)
"""
import sys
from pathlib import Path
from PIL import Image, ImageEnhance

Image.MAX_IMAGE_PIXELS = None
SIDE, TOP, BOTTOM = 100, 55, -45  # degrees kept; the same numbers are in client/place.js
SIZE = 2200
LIMIT = 1_000_000

photo = Image.open(sys.argv[1]).convert('RGB')
centre, brightness, warmth = [float(v) for v in sys.argv[2:5] + ['0.5', '1', '1'][len(sys.argv) - 2:]]
w, h = photo.size
wide = Image.new('RGB', (w * 2, h))  # doubled, so a cut may cross the photo's edge
wide.paste(photo, (0, 0))
wide.paste(photo, (w, 0))
middle = (centre + (1 if centre < 0.5 else 0)) * w
top, bottom = [round(h * (90 - angle) / 180) for angle in (TOP, BOTTOM)]
(Path(__file__).parent.parent / 'client/photos').mkdir(exist_ok=True)
for name, start in (('left', middle - w * SIDE / 360), ('right', middle)):
    part = wide.crop((round(start), top, round(start + w * SIDE / 360), bottom)).resize((SIZE, SIZE), Image.LANCZOS)
    part = ImageEnhance.Color(ImageEnhance.Brightness(part).enhance(brightness)).enhance(1.15)
    r, g, b = part.split()
    part = Image.merge('RGB', (r.point(lambda v: min(255, round(v * warmth))), g, b.point(lambda v: round(v / warmth))))
    out = Path(__file__).parent.parent / 'client/photos' / f'roof-{name}.webp'
    quality = 86
    while True:
        part.save(out, quality=quality, method=5)
        if out.stat().st_size <= LIMIT:
            break
        quality -= 6
    print(out.name, out.stat().st_size, 'bytes, quality', quality)
