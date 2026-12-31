import company from './data/company.json';
import objects from './data/objects.json';
import sizes from './data/photo-sizes.json';
import alts from './data/photo-alts.json';
import resources from './data/resources.json';
export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
export const url = (p = '') => base + p.replace(/^\//, '');
export const phone = company.phones[0];
export const alt = (n) => alts[n] ?? 'Фото с объекта компании';
export const objectsWithPhotos = objects.filter((o) => o.slug && o.photos.length);
export const workersTotal = resources.workers.reduce((s, [, n]) => s + n, 0);
export function photo(n) {
  const s = sizes[n];
  const id = String(n).padStart(2, '0');
  const file = (w) => url(`img/foto-${id}-${w}.webp`);
  return { src: file(s.widths.at(-1)), srcset: s.widths.map((w) => `${file(w)} ${w}w`).join(', '), width: s.w, height: s.h };
}
// Фото для главной, объект которых заказчик ещё не назвал. На опубликованном сайте не показываются.
export const unsigned = company.published ? [] : [8, 21, 15];
