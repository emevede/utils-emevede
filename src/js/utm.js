import { $, $$, botonCopiar, crear, herramienta, llevarAlQr, mostrarAvisos } from './comun.js';
import { CAMPOS, direccionUtm, normalizarNombre } from './lib/utm.js';

const form = $('#datos'), salida = $('#salida');

// Se muestra cómo queda cada nombre antes de crear la dirección.
function vistaPrevia() {
  for (const campo of CAMPOS) {
    const escrito = form.elements[campo].value, queda = normalizarNombre(escrito);
    $(`#${campo}-queda`).textContent = queda && queda !== escrito ? `Queda así: ${queda}` : '';
  }
}

form.addEventListener('input', vistaPrevia);
herramienta({
  form, calcular: direccionUtm, titulo: $('#titulo-resultado'),
  mostrar(r) {
    // <wbr>: corta el renglón entre un dato y otro, sin cambiar el texto que se copia.
    salida.replaceChildren(...r.direccion.split(/(?=[?&])/).flatMap(t => [t, crear('wbr')]));
    mostrarAvisos($('#avisos'), r.avisos);
    $('#espera').hidden = true; $('#resultado').hidden = false;
  },
  ocultar() { $('#resultado').hidden = true; $('#espera').hidden = false; },
});
botonCopiar($('#copiar'), () => salida.textContent);
$('#al-qr').addEventListener('click', () => llevarAlQr(salida.textContent));

for (const b of $$('[data-ejemplo]')) b.addEventListener('click', () => {
  const [source, medium, campaign, content = ''] = b.dataset.ejemplo.split('|');
  const valores = { source, medium, campaign, content, term: '' };
  form.elements.direccion.value ||= 'https://www.example.com/';
  for (const [k, v] of Object.entries(valores)) form.elements[k].value = v;
  if (content) $('#mas').open = true;
  vistaPrevia();
  form.requestSubmit();
});
