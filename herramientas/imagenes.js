// Genera las imágenes para redes (1200 × 630) y los íconos en PNG. Uso: npm run imagenes
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const PIEZAS = {
  portada: 'Herramientas gratuitas para tu empresa', qr: 'Generador de códigos QR', utm: 'Direcciones con UTM para Google Analytics',
  whatsapp: 'Enlace de WhatsApp con mensaje', correo: '¿Quién puede enviar correos con tu nombre?', rut: 'Validador de RUT', tienda: '¿Tu tienda está en regla?',
};
const b64 = (a, tipo) => `data:${tipo};base64,${readFileSync(SRC + a).toString('base64')}`;
const nav = await chromium.launch(), pag = await nav.newPage({ viewport: { width: 1200, height: 630 } });
mkdirSync(`${SRC}img/redes`, { recursive: true });
for (const [nombre, titulo] of Object.entries(PIEZAS)) {
  await pag.setContent(`<style>@font-face{font-family:F;src:url(${b64('fuentes/familjen-grotesk.woff2', 'font/woff2')});font-weight:400 700}
    body{margin:0;width:1200px;height:630px;background:#20140f;color:#fff;font:700 92px/1 F;letter-spacing:-.03em;position:relative;overflow:hidden}
    h1{font:inherit;margin:0;position:absolute;left:72px;top:72px;width:760px;text-wrap:balance}
    .e{position:absolute;right:0;bottom:-110px;width:320px}.l{position:absolute;left:72px;bottom:64px;width:230px}</style>
    <h1>${titulo}</h1><img class="e" src="${b64('img/letra-e-invertida.svg', 'image/svg+xml')}"><img class="l" src="${b64('../herramientas/logotipo-invertido.svg', 'image/svg+xml')}">`);
  await pag.evaluate(() => document.fonts.ready);
  await pag.screenshot({ path: `${SRC}img/redes/${nombre}.png` });
}
for (const lado of [180, 192, 512]) {
  await pag.setViewportSize({ width: lado, height: lado });
  await pag.setContent(`<style>body{margin:0;background:#d4311c}img{display:block;width:100vw}</style><img src="${b64('img/icono.svg', 'image/svg+xml')}">`);
  await pag.screenshot({ path: `${SRC}img/icono-${lado}.png` });
}
await nav.close();
