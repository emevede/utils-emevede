import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizarDominio, revisarDmarc, revisarDominio, revisarSpf } from '../../src/js/lib/correo.js';
import { crearConsulta, textoTxt } from '../../src/js/lib/dns.js';

/** DNS de mentira: { nombre: [textos] | 'error' }. Lo que falta no existe. */
const zona = z => async n => (z[n] === 'error' ? { estado: 'error' } : z[n] ? { estado: 'ok', registros: z[n] } : { estado: 'inexistente' });
const D = 'example.com';
const spf = z => revisarSpf(D, zona(z)), dmarc = (z, d = D) => revisarDmarc(d, zona(z));

test('dominio: acepta correo, dirección y www', () => {
  for (const t of ['example.com', ' Ana@Example.com ', 'https://www.example.com/x', 'example.com.']) assert.equal(normalizarDominio(t).valor, D, t);
  assert.equal(normalizarDominio('ñandú.example').valor, 'xn--and-6ma2c.example');
  for (const t of ['', 'hola', '1.2.3.4', 'a b.com', '-a.com', 'http://']) assert.ok(normalizarDominio(t).error, t);
});

test('SPF: sin registro, dos registros y otros TXT', async () => {
  assert.equal((await spf({ [D]: ['otra cosa', 'v=spf10 x'] })).estado, 'sin');
  assert.equal((await spf({ [D]: ['v=spf1 -all', 'v=spf1 ~all'] })).estado, 'varios');
});
test('SPF: autorizados, cierre y consultas', async () => {
  const r = await spf({ [D]: ['v=spf1 include:_spf.google.com ip4:192.0.2.0/24 a mx:correo.example.com ~all'], '_spf.google.com': ['v=spf1 ip4:198.51.100.1 -all'] });
  assert.equal(r.estado, 'valido'); assert.equal(r.cierre, '~'); assert.equal(r.consultas, 3);
  assert.deepEqual(r.autorizados.map(a => a.nombre ?? a.valor), ['Google Workspace', '192.0.2.0/24', '', 'correo.example.com']);
});
test('SPF: +all propio, heredado y ip4 a todo internet', async () => {
  assert.ok((await spf({ [D]: ['v=spf1 +all'] })).abierto);
  assert.ok((await spf({ [D]: ['v=spf1 all'] })).abierto);
  assert.ok((await spf({ [D]: ['v=spf1 include:b.test -all'], 'b.test': ['v=spf1 all'] })).abierto);
  assert.ok((await spf({ [D]: ['v=spf1 ip4:0.0.0.0/0 -all'] })).abierto);
  assert.ok(!(await spf({ [D]: ['v=spf1 -include:b.test -all'], 'b.test': ['v=spf1 all'] })).abierto);
  assert.ok(!(await spf({ [D]: ['v=spf1 -all'] })).abierto);
});
test('SPF: más de 10 consultas, bucle, include roto y escritura', async () => {
  const muchos = { [D]: [`v=spf1 ${Array.from({ length: 11 }, (_, i) => `a:${i}.test`).join(' ')} -all`] };
  assert.equal((await spf(muchos)).motivo, 'consultas');
  assert.equal((await spf({ [D]: ['v=spf1 include:example.com -all'] })).motivo, 'consultas');
  assert.equal((await spf({ [D]: ['v=spf1 include:nada.test -all'] })).motivo, 'include');
  assert.equal((await spf({ [D]: ['v=spf1 inclde:x.test -all'] })).motivo, 'escritura');
  assert.equal((await spf({ [D]: ['v=spf1 include -all'] })).motivo, 'escritura');
});
test('SPF: redirect vale solo sin all', async () => {
  const b = { 'b.test': ['v=spf1 ip4:192.0.2.1 -all'] };
  assert.equal((await spf({ [D]: ['v=spf1 redirect=b.test'], ...b })).cierre, '-');
  assert.equal((await spf({ [D]: ['v=spf1 redirect=b.test ~all'], ...b })).cierre, '~');
});
test('SPF: una consulta que falla es incierta, no un error', async () => {
  assert.equal((await spf({ [D]: 'error' })).estado, 'incierto');
  assert.equal((await spf({ [D]: ['v=spf1 include:b.test -all'], 'b.test': 'error' })).estado, 'incierto');
  assert.equal((await spf({ [D]: ['v=spf1 include:%{d}.b.test -all'] })).estado, 'incierto');
});

