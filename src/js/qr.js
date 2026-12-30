import { $, $$, crear, herramienta, mostrarAvisos, traidaAlQr } from './comun.js';
import { CONTRASTE_MINIMO, MARGEN, contenido, contraste, ladoMinimo, matriz, svg, trazo } from './lib/qr.js';

const form = $('#datos'), resultado = $('#resultado');
let actual = null;

function elegirTipo() {
  const tipo = form.elements.tipo.value;
  for (const g of $$('[data-tipo]', form)) { g.hidden = g.dataset.tipo !== tipo; g.disabled = g.hidden; }
  form.elements.clave.disabled = tipo !== 'wifi' || form.elements.abierta.checked;
}

function calcular(datos) {
  const r = contenido(datos.tipo, datos);
  if (r.errores) return r;
  const m = matriz(r.contenido, datos.nivel);
  if (!m) {
    const campo = { direccion: 'direccion', texto: 'texto', whatsapp: 'mensaje', wifi: 'red' }[datos.tipo];
    return { errores: { [campo]: 'Es demasiado largo para un código QR. Acortalo, o elegí una corrección más baja.' } };
  }
  return { ...r, tipo: datos.tipo, m, colores: { oscuro: datos.oscuro, claro: datos.claro } };
}

function dibujar(m, colores) {
  const NS = 'http://www.w3.org/2000/svg', lado = m.length + MARGEN * 2;
  const s = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: `0 0 ${lado} ${lado}`, role: 'img', 'aria-label': 'Código QR generado', 'shape-rendering': 'crispEdges' })) s.setAttribute(k, v);
  for (const [fill, d] of [[colores.claro, `M0 0h${lado}v${lado}H0z`], [colores.oscuro, trazo(m)]]) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('fill', fill); p.setAttribute('d', d); s.append(p);
  }
  return s;
}

function mostrar(r) {
  actual = r;
  const c = contraste(r.colores.oscuro, r.colores.claro);
  const razon = c.razon.toLocaleString('es-UY', { maximumFractionDigits: 1 });
  $('#dibujo').replaceChildren(dibujar(r.m, r.colores));
  $('#contenido').textContent = r.contenido;
  const cartel = $('#contraste');
  cartel.className = `aviso ${c.sirve ? 'bien' : 'mal'}`;
  cartel.replaceChildren(
    crear('strong', { textContent: c.sirve ? `Contraste suficiente: ${razon} a 1` : c.invertido ? 'El código es más claro que el fondo' : `Contraste bajo: ${razon} a 1` }),
    c.sirve ? 'Los lectores lo distinguen bien.' : c.invertido ? 'Muchos lectores no lo leen. Usá el color oscuro para el código.' : `Usá un código más oscuro o un fondo más claro. El mínimo que aceptamos es ${CONTRASTE_MINIMO.toLocaleString('es-UY')} a 1.`,
  );
  const cm = ladoMinimo(r.m).toLocaleString('es-UY');
  $('#tamano').textContent = `Imprimilo de ${cm} cm de lado o más, con el margen claro completo.`;
  mostrarAvisos($('#avisos'), r.avisos);
  $('#secreto').hidden = r.tipo !== 'wifi' || form.elements.abierta.checked;
  for (const b of $$('.descargar')) b.disabled = !c.sirve;
  $('#espera').hidden = true; resultado.hidden = false;
}

function ocultar() { actual = null; resultado.hidden = true; $('#espera').hidden = false; }

function guardar(blob, extension) {
  const url = URL.createObjectURL(blob);
  crear('a', { href: url, download: `codigo-qr-${actual.tipo}.${extension}` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

$('#svg').addEventListener('click', () => guardar(new Blob([svg(actual.m, actual.colores)], { type: 'image/svg+xml' }), 'svg'));
$('#png').addEventListener('click', () => {
  const lado = actual.m.length + MARGEN * 2, px = Math.ceil(2400 / lado);
  const lienzo = crear('canvas', { width: lado * px, height: lado * px });
  const c = lienzo.getContext('2d');
  c.fillStyle = actual.colores.claro; c.fillRect(0, 0, lienzo.width, lienzo.height);
  c.fillStyle = actual.colores.oscuro;
  actual.m.forEach((fila, f) => fila.forEach((si, k) => si && c.fillRect((k + MARGEN) * px, (f + MARGEN) * px, px, px)));
  lienzo.toBlob(b => guardar(b, 'png'), 'image/png');
});

$('#ver-clave').addEventListener('change', ev => { form.elements.clave.type = ev.target.checked ? 'text' : 'password'; });
form.addEventListener('change', elegirTipo, true);
const traida = traidaAlQr();
if (traida) form.elements.direccion.value = traida;
elegirTipo();
herramienta({ form, calcular, mostrar, ocultar, titulo: $('#titulo-resultado') });
if (traida) form.requestSubmit();
