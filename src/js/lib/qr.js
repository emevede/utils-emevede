// Contenido, dibujo y contraste de los códigos QR.
import qrcode from '../externo/qrcode.js';
import { enlaceWhatsapp } from './whatsapp.js';

// Sin esto la biblioteca corta las tildes: toma solo un byte por letra.
qrcode.stringToBytes = texto => [...new TextEncoder().encode(texto)];

export const MARGEN = 4; // módulos blancos alrededor, lo que pide la norma
export const CONTRASTE_MINIMO = 4.5;
export const NIVELES = { L: 7, M: 15, Q: 25, H: 30 };

const bytes = texto => new TextEncoder().encode(texto).length;

export function normalizarDireccion(texto) {
  const limpio = String(texto ?? '').trim();
  if (!limpio) return { error: 'Escribí la dirección. Por ejemplo: www.example.com' };
  if (/\s/.test(limpio)) return { error: 'La dirección no puede tener espacios.' };
  const conEsquema = /^[a-z][a-z0-9+.-]*:(?!\d+(\/|$))/i.test(limpio) ? limpio : `https://${limpio}`;
  let url;
  try { url = new URL(conEsquema); } catch { url = null; }
  if (!url || !/^https?:$/.test(url.protocol)) return { error: 'Tiene que ser la dirección de una página web. Por ejemplo: www.example.com' };
  if (url.username || url.password) return { error: 'La dirección tiene un usuario o una clave adentro. Sacalos antes de compartirla.' };
  if (!url.hostname.includes('.')) return { error: 'Falta el final del dominio. Por ejemplo: .com o .com.uy' };
  return { valor: url.href, segura: url.protocol === 'https:' };
}

// Formato que leen Android y iOS: https://github.com/zxing/zxing/wiki/Barcode-Contents
const escaparWifi = texto => texto.replace(/[\\;,:"]/g, '\\$&');

export function contenidoWifi({ red = '', clave = '', abierta = false, oculta = false }) {
  const errores = {}, avisos = [];
  if (!red.trim()) errores.red = 'Escribí el nombre de la red, igual que aparece en el teléfono.';
  else if (bytes(red) > 32) errores.red = 'El nombre es demasiado largo: una red Wi-Fi admite 32 caracteres, y las tildes ocupan dos.';
  if (!abierta) {
    if (!clave) errores.clave = 'Escribí la clave, o marcá que la red no tiene.';
    else if (bytes(clave) < 8 || bytes(clave) > 64) errores.clave = 'Una clave de Wi-Fi tiene entre 8 y 63 caracteres. Revisá que esté completa.';
    else if (/[^\x20-\x7e]/.test(clave)) avisos.push('La clave tiene una tilde, una eñe u otro signo que algunos teléfonos no aceptan. Probala antes de imprimir.');
  }
  if (Object.keys(errores).length) return { errores };
  if (red !== red.trim()) avisos.push('El nombre de la red empieza o termina con un espacio. Si no es así en el módem, borralo.');
  const partes = [`T:${abierta ? 'nopass' : 'WPA'}`, `S:${escaparWifi(red)}`];
  if (!abierta) partes.push(`P:${escaparWifi(clave)}`);
  if (oculta) partes.push('H:true');
  return { contenido: `WIFI:${partes.join(';')};;`, avisos };
}

export function contenido(tipo, datos) {
  if (tipo === 'direccion') {
    const r = normalizarDireccion(datos.direccion);
    if (r.error) return { errores: { direccion: r.error } };
    return { contenido: r.valor, avisos: r.segura ? [] : ['La dirección empieza con http, sin la «s». El navegador puede mostrarla como no segura.'] };
  }
  if (tipo === 'texto') {
    if (!datos.texto?.trim()) return { errores: { texto: 'Escribí el texto que va a mostrar el código.' } };
    return { contenido: datos.texto, avisos: [] };
  }
  if (tipo === 'wifi') return contenidoWifi(datos);
  if (tipo === 'whatsapp') {
    const r = enlaceWhatsapp(datos.telefono, datos.mensaje);
    return r.errores ? r : { contenido: r.enlace, avisos: r.avisos };
  }
  throw new Error(`Tipo desconocido: ${tipo}`);
}

/** Devuelve una matriz de verdadero (oscuro) y falso (claro), sin el margen. Nulo si no entra. */
export function matriz(texto, nivel = 'M') {
  const qr = qrcode(0, nivel);
  qr.addData(texto, 'Byte');
  try { qr.make(); } catch { return null; }
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, f) => Array.from({ length: n }, (_, c) => qr.isDark(f, c)));
}

/** Un solo trazo para todo el código: así no aparecen líneas finas entre cuadrados al imprimir. */
export function trazo(m) {
  let d = '';
  m.forEach((fila, f) => {
    for (let c = 0; c < fila.length; c++) {
      if (!fila[c]) continue;
      let ancho = 1;
      while (fila[c + ancho]) ancho++;
      d += `M${c + MARGEN} ${f + MARGEN}h${ancho}v1h-${ancho}z`;
      c += ancho;
    }
  });
  return d;
}

const COLOR = /^#[0-9a-f]{6}$/i;

export function svg(m, { oscuro = '#000000', claro = '#ffffff' } = {}) {
  if (!COLOR.test(oscuro) || !COLOR.test(claro)) throw new Error('Color inválido');
  const lado = m.length + MARGEN * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lado} ${lado}" width="${lado * 10}" height="${lado * 10}" shape-rendering="crispEdges"><path fill="${claro}" d="M0 0h${lado}v${lado}H0z"/><path fill="${oscuro}" d="${trazo(m)}"/></svg>`;
}

export function luminancia(color) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contraste(oscuro, claro) {
  const a = luminancia(oscuro), b = luminancia(claro);
  const razon = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const invertido = a > b;
  return { razon, invertido, sirve: !invertido && razon >= CONTRASTE_MINIMO };
}

/** Lado mínimo recomendado en centímetros: medio milímetro por módulo, y nunca menos de 2 cm. */
export const ladoMinimo = m => Math.max(2, Math.ceil((m.length + MARGEN * 2) * 0.5) / 10);
