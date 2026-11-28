# Draws the Agora mark (rounded square, two eyes, smile) as build-assets/icon.png (512px) and icon.ico.
from PIL import Image, ImageDraw
S = 1024
im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(im)
m = int(S * 0.06)
d.rounded_rectangle([m, m, S - m, S - m], radius=int(S * 0.3), fill=(20, 20, 20, 255))
d.rounded_rectangle([m + 28, m + 28, S - m - 28, S - m - 28], radius=int(S * 0.27), outline=(237, 237, 237, 255), width=34)
r = int(S * 0.058)
for cx in (0.375, 0.625):
    x, y = S * cx, S * 0.44
    d.ellipse([x - r, y - r, x + r, y + r], fill=(237, 237, 237, 255))
d.arc([S * 0.375, S * 0.52, S * 0.625, S * 0.74], 25, 155, fill=(237, 237, 237, 255), width=34)
big = im.resize((512, 512), Image.LANCZOS)
big.save('build-assets/icon.png')
im.resize((256, 256), Image.LANCZOS).save('build-assets/icon.ico', sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
