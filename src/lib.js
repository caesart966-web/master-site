import company from './data/company.json';
import resources from './data/resources.json';
export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
export const url = (p = '') => base + p.replace(/^\//, '');
export const phone = company.phones[0];
export const workersTotal = resources.workers.reduce((s, w) => s + w.count, 0);
export const pad2 = (n) => String(n).padStart(2, '0');
// MOCKUP=1 — сборка для сверки с эталонами: без добавок заказчика сверх макета
export const mockup = import.meta.env.MOCKUP === '1' || process.env.MOCKUP === '1';
