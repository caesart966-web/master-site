// Самопроверка: npm run build && npm run preview, затем npm run check (OUT=папка — снимки состояний).
// SITE — адрес с базовым путём, по умолчанию http://localhost:4321/
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const axe = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const base = (process.env.SITE || 'http://localhost:4321/').replace(/\/?$/, '/');
const root = new URL(base).pathname;
const out = process.env.OUT;
if (out) mkdirSync(out, { recursive: true });
const problems = [];
const bad = (...m) => problems.push(m.join(' '));

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]));
const files = walk('dist');
const pages = files.filter((f) => f.endsWith('.html')).map((f) => f.slice(5).replace(/index\.html$/, '')).sort();

// Сверка с презентацией: цифры записаны здесь с PDF руками, а не берутся из src/data.
const PDF = {
  phones: ['+79295555000', '+79291594445'], // второй — от заказчика, отличается от PDF
  mail: 'ooomaster2022@mail.ru', inn: '6165232967', ogrn: '1226100016284',
  workers: [40, 25, 25, 14, 9, 6, 6], machines: [7, 6, 5, 2, 7, 130],
  years: [2022, 2023, 2022, 2022, 2023, 2023, 2023, 2023],
};
const all = files.filter((f) => /\.(html|xml|txt|css|js)$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
for (const [name, re] of [
  ['расчётный или корреспондентский счёт', /(?<!\d)(407|301)\d{17}(?!\d)/], ['БИК и банк', /БИК|[Рр]асч[её]тный сч|[Кк]орреспондентский/],
  ['КПП', /КПП/], ['ФИО директора', /[Гг]енеральный директор:/], ['эталоны макета в сборке', /Compare\/|qa\/actual/],
  ['снимок страницы вместо вёрстки', /<iframe|zoom:/],
]) if (re.test(all)) bad('на сайте то, чего быть не должно:', name);
if (!all.includes('ул. Петренко')) bad('нет юридического адреса');
for (const tel of [...all.matchAll(/href="tel:([^"]+)"/g)].map((m) => m[1])) if (!PDF.phones.includes(tel)) bad('чужой телефон', tel);
for (const m of [...all.matchAll(/href="mailto:([^"]+)"/g)].map((m) => m[1])) if (m !== PDF.mail) bad('чужая почта', m);

const browser = await chromium.launch();
const titles = new Map(), descs = new Map(), links = new Set();
for (const width of [320, 360, 375, 390, 414, 768, 820, 1024, 1280, 1440, 1920]) {
  const page = await browser.newPage({ viewport: { width, height: width < 800 ? 844 : 900 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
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
      noalt: [...document.images].filter((i) => !i.hasAttribute('alt')).length,
      // текст, который вылез за правый край окна
      out: [...document.querySelectorAll('h1,h2,h3,p,a,b,strong,span,small')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.right > innerWidth + 1; }).map((e) => e.textContent.trim().slice(0, 30)),
      h1: document.querySelectorAll('h1').length,
      title: document.title,
      desc: document.querySelector('meta[name=description]')?.content,
      og: ['og:title', 'og:description', 'og:image'].every((p) => document.querySelector(`meta[property="${p}"]`)?.content),
      noindex: !!document.querySelector('meta[name=robots][content*=noindex]'),
      links: [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')),
      ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => { try { return JSON.parse(s.textContent); } catch { return null; } }),
      tlen: document.title.length, dlen: document.querySelector('meta[name=description]')?.content.length,
      canon: document.querySelector('link[rel=canonical]')?.href,
      ids: (() => { const s = [...document.querySelectorAll('[id]')].map((e) => e.id); return s.filter((x, i) => s.indexOf(x) !== i); })(),
    }));
    if (r.over > 0) bad(width, path, 'горизонтальная прокрутка', r.over);
    if (r.out.length) bad(width, path, 'текст за краем:', r.out.join(' | '));
    if (r.broken || r.noalt) bad(width, path, 'картинки', r.broken, r.noalt);
    if (r.ids.length) bad(width, path, 'повтор id', r.ids);
    const real = errors.filter((e) => !(path === '404.html' && e.includes('404')));
    if (real.length) bad(width, path, real.join('; '));
    r.links.forEach((l) => links.add(l));
    if (width === 1440) {
      if (r.h1 !== 1) bad(path, 'h1:', r.h1);
      if (!r.noindex) bad(path, 'нет noindex');
      if (!r.og) bad(path, 'нет Open Graph');
      if (path !== '404.html') {
        const g = r.ld[0]?.['@graph'] ?? [];
        const org = g.find((x) => x['@type'] === 'GeneralContractor');
        if (!org || org.taxID !== PDF.inn || String(org.telephone) !== String(PDF.phones) || org.email !== PDF.mail) bad(path, 'микроразметка организации');
        if (path !== '' && !g.some((x) => x['@type'] === 'BreadcrumbList')) bad(path, 'нет разметки хлебных крошек');
        if (JSON.stringify(g).includes('localhost') && !base.includes('localhost')) bad(path, 'в разметке локальный адрес');
        if (r.tlen > 70) bad(path, 'title длиннее 70:', r.tlen);
        if (r.dlen < 70 || r.dlen > 200) bad(path, 'description вне 70–200:', r.dlen);
      }
      if (titles.has(r.title)) bad(path, 'повтор title', titles.get(r.title));
      if (descs.has(r.desc)) bad(path, 'повтор description', descs.get(r.desc));
      titles.set(r.title, path); descs.set(r.desc, path);
    }
    if (width === 390 || width === 1440) {
      await page.addScriptTag({ content: axe });
      const v = await page.evaluate(async () => (await window.axe.run()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`));
      v.forEach((x) => bad(width, path, 'доступность', x));
    }
  }
  await page.close();
}
for (const l of links) { const r = await fetch(new URL(l, base)); if (r.status !== 200) bad('битая ссылка', l, r.status); if (!l.startsWith(root)) bad('ссылка мимо базового пути', l); }

const shot = async (p, name) => { if (out) await p.screenshot({ path: `${out}/${name}.png` }); };
const d = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
// цифры на страницах против презентации
await d.goto(`${base}resursy/`);
const col = (sel) => d.$$eval(sel, (c) => c.map((x) => +x.textContent));
if (String(await col('#team .rows:not([hidden]) .data b')) !== String(PDF.workers)) bad('люди не сходятся с PDF');
await d.click('#switcher >> text=Своя техника');
if (String(await col('#team .rows:not([hidden]) .data b')) !== String(PDF.machines)) bad('техника не сходится с PDF');
if ((await d.getAttribute('#switcher button:last-child', 'aria-pressed')) !== 'true') bad('вкладка техники не отмечена');
if (!(await d.getAttribute('#resource', 'style')).includes('100% 100%')) bad('фото вкладки техники не сменилось');
await shot(d, 'sostoyanie-tehnika-1440');
await d.keyboard.press('Shift+Tab'); await d.keyboard.press('Enter');
if ((await d.getAttribute('#switcher button:first-child', 'aria-pressed')) !== 'true') bad('вкладка не переключается с клавиатуры');
// реестр и фильтры
await d.goto(`${base}obekty/`);
if (String(await col('#list .entry b')) !== String(PDF.years)) bad('годы реестра не сходятся с PDF');
for (const [label, n, first] of [['Жилые дома', 5, '02'], ['Образование', 3, '01'], ['Все', 8, '01']]) {
  await d.click(`#filters >> text="${label}"`);
  const rows = await d.$$eval('#list .entry:not([hidden]) small', (e) => e.map((x) => x.textContent));
  if (rows.length !== n || rows[0] !== first) bad('фильтр', label, rows.join(','));
  if ((await d.textContent('#count')) !== String(n).padStart(2, '0')) bad('счётчик', label);
  if ((await d.getAttribute(`#filters >> text="${label}"`, 'aria-pressed')) !== 'true') bad('фильтр не отмечен', label);
  if (label === 'Жилые дома') await shot(d, 'sostoyanie-filtr-1440');
}
// контакты и цепочка услуг
await d.goto(`${base}kontakty/`);
const text = await d.textContent('main');
for (const s of [PDF.inn, PDF.ogrn, PDF.mail]) if (!text.includes(s)) bad('нет в контактах', s);
if ((await d.textContent('footer.tail .bar > a:last-of-type')).trim() !== 'На главную ↗') bad('подвал контактов');
if (await d.$('footer.tail .tail-top')) bad('на контактах реквизиты повторены в подвале');
await d.context().grantPermissions(['clipboard-read', 'clipboard-write']); await d.click('#copy');
if (!(await d.evaluate(() => navigator.clipboard.readText())).includes(PDF.ogrn)) bad('реквизиты не копируются');
await d.goto(`${base}uslugi/stroitelno-montazhnye/`);
for (const next of ['protivopozharnye-sistemy', 'otdelochnye', 'inzhenernye-seti', 'stroitelno-montazhnye']) {
  await d.click('.more'); await d.waitForURL(new RegExp(next));
  if ((await d.getAttribute('nav a[aria-current]', 'href')) !== `${root}uslugi/`) bad('в меню не отмечены «Услуги»', next);
}
if ((await d.evaluate(() => getComputedStyle(document.querySelector('.detail .photo')).position)) !== 'sticky') bad('фото направления не закреплено на компьютере');
await d.goto(base);
if (!(await d.textContent('footer.tail .tail-top')).includes(PDF.inn)) bad('в подвале нет реквизитов');
await d.keyboard.press('Tab');
if ((await d.evaluate(() => document.activeElement.textContent)) !== 'К содержимому') bad('первый Tab не ведёт к содержимому');
// прокрутка не перехвачена
for (let i = 0; i < 6; i++) await d.mouse.wheel(0, 300);
if ((await d.evaluate(() => scrollY)) < 500) bad('прокрутка перехвачена');

// мобильное меню
const m = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
await m.goto(`${base}uslugi/otdelochnye/`);
if (await m.isVisible('#nav')) bad('меню видно закрытым');
const focusable = await m.evaluate(() => { const seen = []; for (const a of document.querySelectorAll('#nav a')) { a.focus(); if (document.activeElement === a) seen.push(a.textContent); } return seen; });
if (focusable.length) bad('скрытые ссылки меню получают фокус');
await m.click('#menu');
if (!(await m.isVisible('#nav')) || (await m.getAttribute('#menu', 'aria-expanded')) !== 'true' || (await m.textContent('#menu')) !== 'Закрыть ×') bad('меню не открылось');
await shot(m, 'sostoyanie-menyu-390');
await m.keyboard.press('Escape');
if ((await m.isVisible('#nav')) || (await m.getAttribute('#menu', 'aria-expanded')) !== 'false') bad('меню не закрылось по Esc');
await m.click('#menu'); await m.click('#nav >> text=Объекты'); await m.waitForURL(/obekty/);
if (await m.isVisible('#nav')) bad('меню не закрылось после перехода');
if ((await m.evaluate(() => getComputedStyle(document.querySelector('.tail .phone')).display)) !== 'none') bad('телефон в подвале телефона не скрыт');

// движение: с обычными настройками блок ниже экрана скрыт и проявляется; в конце страницы ничего не остаётся прозрачным
const a = await browser.newPage({ viewport: { width: 1440, height: 900 } });
for (const path of pages) {
  await a.goto(base + path);
  await a.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await a.waitForTimeout(1500);
  const dim = await a.$$eval('main *', (els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.top < innerHeight && r.bottom > 0 && +getComputedStyle(e).opacity < 0.99 && !e.closest('.crumb') && !e.matches('.entry small'); }).length);
  if (dim) bad(path, 'в конце страницы полупрозрачных блоков:', dim);
}
await browser.close();
console.log(problems.length ? problems.join('\n') : `чисто: ${pages.length} страниц × 11 ширин, ссылок ${links.size}`);
process.exit(problems.length ? 1 : 0);
