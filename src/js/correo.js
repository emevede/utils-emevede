import { $, acercar, crear, datosDe, mostrarErrores } from './comun.js';
import { crearConsulta } from './lib/dns.js';
import { normalizarDominio, revisarDominio } from './lib/correo.js';

const form = $('#datos'), boton = $('#revisar'), resultado = $('#resultado'), estado = $('#estado');

const VEREDICTO = {
  inexistente: ['mal', 'Ese dominio no existe', 'Los dos servicios de DNS que consultamos dicen que no está registrado. Revisá cómo lo escribiste.'],
  incierto: ['', 'No lo pudimos confirmar', 'Al menos una consulta de DNS falló, o dos servicios contestaron distinto. Esto no quiere decir que esté mal: probá de nuevo en unos minutos.'],
  abierto: ['mal', 'Cualquiera puede, y con permiso', 'El registro SPF autoriza a todos los servidores de internet. Un correo falso pasa el control como si fuera tuyo.'],
  expuesto: ['mal', 'Cualquiera puede intentarlo', 'No hay una regla DMARC que funcione. Quien recibe un correo falso con tu dominio no tiene una instrucción tuya para frenarlo.'],
  observa: ['mal', 'Cualquiera puede intentarlo', 'Hay una regla DMARC, pero solo observa: no pide que se frenen los correos falsos. Es un buen primer paso, no el último.'],
  sospechosos: ['bien', 'Los correos falsos van a no deseados', 'Tu dominio pide tratar como sospechoso a lo que no se pueda comprobar. Quien recibe el correo decide si lo cumple.'],
  rechaza: ['bien', 'Los correos falsos se rechazan', 'Tu dominio pide rechazar lo que no se pueda comprobar. Quien recibe el correo decide si lo cumple.'],
};

const TIPOS = { a: 'El servidor del sitio web', mx: 'El servidor que recibe el correo', ip4: 'El servidor', ip6: 'El servidor', include: 'Los servidores de', exists: 'Una regla que depende de cada correo:', ptr: 'Servidores según su nombre' };
const autorizado = a => (a.nombre ? `${a.nombre} (${a.valor})` : [TIPOS[a.tipo], a.valor].filter(Boolean).join(' '));

function explicarSpf(s) {
  const roto = { consultas: 'Necesita más de 10 consultas de DNS, el máximo que admite la norma. Muchos servidores lo dan por inválido.', include: 'Menciona a otro dominio que no tiene un SPF válido. Eso anula el registro entero.', escritura: 'Tiene un error de escritura, y eso anula el registro entero.' };
  if (s.estado === 'incierto' && !s.registro) return 'No pudimos leerlo. No sabemos si existe.';
  if (s.estado === 'sin') return 'No tiene. El dominio no publica una lista de servidores autorizados.';
  if (s.estado === 'varios') return 'Tiene más de uno, y la norma admite uno solo. Hay que unirlos: así, ninguno vale.';
  if (s.estado === 'roto') return roto[s.motivo];
  const cierre = { '-': 'A los demás los marca como no autorizados.', '~': 'A los demás los marca como dudosos.', '?': 'De los demás no dice nada.', '+': 'Y también autoriza a todos los demás.' }[s.cierre] ?? 'De los demás no dice nada: le falta el cierre.';
  if (s.estado === 'incierto') return `Tiene uno, pero no pudimos revisar todas sus partes. ${cierre}`;
  return s.autorizados.length ? `Tiene uno válido. ${cierre}` : s.cierre === '-' ? 'Tiene uno válido, y dice que nadie envía correos con este dominio.' : `Tiene uno válido, sin ningún servidor en la lista. ${cierre}`;
}

function explicarDmarc(d, dominio) {
  if (d.estado === 'incierto') return 'No pudimos leerlo. No sabemos si existe.';
  if (d.estado === 'sin') return 'No tiene.';
  if (d.estado === 'varios') return 'Tiene más de uno, y así ninguno vale. Hay que dejar uno solo.';
  if (d.estado === 'roto') return 'Tiene uno, pero la regla está mal escrita y se ignora.';
  const que = { none: 'Pide no hacer nada con los correos falsos.', quarantine: 'Pide mandar los correos falsos a no deseados.', reject: 'Pide rechazar los correos falsos.' }[d.politica];
  return [d.en !== dominio && `Vale el de ${d.en}.`, que, d.prueba && 'Está en modo de prueba, por eso se aplica un escalón menos de lo que dice.', d.mal && 'La regla está mal escrita y se toma como si solo observara.', d.informes ? 'Pide informes, que muestran quién envía con tu dominio.' : 'No pide informes: no hay forma de saber quién envía con tu dominio.'].filter(Boolean).join(' ');
}

