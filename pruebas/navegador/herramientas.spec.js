import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { leerConLosDos } from '../lectores.js';
import { simularDns } from './ayuda.js';

const enviar = page => page.locator('form button[type=submit]').click();

/** Abre un archivo descargado en el navegador y devuelve sus píxeles. */
async function pixeles(page, archivo, tipo) {
  const datos = `data:${tipo};base64,${readFileSync(archivo).toString('base64')}`;
  const pestana = await page.context().newPage(); // en blanco: sin la política del sitio
  const r = await pestana.evaluate(async src => {
    const i = new Image(); i.src = src; await i.decode();
    const c = document.createElement('canvas'); c.width = c.height = Math.min(1200, i.naturalWidth);
    const x = c.getContext('2d'); x.drawImage(i, 0, 0, c.width, c.height);
    return { ancho: i.naturalWidth, width: c.width, height: c.height, data: [...x.getImageData(0, 0, c.width, c.height).data] };
  }, datos);
  await pestana.close();
  return { ...r, data: new Uint8ClampedArray(r.data), colorSpace: 'srgb' };
}

test('QR de Wi-Fi: los archivos descargados se leen con dos lectores', async ({ page }) => {
  await page.goto('/qr/');
  await page.locator('.fichas label', { hasText: 'Wi-Fi' }).click();
  await page.fill('#red', 'Café Ñandú');
  await page.fill('#clave', 'a;b,c:d\\e"f!@#$%&');
  await page.locator('summary').click();
  await page.selectOption('#nivel', 'Q');
  await page.locator('#oscuro').fill('#4b1024');
  await enviar(page);
  await expect(page.locator('#titulo-resultado')).toBeFocused();
  await expect(page.locator('#secreto')).toBeVisible();
  const esperado = 'WIFI:T:WPA;S:Café Ñandú;P:a\\;b\\,c\\:d\\\\e\\"f!@#$%&;;';
  await expect(page.locator('#contenido')).toHaveText(esperado);
  for (const [boton, tipo] of [['#svg', 'image/svg+xml'], ['#png', 'image/png']]) {
    const [bajada] = await Promise.all([page.waitForEvent('download'), page.click(boton)]);
    expect(bajada.suggestedFilename()).toBe(`codigo-qr-wifi.${tipo.includes('svg') ? 'svg' : 'png'}`);
    const imagen = await pixeles(page, await bajada.path(), tipo);
    if (tipo === 'image/png') expect(imagen.ancho).toBeGreaterThanOrEqual(2400);
    expect(await leerConLosDos(imagen)).toEqual({ jsqr: esperado, jsqrTexto: esperado, zxing: esperado });
  }
});

test('QR: poco contraste no se descarga', async ({ page }) => {
  await page.goto('/qr/');
  await page.fill('#direccion', 'example.com');
  await page.locator('summary').click();
  await page.locator('#oscuro').fill('#ffcc00');
  await enviar(page);
  await expect(page.locator('#contraste')).toContainText('Contraste bajo');
  await expect(page.locator('#svg')).toBeDisabled();
  await page.locator('#oscuro').fill('#000000');
  await expect(page.locator('#svg')).toBeEnabled();
});

