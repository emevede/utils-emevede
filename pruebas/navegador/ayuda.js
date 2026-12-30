import { expect } from '@playwright/test';

export const ANCHOS = [360, 390, 1440];
export const PAGINAS = ['/', '/qr/', '/url-ga4/', '/whatsapp/', '/correo/', '/rut/', '/tienda-en-regla/', '/privacidad/', '/nada'];

/** DNS simulado con el formato de la documentación. Ninguna prueba llama al servicio verdadero. */
export async function simularDns(page, zona = { 'example.com': 'v=spf1 include:_spf.google.com -all', '_spf.google.com': 'v=spf1 ip4:192.0.2.0/24 ~all', '_dmarc.example.com': 'v=DMARC1; p=none; rua=mailto:d@example.com' }) {
  const pedidos = [];
  await page.route(/cloudflare-dns\.com|dns\.google/, ruta => {
    const u = new URL(ruta.request().url()), nombre = u.searchParams.get('name');
    pedidos.push(nombre);
    if (zona === 'caido') return ruta.abort();
    const dato = zona[nombre];
    return ruta.fulfill({ headers: { 'access-control-allow-origin': '*', 'content-type': 'application/dns-json' }, body: JSON.stringify({ Status: dato ? 0 : 3, Answer: dato ? [{ name: nombre, type: 16, TTL: 300, data: `"${dato}"` }] : undefined }) });
  });
  return pedidos;
}

/** Usa la herramienta de cada página. Devuelve falso si no hay nada para usar. */
export async function usar(page, ruta) {
  const enviar = () => page.locator('form button[type=submit]').click();
  if (ruta === '/qr/') { await page.fill('#direccion', 'www.example.com/menú'); await page.locator('summary').click(); await enviar(); }
  else if (ruta === '/url-ga4/') await page.getByRole('button', { name: 'Una publicación en Instagram' }).click();
  else if (ruta === '/whatsapp/') { await page.fill('#telefono', '2900 0000'); await page.fill('#mensaje', 'Hola, ¿qué tal?'); await enviar(); }
  else if (ruta === '/correo/') { await simularDns(page); await page.fill('#dominio', 'ana@example.com'); await enviar(); await expect(page.locator('#resultado')).toBeVisible(); await page.locator('#ver-registros summary').click(); }
  else if (ruta === '/rut/') { await page.fill('#rut', '210778720013'); await enviar(); }
  else if (ruta === '/tienda-en-regla/') { for (const [i, v] of [[1, 'si'], [2, 'no'], [11, 'na']]) await page.locator(`input[name=p${i}][value=${v}]`).check(); return true; }
  else return false;
  await expect(page.locator('#resultado')).toBeVisible();
  return true;
}
