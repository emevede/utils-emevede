// Quién puede enviar correos con un dominio: SPF (RFC 7208) y DMARC (RFC 9989).

export function normalizarDominio(texto) {
  let t = String(texto ?? '').trim().toLowerCase();
  if (!t) return { error: 'Escribí el dominio. Por ejemplo: example.com' };
  if (!t.includes('/') && t.includes('@')) t = t.slice(t.lastIndexOf('@') + 1);
  let host;
  try { host = new URL(/^[a-z]+:\/\//.test(t) ? t : `https://${t}`).hostname.replace(/\.$/, ''); } catch { return { error: 'No parece un dominio. Por ejemplo: example.com' }; }
  host = host.replace(/^www\./, '');
  const partes = host.split('.');
  if (partes.length < 2 || host.length > 253 || /^[\d.]+$/.test(host) || !partes.every(p => /^[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9])?$/.test(p))) return { error: 'No parece un dominio. Por ejemplo: example.com' };
  return { valor: host };
}

// Nombres conocidos para que la lista se entienda. Es una ayuda: lo que no está se muestra tal cual.
const SERVICIOS = [
  [/(^|\.)_spf\.google\.com$|(^|\.)google\.com$/, 'Google Workspace'],
  [/(^|\.)protection\.outlook\.com$/, 'Microsoft 365'],
  [/(^|\.)zoho(mail)?\.(com|eu)$/, 'Zoho Mail'],
  [/(^|\.)mcsv\.net$/, 'Mailchimp'],
  [/(^|\.)mandrillapp\.com$/, 'Mailchimp Transactional'],
  [/(^|\.)sendgrid\.net$/, 'SendGrid'],
  [/(^|\.)amazonses\.com$/, 'Amazon SES'],
  [/(^|\.)mailgun\.org$/, 'Mailgun'],
  [/(^|\.)(sendinblue|brevo)\.com$/, 'Brevo'],
  [/(^|\.)mx\.cloudflare\.net$/, 'Cloudflare'],
];
export const nombreServicio = dominio => SERVICIOS.find(([r]) => r.test(dominio))?.[1] ?? null;

const MAXIMO = 10; // consultas de DNS que admite un SPF
const CONSULTAN = new Set(['include', 'a', 'mx', 'ptr', 'exists']);

function terminosSpf(registro) {
  const terminos = [];
  for (const t of registro.trim().split(/ +/).slice(1)) {
    const mod = t.match(/^([a-z][a-z0-9_.-]*)=(.*)$/i);
    if (mod) { terminos.push({ tipo: mod[1].toLowerCase(), valor: mod[2], modificador: true }); continue; }
    const m = t.match(/^([+\-~?])?(all|include|a|mx|ptr|ip4|ip6|exists)(?::([^\s]+?))?(\/\d{1,3})?(\/\/\d{1,3})?$/i);
    if (!m) return null;
    const tipo = m[2].toLowerCase();
    if (['include', 'ip4', 'ip6', 'exists'].includes(tipo) !== Boolean(m[3]) && !['a', 'mx', 'ptr'].includes(tipo)) return null;
    if (tipo === 'all' && (m[3] || m[4] || m[5])) return null;
    terminos.push({ signo: m[1] ?? '+', tipo, valor: m[3] ?? '', rango: (m[4] ?? '') + (m[5] ?? '') });
  }
  return terminos;
}

/**
 * estado: sin | varios | roto | incierto | valido
 * cierre: qué dice de los servidores que no están en la lista («-», «~», «?», «+»)
 * abierto: verdadero si autoriza a cualquier servidor de internet
 */
export async function revisarSpf(dominio, consultar) {
  const cuenta = { usadas: 0 };
  const seguir = async (nombre, profundidad) => {
    const r = await consultar(nombre);
    if (r.estado === 'error') return { estado: 'incierto' };
    const spf = (r.registros ?? []).filter(t => /^v=spf1( |$)/i.test(t));
    if (!spf.length) return { estado: 'sin' };
    if (spf.length > 1) return { estado: 'varios', registros: spf };
    const base = { registro: spf[0], autorizados: [], cierre: null, abierto: false };
    const terminos = terminosSpf(spf[0]);
    if (!terminos) return { ...base, estado: 'roto', motivo: 'escritura' };
    let estado = 'valido', motivo;
    const fallar = m => { estado = 'roto'; motivo ??= m; };
    const dudar = () => { if (estado === 'valido') estado = 'incierto'; };
    for (const t of terminos.filter(x => !x.modificador)) {
      if (t.tipo === 'all') { base.cierre = t.signo; if (t.signo === '+') base.abierto = true; break; }
      if (CONSULTAN.has(t.tipo) && ++cuenta.usadas > MAXIMO) { fallar('consultas'); break; }
      if (t.signo === '+') base.autorizados.push({ tipo: t.tipo, valor: t.valor + (t.rango ?? ''), nombre: t.tipo === 'include' ? nombreServicio(t.valor.toLowerCase()) : null });
      if (/^ip[46]$/.test(t.tipo) && t.signo === '+' && t.rango === '/0') base.abierto = true;
      if (t.tipo !== 'include') continue;
      if (t.valor.includes('%')) { dudar(); continue; }
      const otro = await seguir(t.valor, profundidad + 1);
      if (otro.estado === 'incierto') dudar();
      else if (otro.estado !== 'valido') { fallar(otro.motivo === 'consultas' ? 'consultas' : 'include'); if (otro.motivo === 'consultas') break; }
      if (otro.abierto && t.signo === '+') base.abierto = true;
    }
    const redir = terminos.filter(x => x.modificador && x.tipo === 'redirect');
    const conAll = terminos.some(x => x.tipo === 'all' && !x.modificador);
    if (redir.length > 1) fallar('escritura');
    else if (redir.length && !conAll && estado !== 'roto') {
      if (++cuenta.usadas > MAXIMO) fallar('consultas');
      else if (redir[0].valor.includes('%')) dudar();
      else {
        const otro = await seguir(redir[0].valor, profundidad + 1);
        if (otro.estado === 'incierto') dudar();
        else if (otro.estado !== 'valido') fallar(otro.motivo === 'consultas' ? 'consultas' : 'include');
        else { base.cierre = otro.cierre; base.autorizados.push(...otro.autorizados); base.abierto ||= otro.abierto; }
      }
    }
    return { ...base, estado, motivo };
  };
  const r = await seguir(dominio, 0);
  return { ...r, consultas: cuenta.usadas };
}

const POLITICAS = ['none', 'quarantine', 'reject'];

function leerDmarc(textos) {
  const leidos = textos.map(texto => {
    const pares = texto.split(';').map(p => p.trim()).filter(Boolean).map(p => { const i = p.indexOf('='); return i < 0 ? [p, ''] : [p.slice(0, i).trim().toLowerCase(), p.slice(i + 1).trim()]; });
    return pares[0]?.[0] === 'v' && pares[0][1] === 'DMARC1' ? { texto, ...Object.fromEntries(pares.slice(1)) } : null;
  }).filter(Boolean);
  return leidos;
}

function politicaDe(reg, esSubdominio) {
  const leer = v => (v === undefined ? undefined : POLITICAS.includes(v.toLowerCase()) ? v.toLowerCase() : null);
  const p = leer(reg.p), sp = leer(reg.sp), np = leer(reg.np);
  // Sin «p» válida, o con «sp» o «np» mal escritas: vale como «none» si pide informes, y si no, no se aplica.
  if (!p || sp === null || np === null) return /(^|,)\s*mailto:[^\s,@]+@[^\s,]+/i.test(reg.rua ?? '') ? { politica: 'none', mal: true } : { politica: null, mal: true };
  let politica = esSubdominio ? sp ?? p : p;
  const prueba = reg.t?.toLowerCase() === 'y' && politica !== 'none';
  if (prueba) politica = POLITICAS[POLITICAS.indexOf(politica) - 1];
  return { politica, prueba };
}

/** estado: sin | varios | roto | incierto | valido. Busca también en los dominios de arriba, como pide la norma. */
export async function revisarDmarc(dominio, consultar) {
  const partes = dominio.split('.');
  const nombres = [dominio];
  for (let i = Math.max(1, partes.length - 7); i < partes.length; i++) nombres.push(partes.slice(i).join('.'));
  const hallados = [];
  let varios = false;
  for (const nombre of nombres) {
    const r = await consultar(`_dmarc.${nombre}`);
    if (r.estado === 'error') return { estado: 'incierto' };
    const regs = leerDmarc(r.registros ?? []);
    if (regs.length > 1) { if (nombre === dominio) varios = true; continue; }
    if (!regs.length) continue;
    hallados.push({ nombre, reg: regs[0] });
    if (nombre === dominio) break;
    if (/^[yn]$/i.test(regs[0].psd ?? '')) break;
  }
  if (!hallados.length) return { estado: varios ? 'varios' : 'sin' };
  // Si no lo tiene el dominio, vale el de la organización: el más corto, salvo que «psd» diga otra cosa.
  let elegido = hallados.at(-1);
  if (elegido.nombre !== dominio && elegido.reg.psd?.toLowerCase() === 'y') {
    const n = elegido.nombre.split('.').length + 1;
    elegido = hallados.find(h => h.nombre === partes.slice(-n).join('.')) ?? elegido;
  }
  const { politica, prueba = false, mal = false } = politicaDe(elegido.reg, elegido.nombre !== dominio);
  return { estado: politica ? 'valido' : 'roto', registro: elegido.reg.texto, en: elegido.nombre, politica, prueba, mal, varios, informes: Boolean(elegido.reg.rua) };
}

/** resultado: inexistente | incierto | abierto | expuesto | observa | sospechosos | rechaza */
export async function revisarDominio(dominio, consultar) {
  const propio = await consultar(dominio);
  const [spf, dmarc] = await Promise.all([revisarSpf(dominio, consultar), revisarDmarc(dominio, consultar)]);
  let resultado;
  if (propio.estado === 'inexistente') resultado = 'inexistente';
  else if (spf.abierto) resultado = 'abierto';
  else if (dmarc.estado === 'incierto') resultado = 'incierto';
  else if (dmarc.estado !== 'valido') resultado = 'expuesto';
  else if (dmarc.politica === 'none') resultado = 'observa';
  else if (spf.estado === 'incierto') resultado = 'incierto'; // podría autorizar a cualquiera
  else resultado = dmarc.politica === 'reject' ? 'rechaza' : 'sospechosos';
  return { dominio, resultado, spf, dmarc };
}
