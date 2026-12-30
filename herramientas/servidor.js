// Sirve src/ como lo hace Cloudflare Pages: _headers, _redirects y 404.html.
// Uso: npm run dev            → http://localhost:8120
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const PUERTO = Number(process.env.PORT ?? 8120);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json' };

const coincide = (regla, ruta) => new RegExp(`^${regla.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*')}$`).test(ruta);

async function cabeceras(ruta) {
  const salida = new Map();
  let vale = false;
  for (const linea of (await readFile(join(SRC, '_headers'), 'utf8')).split('\n')) {
    if (!linea.trim() || linea.startsWith('#')) continue;
    if (!/^\s/.test(linea)) { vale = coincide(linea.trim(), ruta); continue; }
    if (!vale) continue;
    const t = linea.trim();
    if (t.startsWith('! ')) { salida.delete(t.slice(2).toLowerCase()); continue; }
    const i = t.indexOf(':'), k = t.slice(0, i).toLowerCase(), v = t.slice(i + 1).trim();
    salida.set(k, salida.has(k) ? `${salida.get(k)}, ${v}` : v);
  }
  return Object.fromEntries(salida);
}

const existe = async r => { try { return await stat(r); } catch { return null; } };

createServer(async (pedido, res) => {
  const url = new URL(pedido.url, 'http://x');
  const ruta = decodeURIComponent(url.pathname);
  for (const linea of (await readFile(join(SRC, '_redirects'), 'utf8')).split('\n').filter(Boolean)) {
    const [de, a, codigo] = linea.split(/\s+/);
    if (coincide(de, ruta)) { res.writeHead(Number(codigo), { location: a }).end(); return; }
  }
  let archivo = join(SRC, normalize(ruta)), codigo = 200;
  const s = await existe(archivo);
  if (s?.isDirectory()) {
    if (!ruta.endsWith('/')) { res.writeHead(308, { location: `${ruta}/${url.search}` }).end(); return; }
    archivo = join(archivo, 'index.html');
  }
  if (!archivo.startsWith(SRC) || /\/_(headers|redirects)$/.test(archivo) || !(await existe(archivo))?.isFile()) { archivo = join(SRC, '404.html'); codigo = 404; }
  const cuerpo = await readFile(archivo), tipo = TIPOS[extname(archivo)] ?? 'application/octet-stream';
  const comprimir = /text|xml|json/.test(tipo) && /gzip/.test(pedido.headers['accept-encoding'] ?? '');
  res.writeHead(codigo, { 'content-type': tipo, 'cache-control': 'public, max-age=0, must-revalidate', ...(comprimir && { 'content-encoding': 'gzip' }), ...(await cabeceras(ruta)) });
  res.end(comprimir ? gzipSync(cuerpo) : cuerpo);
}).listen(PUERTO, () => console.log(`http://localhost:${PUERTO}`));
