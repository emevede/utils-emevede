// Validador de RUT uruguayo.
//
// La estructura es pública: dos dígitos de registro, seis de número, 001 y un dígito verificador.
//   https://www.oecd.org/content/dam/oecd/en/topics/policy-issue-focus/aeoi/uruguay-tin.pdf
//   https://www.gub.uy/direccion-general-impositiva/comunicacion/noticias/nueva-numeracion-del-rut (registro 22)
// La DGI no publica la cuenta del dígito verificador. Esta es la que usan los programas de
// facturación y python-stdnum; docs/fuentes.md dice con qué números se comprobó.
// A propósito, el resultado no informa cuál sería el dígito correcto.

const PESOS = [4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

export function validarRut(texto) {
  const crudo = String(texto ?? '').trim();
  if (!crudo) return { valido: false, motivo: 'vacio', mensaje: 'Escribí el RUT: son 12 dígitos.' };
  const n = crudo.replace(/^UY/i, '').replace(/[\s.\-]/g, '');
  if (/\D/.test(n)) return { valido: false, motivo: 'signos', mensaje: 'Un RUT tiene solo números. Revisá que no haya letras.' };
  if (n.length !== 12) return { valido: false, motivo: 'largo', mensaje: `Un RUT tiene 12 dígitos y escribiste ${n.length}.` + (n.length === 8 || n.length === 7 ? ' Puede ser una cédula de identidad.' : '') };
  const registro = Number(n.slice(0, 2));
  if (registro < 1 || registro > 22) return { valido: false, motivo: 'registro', mensaje: 'Los dos primeros dígitos de un RUT van del 01 al 22.' };
  if (n.slice(2, 8) === '000000') return { valido: false, motivo: 'numero', mensaje: 'Los seis dígitos del medio no pueden ser todos cero.' };
  if (n.slice(8, 11) !== '001') return { valido: false, motivo: 'final', mensaje: 'Antes del último dígito, un RUT lleva 001.' };
  const suma = PESOS.reduce((total, peso, i) => total + peso * Number(n[i]), 0);
  if ((11 - (suma % 11)) % 11 !== Number(n[11])) return { valido: false, motivo: 'digito', mensaje: 'El dígito verificador no coincide. Hay al menos un número mal copiado.' };
  return { valido: true, numero: n, escrito: `${n.slice(0, 2)} ${n.slice(2, 8)} ${n.slice(8, 11)} ${n[11]}` };
}