const P = t => ({ [`_dmarc.${D}`]: [].concat(t) });
test('DMARC: políticas, modo de prueba y errores', async () => {
  assert.equal((await dmarc({})).estado, 'sin');
  assert.equal((await dmarc(P('v=DMARC1; p=reject; rua=mailto:d@example.com'))).politica, 'reject');
  assert.equal((await dmarc(P('v=DMARC1;p=reject;t=y'))).politica, 'quarantine');
  assert.equal((await dmarc(P('v=DMARC1; p=quarantine; t=y'))).politica, 'none');
  assert.equal((await dmarc(P('p=reject; v=DMARC1'))).estado, 'sin');
  assert.equal((await dmarc(P('v=dmarc1; p=reject'))).estado, 'sin');
  assert.equal((await dmarc(P(['v=DMARC1; p=reject', 'v=DMARC1; p=none']))).estado, 'varios');
  assert.equal((await dmarc(P('v=DMARC1; p=rechazar'))).estado, 'roto');
  assert.equal((await dmarc(P('v=DMARC1; p=rechazar; rua=mailto:d@example.com'))).politica, 'none');
  assert.equal((await dmarc({ [`_dmarc.${D}`]: 'error' })).estado, 'incierto');
});
test('DMARC: un subdominio hereda, con sp y con psd', async () => {
  const sub = 'a.b.example.com';
  assert.equal((await dmarc(P('v=DMARC1; p=reject; sp=none'), sub)).politica, 'none');
  assert.equal((await dmarc(P('v=DMARC1; p=reject'), sub)).en, D);
  assert.equal((await dmarc({ ...P('v=DMARC1; p=reject'), '_dmarc.b.example.com': ['v=DMARC1; p=none'] }, sub)).en, D);
  assert.equal((await dmarc({ ...P('v=DMARC1; p=reject'), '_dmarc.b.example.com': ['v=DMARC1; p=none; psd=n'] }, sub)).en, 'b.example.com');
  assert.equal((await dmarc({ '_dmarc.com': ['v=DMARC1; p=reject; psd=y'], ...P('v=DMARC1; p=none') }, sub)).en, D);
  assert.equal((await dmarc({ '_dmarc.com': 'error' })).estado, 'incierto');
});

test('veredictos', async () => {
  const v = async z => (await revisarDominio(D, zona(z))).resultado;
  const S = { [D]: ['v=spf1 -all'] };
  assert.equal(await v({}), 'inexistente');
  assert.equal(await v(S), 'expuesto');
  assert.equal(await v({ ...S, ...P('v=DMARC1; p=none') }), 'observa');
  assert.equal(await v({ ...S, ...P('v=DMARC1; p=quarantine') }), 'sospechosos');
  assert.equal(await v({ ...S, ...P('v=DMARC1; p=reject') }), 'rechaza');
  assert.equal(await v({ [D]: ['v=spf1 +all'], ...P('v=DMARC1; p=reject') }), 'abierto');
  assert.equal(await v({ ...S, [`_dmarc.${D}`]: 'error' }), 'incierto');
  assert.equal(await v({ [D]: 'error', ...P('v=DMARC1; p=reject') }), 'incierto');
});

const json = (Status, ...datos) => new Response(JSON.stringify({ Status, Answer: datos.map(data => ({ type: 16, data })) }));
const servicios = (a, b) => { const pedidos = []; return { pedidos, consultar: crearConsulta(async url => { pedidos.push(url); const r = url.includes('dns.google') ? b : a; if (r instanceof Error) throw r; return r.clone(); }) }; };
test('DNS: un sí alcanza; un no se confirma', async () => {
  const caso = async (a, b) => (await servicios(a, b).consultar(D)).estado;
  const si = json(0, '"v=spf1 -all"'), nada = json(0), no = json(3), falla = new Error('red'), error = json(2);
  assert.equal(await caso(si, falla), 'ok');
  assert.equal(await caso(nada, nada), 'vacio');
  assert.equal(await caso(no, no), 'inexistente');
  assert.equal(await caso(no, si), 'error');
  assert.equal(await caso(no, falla), 'error');
  assert.equal(await caso(falla, no), 'error');
  assert.equal(await caso(error, si), 'ok');
  assert.equal(await caso(new Response('x', { status: 500 }), falla), 'error');
  assert.equal(await caso(new Response('no es json'), new Response('{}')), 'error');
  const s = servicios(si, si); await s.consultar(D); await s.consultar(D);
  assert.equal(s.pedidos.length, 1);
});
test('DNS: une las partes de un TXT', () => {
  assert.equal(textoTxt('"v=spf1 inc" "lude:x -all"'), 'v=spf1 include:x -all');
  assert.equal(textoTxt('v=spf1 -all'), 'v=spf1 -all');
  assert.equal(textoTxt('"a\\"b\\059c"'), 'a"b;c');
});
