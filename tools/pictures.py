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
    # кадры вырезаны из макетов заказчика (02.01.2027): оригиналов нет, поэтому небольшие
    'about': ('maket-about.png', 0, 'Инженер с чертежом на стройплощадке'),
    # награда из презентации (стр. 14); у разворота удостоверения оставлена страница без фамилии
    'medal': ('nagrada-medal.png', 0, 'Медаль НОСТРОЙ «За заслуги» и удостоверение к ней в футляре'),
    'udostoverenie': ('nagrada-udostoverenie.png', 0, 'Разворот удостоверения № 297 к медали «За заслуги»'),
    'kaska': ('maket-kaska.png', 0, 'Каска, рулетка и чертежи на столе'),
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
