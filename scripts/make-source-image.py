"""Generate an ORIGINAL storefront illustration (own work, CC0) as the Lab 7 source asset.
Deliberately large + lossless PNG so the before/after optimization is measurable."""
import random, sys
from PIL import Image, ImageDraw, ImageFilter

out = sys.argv[1]
W, H = 3600, 2400
random.seed(7)
img = Image.new("RGB", (W, H))
d = ImageDraw.Draw(img)

# sky gradient + noise (noise makes PNG realistically heavy, like a photo)
for y in range(H):
    t = y / H
    d.line([(0, y), (W, y)], fill=(int(250 - 40 * t), int(214 - 60 * t), int(160 - 50 * t)))
noise = Image.effect_noise((W, H), 18).convert("RGB")
img = Image.blend(img, noise, 0.06)
d = ImageDraw.Draw(img)

# sidewalk
d.rectangle([0, 1900, W, H], fill=(196, 188, 176))
for x in range(0, W, 300):
    d.line([(x, 1900), (x - 120, H)], fill=(170, 162, 150), width=6)

# building
d.rectangle([500, 500, 3100, 1900], fill=(120, 72, 52))
for bx in range(500, 3100, 90):
    for by in range(500, 1900, 45):
        off = 45 if (by // 45) % 2 else 0
        d.rectangle([bx + off, by, bx + off + 86, by + 41], outline=(104, 60, 44), width=3)

# sign band
d.rectangle([600, 600, 3000, 820], fill=(32, 46, 40))
d.rounded_rectangle([1350, 650, 2250, 770], radius=30, fill=(236, 196, 120))

# awning stripes
for i, x in enumerate(range(600, 3000, 160)):
    color = (196, 64, 52) if i % 2 == 0 else (246, 236, 220)
    d.polygon([(x, 900), (x + 160, 900), (x + 190, 1100), (x + 30, 1100)], fill=color)

# windows + door
for wx in (700, 2200):
    d.rectangle([wx, 1150, wx + 700, 1800], fill=(60, 84, 92), outline=(32, 46, 40), width=24)
    d.rectangle([wx + 40, 1190, wx + 660, 1500], fill=(250, 220, 150))
    for cx in range(wx + 80, wx + 660, 140):  # cups on the counter
        d.rounded_rectangle([cx, 1600, cx + 70, 1700], radius=12, fill=(246, 236, 220))
d.rectangle([1550, 1150, 2050, 1900], fill=(32, 46, 40))
d.ellipse([1960, 1500, 1995, 1535], fill=(236, 196, 120))

# potted plants
for px in (420, 3120):
    d.rectangle([px, 1700, px + 160, 1900], fill=(160, 96, 64))
    for _ in range(60):
        rx, ry = px + random.randint(-40, 200), 1700 - random.randint(0, 260)
        d.ellipse([rx, ry, rx + 60, ry + 40], fill=(40 + random.randint(0, 40), 110 + random.randint(0, 50), 60))

img = img.filter(ImageFilter.GaussianBlur(0.6))
img.save(out, "PNG", compress_level=1)
print(out, img.size)
