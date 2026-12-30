// Consultas de DNS sobre HTTPS a dos servicios públicos. Es lo único que sale del equipo.
//   https://developers.cloudflare.com/1.1.1.1/encryption/dns-over-https/make-api-requests/dns-json/
//   https://developers.google.com/speed/public-dns/docs/doh/json

export const SERVICIOS = ['https://cloudflare-dns.com/dns-query', 'https://dns.google/resolve'];
const TIPOS = { TXT: 16 };
const ESPERA = 6000;

/** Une las partes de un registro TXT: "una" "dos" es «unados». */
export function textoTxt(dato) {
  if (!dato.startsWith('"')) return dato;
  const partes = dato.match(/"(?:[^"\\]|\\.)*"/g) ?? [];
  return partes.map(p => p.slice(1, -1).replace(/\\(\d{3}|.)/g, (_, x) => (/^\d{3}$/.test(x) ? String.fromCharCode(Number(x)) : x))).join('');
}

async function preguntar(servicio, nombre, tipo, pedir) {
  try {
    const r = await pedir(`${servicio}?name=${encodeURIComponent(nombre)}&type=${tipo}`, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(ESPERA), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
    if (!r.ok) return { estado: 'error' };
    const j = await r.json();
    if (j.Status === 3) return { estado: 'inexistente' };
    if (j.Status !== 0 || j.TC) return { estado: 'error' };
    const registros = (j.Answer ?? []).filter(a => a.type === TIPOS[tipo]).map(a => textoTxt(String(a.data)));
    return registros.length ? { estado: 'ok', registros } : { estado: 'vacio' };
  } catch { return { estado: 'error' }; }
}

/**
 * Una respuesta positiva alcanza. Un «no hay» se confirma con el segundo servicio:
 * si no coinciden, o si alguno falla, el resultado es «error», nunca «no hay».
 */
export function crearConsulta(pedir = (...a) => fetch(...a)) {
  const guardadas = new Map();
  return (nombre, tipo = 'TXT') => {
    const clave = `${tipo} ${nombre.toLowerCase()}`;
    if (!guardadas.has(clave)) guardadas.set(clave, (async () => {
      const a = await preguntar(SERVICIOS[0], nombre, tipo, pedir);
      if (a.estado === 'ok') return a;
      const b = await preguntar(SERVICIOS[1], nombre, tipo, pedir);
      if (b.estado === 'ok') return a.estado === 'error' ? b : { estado: 'error' };
      return a.estado === b.estado ? a : { estado: 'error' };
    })());
    return guardadas.get(clave);
  };
}
