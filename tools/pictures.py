#!/usr/bin/env python3
"""Снимки заказчика из assets-src/ → public/img/pic-*.webp и src/data/pictures.json.  python3 tools/pictures.py"""
import json, pathlib
from PIL import Image

root = pathlib.Path(__file__).resolve().parent.parent
# имя: (файл, обрезка снизу в px, подпись для незрячих)
PICS = {
    'kran': ('1.webp', 100, 'Башенный кран над строящимся зданием'),
    'alpinist': ('2.webp', 0, 'Промышленный альпинист на фасаде'),
    'armatura': ('3.jpg', 0, 'Рабочие вяжут арматурный каркас колонны'),
    'lesa': ('4.jpg', 0, 'Строительные леса у фасада'),
    'fasad': ('5.jpg', 0, 'Монтажники на лесах у стеклянного фасада'),
    'kovsh': ('6.jpg', 0, 'Ковш экскаватора над грунтом'),
    'montazhniki': ('7.jpg', 0, 'Двое монтажников на лесах'),
    'siluet': ('8.jpg', 0, 'Монтажник на лесах на фоне неба'),
}
for old in root.glob('public/img/pic-*.webp'):
    old.unlink()
out = {}
for name, (file, cut, alt) in PICS.items():
    im = Image.open(root / 'assets-src' / file).convert('RGB')
    im = im.crop((0, 0, im.width, im.height - cut))  # на первом снимке внизу штамп даты
    widths = sorted({min(w, im.width) for w in (480, 1280)})
    for w in widths:
        im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(root / f'public/img/pic-{name}-{w}.webp', quality=80, method=6)
    out[name] = {'w': im.width, 'h': im.height, 'widths': widths, 'alt': alt}
(root / 'src/data/pictures.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n')
print('готово', len(out))
