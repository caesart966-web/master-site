# Сайт ООО «МАСТЕР»

Astro, статика: обычные HTML-страницы, скрипт только закрывает меню телефона.

```
npm ci
npm run build && npm run preview
npm run check        # при запущенном preview; нужен Playwright. OUT=shots — со снимками
```

## Как менять

| Что | Где |
|---|---|
| Телефоны, реквизиты, СРО, медаль | `src/data/company.json` |
| Направления и работы | `src/data/services.json` |
| Объекты | `src/data/objects.json` |
| Люди и техника | `src/data/resources.json` |
| Знак и значки вкладки | `python3 tools/photos.py презентация.pdf` |

**Новый объект** — строка в `objects.json`.

## Отключаемые блоки (`company.json` → `show`)

`director`, `kpp`, `addresses` — выключены, и самих значений в файлах нет: репозиторий открытый.
Чтобы показать, впишите значение и поставьте `true`. `medal`, `headcount` — включены.

## Публикация

Пока `published: false`, на всех страницах `noindex`, `robots.txt` закрыт, видны пометки
«Черновик на проверку». По слову «публикуем» поставить `true`.

PDF презентации в репозиторий не класть: в нём банковские реквизиты.

## Фото

Оформительские снимки лежат в `assets-src/`. Заменить или добавить: положить файл, вписать его
в `PICS` в `tools/pictures.py`, выполнить `python3 tools/pictures.py`. Куда какой кадр идёт:
главная — `src/pages/index.astro`, направления — поле `picture` в `services.json`.
