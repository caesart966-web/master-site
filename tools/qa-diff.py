#!/usr/bin/env python3
"""Сравнение снимков: python3 tools/qa-diff.py <наши> <эталон> <куда> — пары рядом, карта различий, таблица."""
import json, pathlib, sys
from PIL import Image, ImageChops

ours, ref, out = map(pathlib.Path, sys.argv[1:4])
rows = []
for d in ('Desktop', 'Mobile'):
    (out / d).mkdir(parents=True, exist_ok=True)
    for f in sorted((ref / d).glob('*.jpg')):
        a = Image.open(ours / d / f.name).convert('RGB'); b = Image.open(f).convert('RGB')
        h = min(a.height, b.height); w = min(a.width, b.width)
        diff = ImageChops.difference(a.crop((0, 0, w, h)), b.crop((0, 0, w, h))).convert('L')
        px = diff.getdata() if False else list(diff.tobytes())
        mean = sum(px) / len(px); bad = sum(1 for v in px if v > 48) / len(px) * 100
        # первая строка, где различий много: показывает, с какого блока начался сдвиг
        first = next((y for y in range(0, h, 4) if sum(1 for v in px[y * w:(y + 1) * w] if v > 48) > w * 0.12), None)
        sheet = Image.new('RGB', (w * 3 + 40, max(a.height, b.height)), (40, 40, 40))
        sheet.paste(b, (0, 0)); sheet.paste(a, (w + 20, 0)); sheet.paste(diff.point(lambda v: min(255, v * 4)).convert('RGB'), (2 * w + 40, 0))
        sheet.save(out / d / f.name, quality=80)
        rows.append({'окно': d, 'страница': f.stem, 'наша': a.height, 'эталон': b.height, 'дельта': a.height - b.height, 'ср_разница': round(mean, 2), 'доля_px_%': round(bad, 2), 'первый_сдвиг_y': first})
(out / 'diff.json').write_text(json.dumps(rows, ensure_ascii=False, indent=1))
for r in rows: print(f"{r['окно']:8}{r['страница']:17}{r['наша']:5}{r['эталон']:6}{r['дельта']:+5}  ср {r['ср_разница']:5}  >48: {r['доля_px_%']:5}%  сдвиг с y={r['первый_сдвиг_y']}")
