# Сайт ООО «МАСТЕР»

Astro, статика. Вид страниц — по макетам заказчика (см. `DESIGN.md`).

```
npm ci
npm run build && npm run preview      # под адресом GitHub Pages: BASE_PATH=/master-site/ у обеих команд
npm run check                         # при запущенном preview; SITE=адрес с базовым путём
```

## Как менять

| Что | Где |
|---|---|
| Телефоны, реквизиты, адрес, СРО | `src/data/company.json` |
| Направления: работы, короткие подписи, текст, кадр | `src/data/services.json` |
| Объекты и их группа для фильтра | `src/data/objects.json` (`group`: `housing` или `edu`) |
| Люди и техника | `src/data/resources.json` |
| Тексты главной и «О компании», блок фото на главной | `src/data/pages.json` |
| Фото блока «На стройплощадке» | `assets-src/`, `tools/pictures.py` |

`show` в `company.json` отключает численность, КПП и ФИО директора. Пока `published: false`,
на всех страницах `noindex`. PDF презентации в репозиторий не класть: в нём банковские реквизиты.

Фото `hero` и `work` — иллюстрации из комплекта макетов, не снимки объектов компании.
