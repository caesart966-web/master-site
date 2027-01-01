import company from './data/company.json';
import objects from './data/objects.json';
import resources from './data/resources.json';
export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
export const url = (p = '') => base + p.replace(/^\//, '');
export const phone = company.phones[0];
export const objectsWithPhotos = objects.filter((o) => o.slug && o.photos.length);
export const workersTotal = resources.workers.reduce((s, [, n]) => s + n, 0);
