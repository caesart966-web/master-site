import services from '../data/services.json';
import { url, objectsWithPhotos } from '../lib.js';
export const GET = ({ site }) => {
  const paths = ['', 'uslugi/', ...services.map((s) => `uslugi/${s.slug}/`), 'obekty/', ...objectsWithPhotos.map((o) => `obekty/${o.slug}/`), 'o-kompanii/', 'kontakty/'];
  const items = paths.map((p) => `<url><loc>${new URL(url(p), site ?? 'http://localhost').href}</loc></url>`).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${items}</urlset>`, { headers: { 'Content-Type': 'application/xml' } });
};
