// Самопроверка: npm run build && npm run preview, затем npm run check (OUT=папка — ещё и снимки).
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const base = process.env.SITE || 'http://localhost:4321';
const out = process.env.OUT;
if (out) mkdirSync(out, { recursive: true });
const problems = [];
const bad = (...m) => problems.push(m.join(' '));

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]));
const files = walk('dist');
const pages = files.filter((f) => f.endsWith('.html')).map((f) => f.slice(4).replace(/index\.html$/, '')).sort();

// Сверка с презентацией: цифры записаны здесь с PDF руками, а не берутся из src/data.
const PDF = {
  phones: ['+79295555000', '+79291594445'], // второй — от заказчика, отличается от PDF
  mail: 'ooomaster2022@mail.ru', inn: '6165232967', ogrn: '1226100016284',
  workers: [40, 25, 25, 14, 9, 6, 6], total: 125, machines: [7, 6, 5, 2, 7, 130],
  years: [2022, 2023, 2022, 2022, 2023, 2023, 2023, 2023],
};
const all = files.filter((f) => /\.(html|xml|txt|css|js)$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
// чего на сайте быть не должно (сами значения в открытом коде не записываются)
for (const [name, re] of [
  ['расчётный или корреспондентский счёт', /(?<!\d)(407|301)\d{17}(?!\d)/], ['БИК и банк', /БИК|[Рр]асч[её]тный сч|[Кк]орреспондентский/],
  ['КПП', /КПП/], ['ФИО директора', /[Гг]енеральный директор:/], ['медаль с фото', /award-/], ['фото объектов', /foto-\d/], ['штамп даты на снимке', /pic-kran-\d+\.webp" height="960/],
  ['слова из запретного списка', /инновацион|индивидуальный подход|команда профессионалов/],
]) if (re.test(all)) bad('на сайте то, чего быть не должно:', name);
if (!all.includes('ул. Петренко')) bad('нет юридического адреса');
if ([...all.matchAll(/(?<![а-яё])(?:ул\.|улица) ([А-ЯЁ][а-яё]+)/g)].some((m) => m[1] !== 'Петренко')) bad('на сайте адрес объекта');
for (const tel of [...all.matchAll(/href="tel:([^"]+)"/g)].map((m) => m[1])) if (!PDF.phones.includes(tel)) bad('чужой телефон', tel);
for (const m of [...all.matchAll(/href="mailto:([^"]+)"/g)].map((m) => m[1])) if (m !== PDF.mail) bad('чужая почта', m);

const browser = await chromium.launch();
const titles = new Map(), descs = new Map(), links = new Set();
for (const width of [360, 390, 768, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: width < 800 ? 844 : 900 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  for (const path of pages) {
    errors.length = 0;
    await page.goto(base + path, { waitUntil: 'networkidle' });
    for (const img of await page.locator('img[loading=lazy]').all()) await img.scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => scrollTo(0, 0));
    const r = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - innerWidth,
      broken: [...document.images].filter((i) => !i.naturalWidth).length,
      noalt: [...document.images].filter((i) => !i.hasAttribute('alt') || !i.width).length,
      h1: document.querySelectorAll('h1').length,
      title: document.title,
      desc: document.querySelector('meta[name=description]')?.content,
      og: ['og:title', 'og:description', 'og:image'].every((p) => document.querySelector(`meta[property="${p}"]`)?.content),
      noindex: !!document.querySelector('meta[name=robots][content*=noindex]'),
      crumbs: !!document.querySelector('.crumbs'),
      links: [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')),
    }));
    if (r.over > 0) bad(width, path, 'горизонтальная прокрутка', r.over);
    if (r.broken || r.noalt) bad(width, path, 'картинки', r.broken, r.noalt);
    if (errors.length) bad(width, path, errors.join('; '));
    r.links.forEach((l) => links.add(l));
    if (width === 1440) {
      if (r.h1 !== 1) bad(path, 'h1:', r.h1);
      if (!r.noindex) bad(path, 'нет noindex');
      if (!r.og) bad(path, 'нет Open Graph');
      if (path !== '/' && path !== '/404.html' && !r.crumbs) bad(path, 'нет крошек');
      if (titles.has(r.title)) bad(path, 'повтор title', titles.get(r.title));
      if (descs.has(r.desc)) bad(path, 'повтор description', descs.get(r.desc));
      titles.set(r.title, path); descs.set(r.desc, path);
    }
    if (width === 390 || width === 1440) {
      await page.addScriptTag({ content: axe });
      const v = await page.evaluate(async () => (await window.axe.run()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`));
      v.forEach((x) => bad(width, path, 'доступность', x));
      if (out) {
        const name = `${out}/${path.replace(/\.html$/, '').replaceAll('/', '-').replace(/^-|-$/g, '') || 'glavnaya'}-${width}`;
        const style = await page.addStyleTag({ content: '.dock{display:none!important}' });
        await page.screenshot({ path: `${name}.png`, fullPage: true });
        await style.evaluate((s) => s.remove());
      }
    }
  }
  await page.close();
}
for (const l of links) { const r = await fetch(base + l); if (r.status !== 200) bad('битая ссылка', l, r.status); }

const p = await browser.newPage({ viewport: { width: 360, height: 700 } });
// цифры на страницах против презентации
await p.goto(`${base}/o-kompanii/`);
const col = (sel) => p.$$eval(sel, (c) => c.map((x) => +x.textContent));
const nums = await col('.ledger tbody td:last-child');
if (String(nums) !== String([...PDF.workers, ...PDF.machines])) bad('люди и техника не сходятся с PDF:', nums);
if ((await col('.ledger tfoot td:last-child'))[0] !== PDF.total) bad('итог рабочих не 125');
await p.goto(`${base}/obekty/`);
if (String(await col('.reg tbody td.y')) !== String(PDF.years)) bad('годы реестра не сходятся с PDF');
await p.goto(`${base}/kontakty/`);
const text = await p.textContent('main');
for (const s of [PDF.inn, PDF.ogrn, PDF.mail]) if (!text.includes(s)) bad('нет в контактах', s);

// появление блоков: ниже экрана блок прозрачен, после прокрутки виден; при «уменьшить движение» виден всегда
for (const reduced of [false, true]) {
  const m = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await m.goto(`${base}/o-kompanii/`);
  const op = () => m.$$eval('.sec > *', (els) => els.map((e) => +getComputedStyle(e).opacity));
  const before = await op();
  if (reduced ? before.some((o) => o < 1) : !before.some((o) => o === 0)) bad('появление блоков: до прокрутки', reduced, before);
  await m.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await m.waitForTimeout(300);
  const after = await op();
  if (after.at(-1) < 1) bad('последний блок страницы остался полупрозрачным', after);
  await m.evaluate(() => scrollTo(0, 0));
  for (let y = 0; y < 6000; y += 300) { await m.mouse.wheel(0, 300); }
  if ((await m.evaluate(() => scrollY)) < 500) bad('прокрутка перехвачена');
  await m.close();
}
for (const path of pages) { // ни один блок не должен остаться невидимым в конце страницы
  const m = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await m.goto(base + path);
  await m.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await m.waitForTimeout(200);
  const dim = await m.$$eval('main *', (els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0 && +getComputedStyle(e).opacity < 1; }).length);
  if (dim) bad(path, 'в конце страницы полупрозрачных блоков:', dim);
  await m.close();
}
// фильтр реестра
await p.goto(`${base}/obekty/`);
for (const [label, n] of [['Жилой дом', 5], ['Школа', 1], ['Вуз', 1], ['Детский сад', 1], ['Все', 8]]) {
  await p.click(`.filter >> text=${label}`);
  const shown = await p.locator('.reg tbody tr:visible').count();
  if (shown !== n) bad('фильтр', label, shown);
}
// меню телефона и клавиатура
await p.goto(`${base}/uslugi/otdelochnye/`);
await p.click('.dock summary');
if (!(await p.isVisible('.dock nav'))) bad('меню не открылось');
await p.keyboard.press('Escape');
if (await p.isVisible('.dock nav')) bad('меню не закрылось по Esc');
await p.click('.dock summary');
await p.click('.dock nav >> text=Объекты');
await p.waitForURL(/obekty/);
if (await p.getAttribute('.dock nav a[aria-current=page]', 'href') !== '/obekty/') bad('текущий раздел не подсвечен');
await p.goto(`${base}/`);
await p.keyboard.press('Tab');
if ((await p.evaluate(() => document.activeElement.textContent)) !== 'К содержимому') bad('первый Tab не ведёт к содержимому');
await browser.close();
console.log(problems.length ? problems.join('\n') : `чисто: ${pages.length} страниц × 4 ширины, ссылок ${links.size}`);
process.exit(problems.length ? 1 : 0);
