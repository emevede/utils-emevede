// Enlaces de WhatsApp: https://faq.whatsapp.com/5913398998672934

const CELULAR = /^9[1-9]\d{6}$/;
const FIJO = /^[24]\d{7}$/;

/** Lleva un teléfono escrito de cualquier forma al formato internacional, sin signos. */
export function normalizarTelefono(texto) {
  const crudo = String(texto ?? '').trim();
  if (!crudo) return { error: 'Escribí el número. Por ejemplo: 09X XXX XXX' };
  if (/[^\d\s()+.\-/]/.test(crudo)) return { error: 'El número tiene letras u otros signos. Dejá solo los dígitos.' };
  let n = crudo.replace(/\D/g, '');
  const internacional = crudo.startsWith('+') || n.startsWith('00');
  n = n.replace(/^00/, '');
  if (internacional && !n.startsWith('598')) {
    if (!/^[1-9]\d{6,14}$/.test(n)) return { error: 'El número internacional no está completo. Escribilo con el código de país.' };
    return { valor: n, pais: 'otro', escrito: `+${n}` };
  }
  if (n.startsWith('598') && n.length > 9) n = n.slice(3);
  n = n.replace(/^0/, '');
  if (CELULAR.test(n)) return { valor: `598${n}`, pais: 'uy', clase: 'celular', escrito: `+598 ${n.slice(0, 2)} ${n.slice(2, 5)} ${n.slice(5)}` };
  if (FIJO.test(n)) return { valor: `598${n}`, pais: 'uy', clase: 'fijo', escrito: `+598 ${n.slice(0, 4)} ${n.slice(4)}` };
  if (/^9/.test(n) && n.length < 8) return { error: `Faltan dígitos: un celular uruguayo tiene 9, contando el cero. Escribiste ${n.length + 1}.` };
  if (/^9/.test(n) && n.length > 8) return { error: `Sobran dígitos: un celular uruguayo tiene 9, contando el cero. Escribiste ${n.length + 1}.` };
  return { error: 'No parece un número uruguayo. Si es de otro país, escribilo con + y el código de país.' };
}

export function enlaceWhatsapp(telefono, mensaje = '') {
  const t = normalizarTelefono(telefono);
  if (t.error) return { errores: { telefono: t.error } };
  const avisos = [];
  if (t.clase === 'fijo') avisos.push('Es un teléfono fijo. Funciona solo si ese número está registrado en WhatsApp Business.');
  if (t.pais === 'otro') avisos.push('Es un número de otro país: no comprobamos que la cantidad de dígitos sea la correcta.');
  const texto = String(mensaje ?? '').replace(/\r\n?/g, '\n').trim().toWellFormed();
  if (texto.length > 1000) avisos.push('El mensaje es largo. En un enlace conviene una o dos frases: la persona lo puede completar.');
  return { enlace: `https://wa.me/${t.valor}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`, telefono: t, avisos };
}
