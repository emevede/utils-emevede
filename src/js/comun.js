// Lo que comparten todas las páginas.

export const $ = (selector, dentro = document) => dentro.querySelector(selector);
export const $$ = (selector, dentro = document) => [...dentro.querySelectorAll(selector)];

/** Crea un elemento. El texto entra siempre como texto, nunca como HTML. */
export function crear(etiqueta, propiedades = {}, ...hijos) {
  const e = document.createElement(etiqueta);
  Object.assign(e, propiedades);
  e.append(...hijos.filter(h => h !== null && h !== undefined && h !== false));
  return e;
}

export function datosDe(form) {
  const datos = Object.fromEntries(new FormData(form));
  for (const c of $$('input[type=checkbox]', form)) datos[c.name] = c.checked;
  return datos;
}

/** Muestra cada error debajo de su campo. Devuelve el primer campo con error. */
export function mostrarErrores(form, errores = {}) {
  let primero = null;
  for (const p of $$('.error', form)) {
    const nombre = p.dataset.campo, campo = form.elements[nombre], texto = errores[nombre] ?? '';
    if (p.textContent !== texto) p.textContent = texto;
    if (texto) campo.setAttribute('aria-invalid', 'true'); else campo.removeAttribute('aria-invalid');
    if (texto) primero ??= campo;
  }
  return primero;
}

/**
 * Al enviar: errores o resultado. Después del primer envío, el resultado se actualiza al escribir.
 * `calcular` devuelve { errores } o lo que necesite `mostrar`.
 */
export function herramienta({ form, calcular, mostrar, ocultar, titulo }) {
  let usada = false;
  const actualizar = enviado => {
    const r = calcular(datosDe(form));
    const primero = mostrarErrores(form, r.errores);
    if (r.errores) { ocultar(); if (enviado) primero?.focus(); return; }
    mostrar(r);
    if (enviado) { titulo.focus({ preventScroll: true }); acercar(titulo); }
  };
  form.addEventListener('submit', ev => { ev.preventDefault(); usada = true; actualizar(true); });
  form.addEventListener('input', () => { if (usada) actualizar(false); });
  form.addEventListener('change', () => { if (usada) actualizar(false); });
  return { actualizar: () => usada && actualizar(false) };
}

export function acercar(elemento) {
  const { top, bottom } = elemento.getBoundingClientRect();
  if (top >= 0 && bottom <= innerHeight * 0.6) return;
  elemento.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}

export function mostrarAvisos(lista, avisos = []) {
  lista.replaceChildren(...avisos.map(a => crear('li', { textContent: a })));
  lista.hidden = !avisos.length;
}

/** El botón confirma en su propio texto y en una región que leen los lectores de pantalla. */
export function botonCopiar(boton, texto) {
  const original = boton.textContent;
  const estado = crear('span', { className: 'nota' });
  estado.setAttribute('role', 'status');
  boton.parentElement.append(estado);
  let reloj;
  boton.addEventListener('click', async () => {
    let bien = true;
    try { await navigator.clipboard.writeText(texto()); } catch { bien = false; }
    boton.textContent = bien ? 'Copiado' : original;
    estado.textContent = bien ? 'Ya podés pegarlo.' : 'El navegador no dejó copiar. Seleccioná el texto y copialo a mano.';
    clearTimeout(reloj);
    reloj = setTimeout(() => { boton.textContent = original; if (bien) estado.textContent = ''; }, 2500);
  });
}

/** Pasa una dirección al generador de QR sin ponerla en la barra ni enviarla. */
const PASE = 'utiles:qr';
export function llevarAlQr(direccion) { try { sessionStorage.setItem(PASE, direccion); } catch { /* sin almacenamiento, se abre vacío */ } location.href = '/qr/'; }
export function traidaAlQr() { try { const v = sessionStorage.getItem(PASE); sessionStorage.removeItem(PASE); return v; } catch { return null; } }

if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
