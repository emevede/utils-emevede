# Útiles de Emevedé

Herramientas gratuitas para empresas. Todo corre en el navegador, sin registro.

| Herramienta | Dirección |
|---|---|
| Generador de códigos QR: dirección, texto, Wi-Fi y WhatsApp | `/qr/` |
| Direcciones con UTM para Google Analytics | `/url-ga4/` |
| Enlace de WhatsApp con mensaje | `/whatsapp/` |
| ¿Quién puede enviar correos con tu nombre? (SPF y DMARC) | `/correo/` |
| Validador de RUT uruguayo | `/rut/` |
| ¿Tu tienda está en regla? (botón de arrepentimiento) | `/tienda-en-regla/` |

## Privacidad

Lo que se escribe no sale del equipo. La única excepción es `/correo/`, que consulta el dominio en el DNS público de Cloudflare y de Google, y lo avisa antes. La política de seguridad de `src/_headers` impide cualquier otro envío.

## Levantar

Hace falta Node 22 o posterior.

```sh
npm ci
npm run dev        # http://localhost:8120
```

Es HTML, CSS y JavaScript con módulos, sin compilación: lo que está en `src/` es lo que se publica.

| Carpeta | Qué tiene |
|---|---|
| `src/js/lib/` | Las reglas de cada herramienta, sin interfaz |
| `src/js/` | La interfaz de cada página |
| `src/js/externo/` | `qrcode-generator` 2.0.4, copiada de npm sin cambios |
| `herramientas/` | Servidor local, imágenes para redes, versión y Lighthouse |
| `docs/` | [Fuentes](docs/fuentes.md) y [guía del dominio](docs/reconectar-dominio.md) |

**Después de cambiar algo en `src/`, corré `npm run version`.** Actualiza la copia que se usa sin conexión. Si te olvidás, falla una prueba. Quien ya visitó el sitio recibe la versión nueva cuando cierra todas las pestañas y vuelve a entrar.

La cabecera y el pie se repiten en cada página. Si cambiás uno, cambialos todos: también hay una prueba.

## Probar

```sh
npm test                                          # reglas, textos y enlaces
npx playwright install chromium firefox webkit    # una sola vez
npm run test:navegador                            # páginas, red, uso sin conexión y accesibilidad
npm run lighthouse                                # con `npm run dev` andando en otra terminal
```

Ninguna prueba llama a servicios externos.

## Desplegar

Cloudflare Pages está conectado a este repositorio: `main` se publica en producción y las demás ramas, como vista previa. En la configuración del proyecto:

- **Comando de compilación:** vacío.
- **Carpeta de salida:** `src`.

Para volver atrás, elegí un despliegue anterior en el panel y tocá *Rollback*.

## Licencia

El código es [MIT](LICENSE). No incluye el nombre ni el logotipo de Emevedé, que son marcas. Familjen Grotesk y Figtree tienen licencia OFL, en `src/fuentes/`. `qrcode-generator` es MIT, de Kazuhiko Arase.
