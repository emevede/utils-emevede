import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { contenido, contenidoWifi, contraste, ladoMinimo, matriz, normalizarDireccion, svg } from '../../src/js/lib/qr.js';
import { leerConLosDos, pintar } from '../lectores.js';

const abrirWifi = t => Object.fromEntries([...t.slice(5).matchAll(/([A-Z]):((?:\\.|[^;\\])*);/g)].map(([, k, v]) => [k, v.replace(/\\(.)/g, '$1')]));

const CASOS = {
  dirección: ['direccion', { direccion: 'www.example.com/menú?mesa=4&día=1' }],
  'texto con tildes y eñes': ['texto', { texto: 'Mañana abrimos: ñandú, pingüino, ¿qué tal?\nÁÉÍÓÚ Ñ €' }],
  'solo tildes': ['texto', { texto: 'áéíóúñ' }],
  'Wi-Fi con símbolos': ['wifi', { red: 'Café Ñandú; "patio"', clave: 'a;b,c:d\\e"f!@#$%&/()=?' }],
  'Wi-Fi con eñe en la clave': ['wifi', { red: 'Visitas', clave: 'contraseña-ñ' }],
  'Wi-Fi abierta y oculta': ['wifi', { red: 'Visitas', abierta: true, oculta: true }],
  WhatsApp: ['whatsapp', { telefono: '099 000 000', mensaje: 'Hola, ¿tienen ñoquis?' }],
};
for (const [nombre, [tipo, datos]] of Object.entries(CASOS)) for (const nivel of 'LMQH') {
  test(`dos lectores leen: ${nombre}, corrección ${nivel}`, async () => {
    const { contenido: texto } = contenido(tipo, datos);
    const r = await leerConLosDos(pintar(matriz(texto, nivel)));
    assert.deepEqual(r, { jsqr: texto, jsqrTexto: texto, zxing: texto });
  });
}

test('el Wi-Fi vuelve igual después de quitar los escapes', () => {
  const red = 'Red;con,todo:"y\\más"', clave = '\\;,:"claveñ1';
  const v = abrirWifi(contenidoWifi({ red, clave }).contenido);
  assert.deepEqual(v, { T: 'WPA', S: red, P: clave });
});

test('Wi-Fi: red vacía, red larga, clave corta', () => {
  assert.ok(contenidoWifi({ red: ' ', clave: '12345678' }).errores.red);
  assert.ok(contenidoWifi({ red: 'ñ'.repeat(17), clave: '12345678' }).errores.red);
  assert.ok(contenidoWifi({ red: 'x', clave: '1234567' }).errores.clave);
  assert.ok(contenidoWifi({ red: 'x' }).errores.clave);
  assert.equal(contenidoWifi({ red: 'x', abierta: true }).contenido, 'WIFI:T:nopass;S:x;;');
});

test('direcciones: completa https y rechaza lo que no es una página', () => {
  assert.equal(normalizarDireccion('example.com').valor, 'https://example.com/');
  assert.equal(normalizarDireccion('http://example.com:8080/a').segura, false);
  for (const mala of ['', 'hola', 'javascript:alert(1)', 'mailto:ana@example.com', 'https://ana:clave@example.com', 'exa mple.com', 'data:text/html,x', 'https://']) assert.ok(normalizarDireccion(mala).error, mala);
});

test('contraste: exige 4,5 y que el código sea más oscuro que el fondo', () => {
  assert.equal(contraste('#000000', '#ffffff').razon, 21);
  assert.ok(contraste('#20140f', '#bcddf2').sirve);
  assert.ok(!contraste('#ffffff', '#000000').sirve);
  assert.ok(contraste('#ffffff', '#000000').invertido);
  assert.ok(!contraste('#888888', '#ffffff').sirve);
});

test('lo que no entra devuelve nulo', () => assert.equal(matriz('x'.repeat(3000), 'H'), null));
test('el SVG no acepta otra cosa que colores', () => assert.throws(() => svg(matriz('a'), { oscuro: '"/><script>' })));
test('nunca recomienda menos de 2 cm', () => { assert.equal(ladoMinimo(matriz('a')), 2); assert.ok(ladoMinimo(matriz('x'.repeat(500))) > 3); });
test('la biblioteca copiada es la de npm', () => assert.equal(readFileSync('src/js/externo/qrcode.js', 'utf8'), readFileSync('node_modules/qrcode-generator/dist/qrcode.mjs', 'utf8')));
