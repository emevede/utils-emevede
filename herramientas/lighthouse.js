// Mide cada página como en un celular. Uso: con `npm run dev` andando, npm run lighthouse [ruta…]
// Sale con error si accesibilidad baja de 100 o lo demás de 95. En /404 no se exige SEO: no se indexa.
import { launch } from 'chrome-launcher';
import lighthouse from 'lighthouse';
import { chromium } from '@playwright/test';

const BASE = process.env.BASE ?? 'http://localhost:8120';
const rutas = process.argv.length > 2 ? process.argv.slice(2) : ['/', '/qr/', '/url-ga4/', '/whatsapp/', '/correo/', '/rut/', '/tienda-en-regla/', '/privacidad/', '/404.html'];
const chrome = await launch({ chromePath: chromium.executablePath(), chromeFlags: ['--headless=new'] });
let mal = false;
for (const r of rutas) {
  const { lhr } = await lighthouse(BASE + r, { port: chrome.port, onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'], logLevel: 'error' });
  const n = Object.fromEntries(Object.entries(lhr.categories).map(([k, c]) => [k, Math.round(c.score * 100)]));
  const bajo = Object.entries(n).some(([k, v]) => v < (k === 'accessibility' ? 100 : 95) && !(k === 'seo' && r === '/404.html'));
  mal ||= bajo;
  console.log(r.padEnd(20), `rendimiento ${n.performance}  accesibilidad ${n.accessibility}  prácticas ${n['best-practices']}  SEO ${n.seo}  LCP ${Math.round(lhr.audits['largest-contentful-paint'].numericValue)} ms`, bajo ? 'NO ALCANZA' : '');
  for (const a of Object.values(lhr.audits)) if (a.score !== null && a.score < 0.9 && !['notApplicable', 'informative', 'manual'].includes(a.scoreDisplayMode)) console.log('   -', a.id, a.displayValue ?? '');
}
await chrome.kill();
process.exit(mal ? 1 : 0);
