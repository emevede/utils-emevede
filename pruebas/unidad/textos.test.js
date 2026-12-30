import assert from 'node:assert/strict';
import { test } from 'node:test';
import { direccionUtm, normalizarNombre } from '../../src/js/lib/utm.js';
import { enlaceWhatsapp, normalizarTelefono } from '../../src/js/lib/whatsapp.js';
import { validarRut } from '../../src/js/lib/rut.js';

test('celulares uruguayos escritos de muchas formas', () => {
  for (const t of ['099000000', '099 000 000', '099-000-000', '99000000', '+598 99 000 000', '+598 099 000 000', '598 99000000', '00598 99 000 000', '(099) 000.000']) assert.equal(normalizarTelefono(t).valor, '59899000000', t);
});
test('fijos y otros países, con aviso', () => {
  assert.equal(normalizarTelefono('2900 0000').clase, 'fijo');
  assert.equal(enlaceWhatsapp('2900 0000').avisos.length, 1);
  assert.equal(normalizarTelefono('+54 9 11 0000 0000').valor, '5491100000000');
});
test('teléfonos que no sirven', () => {
  for (const t of ['', '099 000', '099 000 0000', '090 000 000', 'hola', '12345', '+1', '54 9 11 0000 0000']) assert.ok(normalizarTelefono(t).error, t);
  assert.match(normalizarTelefono('099 000').error, /Escribiste 6/);
});
test('el mensaje conserva tildes, saltos, símbolos y emojis', () => {
  const m = 'Hola, ¿qué tal?\nQuiero 1 & 2 #3 + ñ 50% 🧀';
  assert.equal(new URL(enlaceWhatsapp('099000000', m).enlace).searchParams.get('text'), m);
  assert.equal(enlaceWhatsapp('099000000', '  ').enlace, 'https://wa.me/59899000000');
  assert.doesNotThrow(() => enlaceWhatsapp('099000000', 'roto \ud800'));
});

const base = { direccion: 'example.com', source: 'instagram', medium: 'social', campaign: 'Vuelta a Clases' };
test('nombres UTM: una sola forma', () => {
  assert.equal(normalizarNombre('  Promoción de Año  Nuevo! '), 'promocion-de-ano-nuevo');
  assert.equal(normalizarNombre('paid_social'), 'paid_social');
  assert.equal(normalizarNombre('{{campaign.name}}'), '{{campaign.name}}');
  assert.equal(normalizarNombre('{campaignid}'), '{campaignid}');
});
test('UTM: respeta parámetros y ancla, y reemplaza los viejos', () => {
  assert.equal(direccionUtm(base).direccion, 'https://example.com/?utm_source=instagram&utm_medium=social&utm_campaign=vuelta-a-clases');
  const r = direccionUtm({ ...base, direccion: 'https://example.com/a?id=7&x=a%20b&UTM_Source=viejo&utm_source=viejo#precio' });
  assert.equal(r.direccion, 'https://example.com/a?id=7&x=a%20b&utm_source=instagram&utm_medium=social&utm_campaign=vuelta-a-clases#precio');
  assert.equal(r.avisos.length, 1);
});
test('UTM: faltantes, datos personales y fuente en lugar de medio', () => {
  assert.deepEqual(Object.keys(direccionUtm({}).errores), ['direccion', 'source', 'medium', 'campaign']);
  for (const malo of ['ana@example.com', '099 000 000', '+598 99000000', '1.234.567-8']) assert.ok(direccionUtm({ ...base, content: malo }).errores.content, malo);
  assert.ok(direccionUtm({ ...base, campaign: '¡¿!?' }).errores.campaign);
  assert.match(direccionUtm({ ...base, medium: 'Instagram' }).avisos[0], /fuente/);
  assert.match(direccionUtm({ ...base, source: 'google', medium: 'cpc' }).avisos[0], /Google Ads/);
});

// UTE y Antel, publicados por organismos. Las direcciones están en docs/fuentes.md.
const PUBLICOS = ['210778720012', '211003420017'];
test('RUT publicados por organismos', () => {
  for (const n of PUBLICOS) assert.ok(validarRut(n).valido, n);
  for (const t of ['21 077872 001 2', '21-077872-001-2', '210.778.720.012', 'UY210778720012']) assert.ok(validarRut(t).valido, t);
});
test('detecta cualquier dígito cambiado y cualquier par vecino invertido', () => {
  for (const n of PUBLICOS) for (let i = 0; i < 12; i++) {
    for (let d = 0; d < 10; d++) if (String(d) !== n[i]) assert.ok(!validarRut(n.slice(0, i) + d + n.slice(i + 1)).valido);
    if (i < 11 && n[i] !== n[i + 1]) assert.ok(!validarRut(n.slice(0, i) + n[i + 1] + n[i] + n.slice(i + 2)).valido);
  }
});
test('RUT: motivos claros, sin decir cuál sería el dígito', () => {
  const motivo = t => validarRut(t).motivo;
  assert.equal(motivo(''), 'vacio'); assert.equal(motivo('21077872001A'), 'signos'); assert.equal(motivo('21077872001'), 'largo');
  assert.equal(motivo('230778720012'), 'registro'); assert.equal(motivo('000778720012'), 'registro'); assert.equal(motivo('210000000012'), 'numero');
  assert.equal(motivo('210778720022'), 'final'); assert.equal(motivo('210778720013'), 'digito');
  assert.doesNotMatch(validarRut('210778720013').mensaje, /\d/);
});
