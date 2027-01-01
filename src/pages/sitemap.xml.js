import { execSync } from 'node:child_process';
import services from '../data/services.json';
import { url } from '../lib.js';
// lastmod — дата последнего коммита, а не сборки: иначе каждая публикация «меняла» бы все страницы.
let lastmod = '';
try { lastmod = execSync('git log -1 --format=%cs', { encoding: 'utf8' }).trim(); } catch {}
export const GET = ({ site }) => {
  const paths = ['', 'uslugi/', ...services.map((s) => `uslugi/${s.slug}/`), 'obekty/', 'o-kompanii/', 'resursy/', 'kontakty/'];
  const items = paths.map((p) => `<url><loc>${new URL(url(p), site ?? 'http://localhost').href}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${items}</urlset>`, { headers: { 'Content-Type': 'application/xml' } });
};
