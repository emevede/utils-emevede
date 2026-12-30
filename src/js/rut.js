import { $, crear, herramienta } from './comun.js';
import { validarRut } from './lib/rut.js';

const cartel = $('#cartel');
herramienta({
  form: $('#datos'), titulo: $('#titulo-resultado'),
  calcular: d => { const r = validarRut(d.rut); return r.motivo === 'vacio' ? { errores: { rut: r.mensaje } } : r; },
  mostrar(r) {
    cartel.className = `aviso ${r.valido ? 'bien' : 'mal'}`;
    cartel.replaceChildren(crear('strong', { textContent: r.valido ? 'El número está bien formado' : 'Este número no es un RUT' }), r.valido ? `${r.escrito} cumple con el formato y con el dígito verificador.` : r.mensaje);
    $('#alcance').hidden = !r.valido;
    $('#espera').hidden = true; $('#resultado').hidden = false;
  },
  ocultar() { $('#resultado').hidden = true; $('#espera').hidden = false; },
});
