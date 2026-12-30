// Direcciones con UTM: https://support.google.com/analytics/answer/10917952
import { normalizarDireccion } from './qr.js';

export const CAMPOS = ['source', 'medium', 'campaign', 'content', 'term'];
const OBLIGATORIOS = {
  source: 'Escribí de dónde viene la visita. Por ejemplo: instagram',
  medium: 'Escribí por qué medio llega. Por ejemplo: social',
  campaign: 'Escribí el nombre de la campaña. Por ejemplo: vuelta-a-clases',
};

/** Una sola forma de escribir cada nombre: minúsculas, sin tildes y con guiones. */
export function normalizarNombre(texto) {
  // {{campaign.name}} o {campaignid}: los completa la plataforma de anuncios, no se tocan.
  if (/^(\{\{[\w.]+\}\}|\{\w+\})$/.test(String(texto ?? '').trim())) return texto.trim();
  return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .trim().replace(/[\s]+/g, '-').replace(/[^a-z0-9._~-]/g, '').replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '');
}

const pareceDatoPersonal = t => /[^\s@]+@[^\s@]+/.test(t) || /^(\+?598|0)?\s?9[1-9]([\s.-]?\d){6}$/.test(t.trim()) || /^\d\.?\d{3}\.?\d{3}-\d$/.test(t.trim());

export function direccionUtm(datos) {
  const errores = {}, avisos = [], valores = {};
  const destino = normalizarDireccion(datos.direccion);
  if (destino.error) errores.direccion = destino.error;
  for (const campo of CAMPOS) {
    const escrito = String(datos[campo] ?? '');
    if (pareceDatoPersonal(escrito)) {
      errores[campo] = 'Parece un correo, un teléfono o una cédula. Google Analytics no admite datos personales en la dirección.';
      continue;
    }
    valores[campo] = normalizarNombre(escrito);
    if (!valores[campo] && escrito.trim()) errores[campo] = 'Usá letras sin tilde, números y guiones.';
    else if (!valores[campo] && OBLIGATORIOS[campo]) errores[campo] = OBLIGATORIOS[campo];
  }
  if (Object.keys(errores).length) return { errores };

  const url = new URL(destino.valor);
  // Se toca solo lo que es UTM: el resto de la dirección queda como la escribieron.
  const resto = url.search.slice(1).split('&').filter(Boolean);
  const nombreDe = p => { try { return decodeURIComponent(p.split('=')[0]).toLowerCase(); } catch { return p; } };
  const propios = resto.filter(p => !CAMPOS.some(c => nombreDe(p) === `utm_${c}`));
  if (propios.length < resto.length) avisos.push('La dirección ya tenía UTM. Los reemplazamos por los nuevos.');
  const nuevos = CAMPOS.filter(c => valores[c]).map(c => `utm_${c}=${valores[c]}`);
  url.search = [...propios, ...nuevos].join('&');

  if (!destino.segura) avisos.push('La dirección empieza con http, sin la «s». Si el sitio la cambia por https, comprobá que los UTM no se pierdan en el camino.');
  if (/^(facebook|instagram|google|whatsapp|tiktok|linkedin|newsletter|boletin)$/.test(valores.medium)) avisos.push(`«${valores.medium}» es una fuente, no un medio. El medio dice de qué forma llega la visita: social, email, cpc.`);
  if (/^(cpc|ppc|paid.*)$/.test(valores.medium) && valores.source === 'google') avisos.push('Si es un anuncio de Google Ads con etiquetado automático, no hace falta agregar UTM.');
  return { direccion: url.href, valores, avisos };
}
