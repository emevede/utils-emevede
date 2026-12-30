import { $, botonCopiar, herramienta, llevarAlQr, mostrarAvisos } from './comun.js';
import { enlaceWhatsapp } from './lib/whatsapp.js';

const salida = $('#salida');
herramienta({
  form: $('#datos'), titulo: $('#titulo-resultado'),
  calcular: d => enlaceWhatsapp(d.telefono, d.mensaje),
  mostrar(r) {
    salida.textContent = r.enlace;
    $('#numero').textContent = `Abre una conversación con ${r.telefono.escrito}.`;
    mostrarAvisos($('#avisos'), r.avisos);
    $('#espera').hidden = true; $('#resultado').hidden = false;
  },
  ocultar() { $('#resultado').hidden = true; $('#espera').hidden = false; },
});
botonCopiar($('#copiar'), () => salida.textContent);
$('#al-qr').addEventListener('click', () => llevarAlQr(salida.textContent));
