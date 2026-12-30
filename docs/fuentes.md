# Fuentes

Consultadas el 30 de diciembre de 2026.

## Botón de arrepentimiento

- [Ley 20.531, artículo 108](https://www.impo.com.uy/bases/leyes/20531-2026/108): texto nuevo del artículo 16 de la Ley 17.250. Rige desde el 1 de enero de 2027, por el [artículo 2](https://www.impo.com.uy/bases/leyes/20531-2026/2).
- [Defensa del Consumidor](https://www.gub.uy/ministerio-economia-finanzas/comunicacion/noticias/udeco-informo-sobre-cambios-compras-web-nuevo-boton-arrepentimiento-10-dias), 12 de noviembre de 2026: excepciones.

La noticia dice que el plazo anterior era de cinco días corridos. El [texto anterior de la ley](https://www.impo.com.uy/bases/leyes/17250-2000/16) dice hábiles. Se usa el de la ley.

La lista de control cubre solo el botón de arrepentimiento. La noticia menciona además dos resoluciones del Mercosur, 17/26 y 31/26, que no están en la lista.

## RUT

- [Estructura](https://www.oecd.org/content/dam/oecd/en/topics/policy-issue-focus/aeoi/uruguay-tin.pdf), OCDE: dos dígitos de registro, seis de número, 001 y uno verificador.
- [Registro 22](https://www.gub.uy/direccion-general-impositiva/comunicacion/noticias/nueva-numeracion-del-rut) para los inscriptos desde octubre de 2024, DGI.

**No hay fuente oficial de la cuenta del dígito verificador.** La DGI la clasificó como reservada en abril de 2024, y la [Unidad de Acceso a la Información Pública](https://www.gub.uy/unidad-acceso-informacion-publica/sites/unidad-acceso-informacion-publica/files/2024-09/RESUAIP24145.pdf) lo avaló. Se usa la que ya circula en programas de facturación y en [python-stdnum](https://github.com/arthurdejong/python-stdnum/blob/master/stdnum/uy/rut.py).

Cómo se comprobó: se compararon los 2921 números distintos de dos listas públicas de la Ursea ([empresas registradas](https://www.gub.uy/unidad-reguladora-servicios-energia-agua/sites/unidad-reguladora-servicios-energia-agua/files/2025-08/Empresas%20registradas%20en%20Ursea.%20Actualizaci%C3%B3n%20mayo%202025.pdf) y [propietarios](https://www.gub.uy/unidad-reguladora-servicios-energia-agua/sites/unidad-reguladora-servicios-energia-agua/files/2025-06/Propietarios.pdf)). Coincidieron todos, con registros del 01 al 22; 22 de ellos empiezan con 22. Las listas no se guardan acá porque nombran a personas. Las pruebas usan solo los de UTE y Antel.

La página dice si el número es válido, pero no cuál sería el dígito correcto.

## Correo

- SPF: [RFC 7208](https://www.rfc-editor.org/rfc/rfc7208). DMARC: [RFC 9989](https://www.rfc-editor.org/rfc/rfc9989), de mayo de 2026, que reemplaza al 7489.
- DNS sobre HTTPS: [Cloudflare](https://developers.cloudflare.com/1.1.1.1/encryption/dns-over-https/make-api-requests/dns-json/) y [Google](https://developers.google.com/speed/public-dns/docs/doh/json).

No se comprueban: DKIM, las consultas de SPF sin respuesta (el RFC admite dos) ni las direcciones a las que llevan `a`, `mx` y `exists`.

## Lo demás

- UTM: [parámetros](https://support.google.com/analytics/answer/10917952?hl=es) y [canales](https://support.google.com/analytics/answer/9756891?hl=es) de Google Analytics.
- WhatsApp: [clic para chatear](https://faq.whatsapp.com/5913398998672934/?locale=es_LA).
- Wi-Fi en QR: [formato de ZXing](https://github.com/zxing/zxing/wiki/Barcode-Contents).
- Criterios propios: contraste mínimo de 4,5 a 1 y medio milímetro por cuadrado al imprimir.
