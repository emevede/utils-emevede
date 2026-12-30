import { $, $$, crear } from './comun.js';

const form = $('#control'), preguntas = $$('.pregunta', form);

function contar() {
  const r = preguntas.map(p => ({ p, v: $('input:checked', p)?.value }));
  const cuantas = v => r.filter(x => x.v === v).length;
  const listas = cuantas('si') + cuantas('na'), faltan = r.filter(x => !x.v).length;
  const corregir = r.filter(x => x.v === 'no' || x.v === 'nose');
  $('#cuenta').textContent = faltan === r.length ? `Son ${r.length} puntos.` : `${listas} de ${r.length} en orden. ${corregir.length ? `${corregir.length} para revisar. ` : ''}${faltan ? `${faltan} sin responder.` : ''}`.trim();
  $('#pendientes').replaceChildren(...corregir.map(({ p }) => crear('li', { textContent: p.dataset.hacer })));
  $('#para-hacer').hidden = !corregir.length;
  $('#completa').hidden = faltan > 0 || corregir.length > 0;
}

form.addEventListener('change', contar);
form.addEventListener('submit', ev => ev.preventDefault());
$('#imprimir').addEventListener('click', () => { $('#fecha').textContent = new Date().toLocaleDateString('es-UY', { dateStyle: 'long' }); print(); });
$('#limpiar').addEventListener('click', () => { form.reset(); contar(); $('input', form).focus(); });
contar();
