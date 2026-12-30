import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

const paginas = readdirSync('src', { recursive: true }).filter(a => a.endsWith('.html')).map(a => [a, readFileSync(`src/${a}`, 'utf8')]);
const parte = (t, etiqueta) => t.match(new RegExp(`<${etiqueta}[ >][\\s\\S]*?</${etiqueta}>`))[0];
const visible = t => t.replace(/<head>[\s\S]*?<\/head>|<[^>]+>/g, ' ');

test('todas las páginas comparten cabecera y pie', () => {
  assert.equal(paginas.length, 9);
  for (const e of ['header', 'footer']) assert.equal(new Set(paginas.map(([, t]) => parte(t, e))).size, 1, e);
});
for (const [archivo, t] of paginas) test(`${archivo}: título, enlaces, una invitación y sin código suelto`, () => {
  assert.equal(t.match(/<h1/g).length, 1);
  assert.match(t, /<html lang="es-UY">/);
  assert.ok(t.match(/<title>(.*?)<\/title>/)[1].length <= 70);
  assert.ok(t.match(/name="description" content="(.*?)"/)[1].length <= 160);
  assert.doesNotMatch(t, /<style|style="| on[a-z]+="|<script(?![^>]*src=)/);
  const ids = [...t.matchAll(/ id="(.*?)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'hay un id repetido');
  for (const [, destino] of t.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    const r = `src${destino}${destino.endsWith('/') ? 'index.html' : ''}`;
    assert.ok(existsSync(r), `no existe ${destino}`);
  }
  assert.ok((t.match(/class="cierre"/g) ?? []).length <= 1);
});
test('estilo: sin exclamaciones ni emojis', () => {
  for (const [archivo, t] of paginas) assert.doesNotMatch(visible(t), /¡|!|\p{Extended_Pictographic}/u, archivo);
});
test('títulos y descripciones no se repiten', () => {
  for (const r of [/<title>(.*?)</, /name="description" content="(.*?)"/]) assert.equal(new Set(paginas.map(([, t]) => t.match(r)[1])).size, paginas.length);
});
test('la lista de archivos sin conexión está al día', () => { execFileSync('node', ['herramientas/version.js', '--ver'], { stdio: 'pipe' }); });
test('el mapa del sitio nombra a todas las páginas', () => {
  const mapa = readFileSync('src/sitemap.xml', 'utf8');
  for (const [a] of paginas.filter(([a]) => a !== '404.html')) assert.ok(mapa.includes(`<loc>https://utiles.emevede.com/${a.replace('index.html', '')}</loc>`), a);
});
test('solo la página de correo puede consultar afuera', () => {
  const h = readFileSync('src/_headers', 'utf8');
  const [general, correo] = h.split('/correo/*');
  assert.match(general, /connect-src 'self';/);
  assert.match(correo, /! Content-Security-Policy\n[^\n]*connect-src 'self' https:\/\/cloudflare-dns\.com https:\/\/dns\.google;/);
});