function siguiente({ resultado: r, spf, dmarc }) {
  const pasos = [];
  if (r === 'inexistente' || r === 'incierto') return pasos;
  if (spf.abierto) pasos.push('Cambiá el SPF hoy: tiene que nombrar solo a los servicios que usás.');
  if (spf.estado === 'varios') pasos.push('Uní los registros SPF en uno solo.');
  if (spf.estado === 'roto') pasos.push('Corregí el SPF: mientras esté roto, tus propios correos pueden llegar a no deseados.');
  if (['sin', 'varios', 'roto'].includes(dmarc.estado) || r === 'observa' || spf.estado === 'sin') pasos.push('Hacé una lista de todo lo que envía con tu dominio: las casillas, el sitio, la facturación y los boletines.');
  if (['sin', 'varios', 'roto'].includes(dmarc.estado)) pasos.push('Publicá una regla DMARC que solo observe y pida informes. No frena ningún correo.');
  if (spf.estado === 'sin') pasos.push('Publicá un SPF con esa lista.');
  if (r === 'observa' || r === 'expuesto') pasos.push('Pasá a frenar los correos falsos cuando los informes muestren que los tuyos salen bien. Antes no: podrías frenar los propios.');
  if (!pasos.length) pasos.push('No encontramos nada urgente. Volvé a revisarlo cuando sumes un servicio que envíe correos.');
  return pasos;
}

function mostrar(r) {
  const [clase, titulo, texto] = VEREDICTO[r.resultado];
  $('#cual').textContent = r.dominio;
  const cartel = $('#cartel');
  cartel.className = `aviso ${clase}`;
  cartel.replaceChildren(crear('strong', { textContent: titulo }), texto);
  const existe = r.resultado !== 'inexistente';
  $('#detalle').hidden = !existe;
  if (existe) {
    $('#spf').textContent = explicarSpf(r.spf);
    $('#dmarc').textContent = explicarDmarc(r.dmarc, r.dominio);
    const lista = r.spf.estado === 'sin' || r.spf.estado === 'varios' ? [] : r.spf.autorizados ?? [];
    $('#autorizados').replaceChildren(...lista.map(a => crear('li', { textContent: autorizado(a) })));
    $('#quienes').hidden = !lista.length;
    const registros = [r.spf.registro ?? r.spf.registros?.join('\n'), r.dmarc.registro].filter(Boolean);
    $('#registros').replaceChildren(...registros.map(t => crear('p', { className: 'salida', textContent: t })));
    $('#ver-registros').hidden = !registros.length;
    const pasos = siguiente(r);
    $('#pasos').replaceChildren(...pasos.map(t => crear('li', { textContent: t })));
    $('#que-hacer').hidden = !pasos.length;
  }
  $('#espera').hidden = true; resultado.hidden = false;
}

form.addEventListener('submit', async ev => {
  ev.preventDefault();
  if (boton.disabled) return;
  const { valor, error } = normalizarDominio(datosDe(form).dominio);
  const primero = mostrarErrores(form, error ? { dominio: error } : {});
  if (error) { primero.focus(); return; }
  if (navigator.onLine === false) { estado.textContent = 'No hay conexión. Esta es la única herramienta que la necesita, porque consulta el DNS.'; return; }
  boton.disabled = true; boton.textContent = 'Consultando'; estado.textContent = `Consultando el DNS de ${valor}.`;
  resultado.hidden = true;
  try {
    mostrar(await revisarDominio(valor, crearConsulta()));
    estado.textContent = '';
  } catch {
    estado.textContent = 'Algo falló al revisar el dominio. Probá de nuevo.';
  }
  boton.disabled = false; boton.textContent = 'Revisar el dominio';
  if (!resultado.hidden) { const t = $('#titulo-resultado'); t.focus({ preventScroll: true }); acercar(t); }
});