test('errores: se explican, llevan al campo y se corrigen al escribir', async ({ page }) => {
  await page.goto('/url-ga4/');
  await enviar(page);
  await expect(page.locator('#direccion')).toBeFocused();
  await expect(page.locator('#direccion')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#source-error')).toContainText('instagram');
  await page.fill('#direccion', 'example.com');
  await expect(page.locator('#direccion-error')).toBeHidden();
  await page.fill('#source', 'Boletín Marzo');
  await expect(page.locator('#source-queda')).toHaveText('Queda así: boletin-marzo');
});

test('de UTM a QR sin pasar por la barra de direcciones', async ({ page }) => {
  await page.goto('/url-ga4/');
  await page.getByRole('button', { name: 'Un volante impreso' }).click();
  await page.getByRole('button', { name: 'Hacer un código QR' }).click();
  await expect(page).toHaveURL(/\/qr\/$/);
  await expect(page.locator('#contenido')).toHaveText('https://www.example.com/?utm_source=volante&utm_medium=qr&utm_campaign=vuelta-a-clases');
  await page.reload();
  await expect(page.locator('#resultado')).toBeHidden();
});

test('todo con el teclado: enlace de WhatsApp', async ({ page, browserName }) => {
  await page.goto('/whatsapp/');
  await page.locator('#telefono').focus();
  await page.keyboard.type('099 000 000');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Hola');
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('#salida')).toHaveText('https://wa.me/59899000000?text=Hola');
  await expect(page.locator('#titulo-resultado')).toBeFocused();
});

test('copiar avisa si el navegador no deja', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error()) } }));
  await page.goto('/whatsapp/');
  await page.fill('#telefono', '099000000');
  await enviar(page);
  await page.click('#copiar');
  await expect(page.getByRole('status').filter({ hasText: 'Seleccioná el texto' })).toBeVisible();
});

test('RUT: bien, mal y vacío', async ({ page }) => {
  await page.goto('/rut/');
  await enviar(page);
  await expect(page.locator('#rut-error')).toContainText('12 dígitos');
  await page.fill('#rut', '21 077872 001 2');
  await expect(page.locator('#cartel')).toContainText('está bien formado');
  await expect(page.locator('#alcance')).toBeVisible();
  await page.fill('#rut', '21 077872 001 3');
  await expect(page.locator('#cartel')).toContainText('no coincide');
  await expect(page.locator('#alcance')).toBeHidden();
});

test('correo: consulta solo el dominio y lo explica', async ({ page }) => {
  const pedidos = await simularDns(page);
  await page.goto('/correo/');
  expect(pedidos).toEqual([]);
  await page.fill('#dominio', 'ana.perez@example.com');
  await enviar(page);
  await expect(page.locator('#cartel')).toContainText('solo observa');
  await expect(page.locator('#autorizados')).toContainText('Google Workspace');
  expect(new Set(pedidos)).toEqual(new Set(['example.com', '_dmarc.example.com', '_spf.google.com']));
});

test('correo: si el DNS falla, dice que no se sabe', async ({ page }) => {
  await simularDns(page, 'caido');
  await page.goto('/correo/');
  await page.fill('#dominio', 'example.com');
  await enviar(page);
  await expect(page.locator('#cartel')).toContainText('No lo pudimos confirmar');
  await expect(page.locator('#que-hacer')).toBeHidden();
});

test('correo: un registro con HTML se muestra como texto', async ({ page }) => {
  await simularDns(page, { 'example.com': 'v=spf1 include:<img/src=x> -all', '_dmarc.example.com': 'v=DMARC1; p=none; x=<b>hola</b>' });
  await page.goto('/correo/');
  await page.fill('#dominio', 'example.com');
  await enviar(page);
  await page.locator('#ver-registros summary').click();
  await expect(page.locator('#registros')).toContainText('<b>hola</b>');
  await expect(page.locator('#resultado img, #resultado b')).toHaveCount(0);
});

test('tienda: cuenta, lista lo pendiente y se borra', async ({ page }) => {
  await page.goto('/tienda-en-regla/');
  for (let i = 1; i <= 11; i++) await page.locator(`input[name=p${i}][value=${i === 4 ? 'no' : 'si'}]`).check();
  await expect(page.locator('#cuenta')).toHaveText('10 de 11 en orden. 1 para revisar.');
  await expect(page.locator('#pendientes li')).toHaveText(['Actualizar las condiciones: el plazo es de 10 días corridos.']);
  await page.locator('input[name=p4][value=si]').check();
  await expect(page.locator('#completa')).toBeVisible();
  await page.click('#limpiar');
  await expect(page.locator('#cuenta')).toHaveText('Son 11 puntos.');
});
