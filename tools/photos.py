#!/usr/bin/env python3
"""Фото объектов и знак из презентации в WebP.  python3 tools/photos.py путь/к.pdf
PDF в репозиторий не кладётся: в нём банковские реквизиты. Нужны pdfimages и Pillow."""
import glob, json, pathlib, subprocess, sys, tempfile
from PIL import Image, ImageFilter

root = pathlib.Path(__file__).resolve().parent.parent
tmp = pathlib.Path(tempfile.mkdtemp())
subprocess.run(['pdfimages', '-f', '9', '-l', '13', '-j', sys.argv[1], tmp / 'p'], check=True)
photos = [f for f in sorted(glob.glob(str(tmp / 'p-*.jpg'))) if Image.open(f).width > 400]
assert len(photos) == 21, len(photos)
# на сайт идут только эти кадры (см. src/data); добавить номер сюда, когда понадобится ещё
USED = {1, 2, 3, 4, 7, 8, 9, 10, 11, 12, 15, 16, 19, 21}
PLATES = {19: (728, 364, 776, 386)}  # номера чужих машин — замазать
for old in root.glob('public/img/foto-*.webp'):
    old.unlink()
sizes = {}
for n, f in enumerate(photos, 1):
    if n not in USED:
        continue
    im = Image.open(f).convert('RGB')
    if n in PLATES:
        box = PLATES[n]
        im.paste(im.crop(box).filter(ImageFilter.GaussianBlur(6)), box)
    widths = sorted({min(w, im.width) for w in (480, 960, 1280)})
    for w in widths:
        h = round(im.height * w / im.width)
        im.resize((w, h), Image.LANCZOS).save(root / f'public/img/foto-{n:02d}-{w}.webp', quality=78, method=6)
    sizes[str(n)] = {'w': im.width, 'h': im.height, 'widths': widths}
(root / 'src/data/photo-sizes.json').write_text(json.dumps(sizes, indent=1))

# знак без подписи (стр. 1)
subprocess.run(['pdfimages', '-f', '1', '-l', '1', '-png', sys.argv[1], tmp / 'l'], check=True)
logo = Image.open(tmp / 'l-003.png').convert('RGB')
logo.putalpha(Image.open(tmp / 'l-004.png').convert('L'))
mark = logo.crop((0, 0, logo.width, 300))
mark = mark.crop(mark.getchannel('A').point(lambda a: 255 if a > 40 else 0).getbbox())
mark.resize((160, round(160 * mark.height / mark.width)), Image.LANCZOS).save(root / 'public/img/mark.webp', quality=90)
side = max(mark.size) + 24
sq = Image.new('RGBA', (side, side), (30, 19, 10, 255))
sq.alpha_composite(mark, ((side - mark.width) // 2, (side - mark.height) // 2))
sq.resize((180, 180), Image.LANCZOS).save(root / 'public/img/icon-180.png')
sq.resize((32, 32), Image.LANCZOS).save(root / 'public/img/icon-32.png')
print('готово', len(photos), mark.size)
