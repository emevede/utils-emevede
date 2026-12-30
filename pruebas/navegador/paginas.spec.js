// Lo que vale para todas las páginas: letra, zonas para tocar, desborde, accesibilidad y consola.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { ANCHOS, PAGINAS, usar } from './ayuda.js';

function mirar({ LETRA, TOQUE }) {
  const fallas = [], nombre = n => `"${(n.textContent || n.value || n.id || n.tagName).trim().slice(0, 40)}"`;
  for (const n of document.querySelectorAll('body *')) {
    if (!n.checkVisibility() || n.closest('svg, .saltar')) continue;
    const escribe = n.matches('input:not([type=radio],[type=checkbox],[type=color]),textarea,select') || [...n.childNodes].some(x => x.nodeType === 3 && x.textContent.trim());
    const letra = parseFloat(getComputedStyle(n).fontSize);
    if (escribe && letra < LETRA) fallas.push(`${nombre(n)}: letra de ${letra} px`);
    const enTexto = n.matches('p a, li a:not(.indice a)');
    if (!enTexto && n.matches('a,button,summary,textarea,select,.marcar,.fichas label,input:not([type=radio],[type=checkbox])')) {
      const { width, height } = n.getBoundingClientRect();
      if (Math.min(width, height) < TOQUE) fallas.push(`${nombre(n)}: ${Math.round(width)} × ${Math.round(height)} px para tocar`);
    }
  }
  if (document.documentElement.scrollWidth > innerWidth) fallas.push(`se sale: ${document.documentElement.scrollWidth} px de ${innerWidth}`);
  return fallas;
}

for (const ancho of ANCHOS) for (const ruta of PAGINAS) test(`${ruta} a ${ancho} px`, async ({ page }) => {
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  page.on('console', m => m.type() === 'error' && ruta !== '/nada' && errores.push(m.text()));
  await page.setViewportSize({ width: ancho, height: 800 });
  await page.goto(ruta);
  for (const momento of ['al abrir', 'con resultado']) {
    if (momento === 'con resultado' && !(await usar(page, ruta))) break;
    expect(await page.evaluate(mirar, { LETRA: 16, TOQUE: 44 }), momento).toEqual([]);
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
    expect(axe.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(' ')}`), momento).toEqual([]);
  }
  expect(errores).toEqual([]);
});
