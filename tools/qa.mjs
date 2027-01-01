// Сверка с эталонами макета: снимает 10 страниц в окнах 1440×900 и 390×844.
// node tools/qa.mjs <адрес сайта с базовым путём> <папка вывода> [proto]
//   proto — снять сам образец (Site/*.html), чтобы сравнить вёрстку в одном и том же браузере.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , base, out, mode] = process.argv;
const PAGES = [
  ['01-index', '', 'index.html'], ['02-services', 'uslugi/', 'services.html'],
  ['03-construction', 'uslugi/stroitelno-montazhnye/', 'construction.html'], ['04-fire', 'uslugi/protivopozharnye-sistemy/', 'fire.html'],
  ['05-finishing', 'uslugi/otdelochnye/', 'finishing.html'], ['06-engineering', 'uslugi/inzhenernye-seti/', 'engineering.html'],
  ['07-projects', 'obekty/', 'projects.html'], ['08-about', 'o-kompanii/', 'about.html'],
  ['09-team', 'resursy/', 'team.html'], ['10-contacts', 'kontakty/', 'contacts.html'],
];
const browser = await chromium.launch();
const report = [];
for (const [dir, width, height] of [['Desktop', 1440, 900], ['Mobile', 390, 844]]) {
  mkdirSync(`${out}/${dir}`, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  for (const [name, path, file] of PAGES) {
    errors.length = 0;
    await page.goto(base + (mode === 'proto' ? file : path), { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      await document.fonts.ready;
      // дождаться фоновых картинок из CSS
      const urls = new Set();
      for (const el of document.querySelectorAll('*')) for (const pseudo of [null, '::before'])
        for (const m of getComputedStyle(el, pseudo).backgroundImage.matchAll(/url\("?([^")]+)"?\)/g)) urls.add(m[1]);
      await Promise.all([...urls].map((u) => { const i = new Image(); i.src = u; return i.decode().catch(() => {}); }));
      await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
      scrollTo(0, 0);
    });
    await page.mouse.move(0, 0);
    const m = await page.evaluate(() => {
      const tail = document.querySelector('footer.tail') ?? document.querySelector('body > footer');
      const h1 = document.querySelector('h1');
      return {
        height: Math.round(tail.getBoundingClientRect().bottom + scrollY),
        scrollWidth: document.documentElement.scrollWidth,
        fonts: { text: document.fonts.check('16px M'), bold: document.fonts.check('700 16px M'), brand: document.fonts.check('600 19px Brand') },
        h1: h1 && [h1.textContent.trim().slice(0, 40), getComputedStyle(h1).fontSize, Math.round(h1.getBoundingClientRect().height)],
        h1count: document.querySelectorAll('h1').length,
      };
    });
    await page.screenshot({ path: `${out}/${dir}/${name}.jpg`, type: 'jpeg', quality: 92, fullPage: false, clip: { x: 0, y: 0, width, height: m.height } , ...(m.height > height ? { fullPage: true } : {}) });
    report.push({ dir, name, path, ...m, errors: [...errors] });
  }
  await ctx.close();
}
await browser.close();
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
for (const r of report) console.log(r.dir.padEnd(8), r.name.padEnd(16), String(r.height).padStart(5), 'ширина', r.scrollWidth, r.fonts.text && r.fonts.bold && r.fonts.brand ? 'шрифты ок' : 'ШРИФТЫ!', r.errors.length ? r.errors.join('; ') : '');
