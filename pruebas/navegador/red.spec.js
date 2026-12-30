// Privacidad y uso sin conexión.
import { expect, test } from '@playwright/test';
import { PAGINAS, simularDns, usar } from './ayuda.js';

const HERRAMIENTAS = PAGINAS.slice(1, 7);

for (const ruta of HERRAMIENTAS) test(`${ruta}: usarla no envía nada`, async ({ page }) => {
  await page.goto(ruta);
  await page.evaluate(() => navigator.serviceWorker.ready); // la copia para usar sin conexión se baja al abrir
  const pedidos = [];
  page.context().on('request', r => pedidos.push(r.url()));
  await usar(page, ruta);
  await page.waitForTimeout(400);
  const afuera = pedidos.filter(u => !u.startsWith('blob:'));
  if (ruta === '/correo/') expect(afuera.every(u => /^https:\/\/(cloudflare-dns\.com|dns\.google)\/[a-z-]+\?name=[\w.%]+&type=TXT$/.test(u) && !u.includes('ana'))).toBe(true);
  else expect(afuera).toEqual([]);
  expect(await page.context().cookies()).toEqual([]);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});

test('la política del sitio impide enviar, aunque el código lo intente', async ({ page }) => {
  const salir = url => page.evaluate(u => fetch(u, { mode: 'no-cors' }).then(() => 'salió', () => 'frenado'), url);
  await page.route('https://otro.test/**', r => r.fulfill({ body: 'x' }));
  await simularDns(page);
  await page.goto('/qr/');
  expect(await salir('https://otro.test/')).toBe('frenado');
  expect(await salir('https://dns.google/resolve?name=example.com')).toBe('frenado');
  await page.goto('/correo/');
  expect(await salir('https://otro.test/')).toBe('frenado');
  expect(await salir('https://dns.google/resolve?name=example.com')).toBe('salió');
});

test('después de una sola visita, todas funcionan sin conexión', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  for (const ruta of HERRAMIENTAS.filter(r => r !== '/correo/')) {
    await page.goto(`${ruta}?utm_source=prueba`);
    expect(await usar(page, ruta), ruta).toBe(true);
  }
  await page.goto('/correo/');
  await page.fill('#dominio', 'example.com');
  await page.click('#revisar');
  await expect(page.locator('#estado')).toContainText('No hay conexión');
});

test('la dirección vieja del QR lleva a la nueva', async ({ page }) => {
  await page.goto('/qr-code-gen/');
  await expect(page).toHaveURL(/\/qr\/$/);
});

test('se imprime solo la lista, con su resultado y su fuente', async ({ page }) => {
  await page.goto('/tienda-en-regla/');
  await usar(page, '/tienda-en-regla/');
  await page.emulateMedia({ media: 'print' });
  for (const s of ['.arriba', '.cierre', '.pie', '#imprimir']) await expect(page.locator(s)).toBeHidden();
  await expect(page.locator('#pendientes')).toBeVisible();
  await expect(page.getByRole('link', { name: /Ley 20\.531/ })).toBeVisible();
});
