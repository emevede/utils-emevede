// Uso sin conexión. Guarda todo el sitio en la primera visita y lo sirve de ahí.
// Las dos líneas que siguen las escribe `npm run version`: no las edites a mano.
const VERSION = 'b61252dfef62';
const ARCHIVOS = ["/correo/","/css/utiles.css","/fuentes/familjen-grotesk.woff2","/fuentes/figtree.woff2","/img/icono-180.png","/img/icono-192.png","/img/icono-512.png","/img/icono.svg","/img/letra-e-invertida.svg","/img/logotipo.svg","/","/js/comun.js","/js/correo.js","/js/externo/qrcode.js","/js/lib/correo.js","/js/lib/dns.js","/js/lib/qr.js","/js/lib/rut.js","/js/lib/utm.js","/js/lib/whatsapp.js","/js/qr.js","/js/rut.js","/js/tienda.js","/js/utm.js","/js/whatsapp.js","/manifest.webmanifest","/privacidad/","/qr/","/rut/","/tienda-en-regla/","/url-ga4/","/whatsapp/"];

const CAJA = `utiles-${VERSION}`;

self.addEventListener('install', ev => {
  // «reload» evita guardar una copia vieja del navegador junto con archivos nuevos.
  ev.waitUntil(caches.open(CAJA).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys().then(claves => Promise.all(claves.filter(c => c.startsWith('utiles-') && c !== CAJA).map(c => caches.delete(c)))));
});

self.addEventListener('fetch', ev => {
  const { request } = ev, url = new URL(request.url);
  // Lo de otros sitios (las consultas de DNS) sigue su camino, sin pasar por acá.
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  const ruta = /^\/(qr|url-ga4|whatsapp|correo|rut|tienda-en-regla|privacidad)$/.test(url.pathname) ? `${url.pathname}/` : url.pathname;
  if (!ARCHIVOS.includes(ruta)) return;
  ev.respondWith(caches.open(CAJA).then(c => c.match(ruta)).then(r => r ?? fetch(request)));
});
