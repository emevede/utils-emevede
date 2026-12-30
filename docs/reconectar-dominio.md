# Reconectar utiles.emevede.com

Hoy la dirección no resuelve. Las páginas ya la usan como dirección principal, en los datos para redes y en el mapa del sitio. Por eso conviene conectarla antes de difundirlas.

Hace falta acceso a la cuenta de Cloudflare que tiene el proyecto de Pages y la zona `emevede.com`. Fuente: [dominios propios en Pages](https://developers.cloudflare.com/pages/configuration/custom-domains/).

## Antes

1. Fusioná el pull request y comprobá que el despliegue terminó bien.
2. Abrí `https://utils-emevede.pages.dev/qr/`. Tiene que aparecer el generador.

## Conectar

1. En Cloudflare: **Workers & Pages**, el proyecto `utils-emevede`, **Custom domains**, **Set up a domain**.
2. Escribí `utiles.emevede.com` y confirmá.
3. Cloudflare propone un registro `CNAME` de `utiles` a `utils-emevede.pages.dev`. Aceptalo.
4. Esperá a que figure **Active**.

Empezá siempre por el proyecto. Si se crea el `CNAME` a mano sin agregar antes el dominio en Pages, la dirección da error 522.

No hay que tocar ningún otro registro: el correo y el sitio principal no dependen de este.

## Comprobar

```sh
dig +short utiles.emevede.com
curl -sI https://utiles.emevede.com/qr/ | head -1          # HTTP/2 200
curl -sI https://utiles.emevede.com/nada | head -1         # HTTP/2 404
curl -sI https://utiles.emevede.com/correo/ | grep -i content-security
```

Después abrí `/correo/` en un navegador y revisá un dominio.

En la configuración del proyecto, dejá apagado **Web Analytics**: la página de privacidad dice que no hay estadísticas, y la política de seguridad lo bloquearía.

## Volver atrás

En **Custom domains**, quitá el dominio y borrá el `CNAME` de `utiles`. El sitio sigue en `utils-emevede.pages.dev`.
