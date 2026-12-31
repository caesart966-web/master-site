import company from '../data/company.json';
import { url } from '../lib.js';
export const GET = ({ site }) =>
  new Response(company.published
    ? `User-agent: *\nAllow: /\n${site ? `Sitemap: ${new URL(url('sitemap.xml'), site).href}\n` : ''}`
    : 'User-agent: *\nDisallow: /\n');
