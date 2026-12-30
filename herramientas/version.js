// Anota en src/sw.js la lista de archivos y una huella de su contenido.
// Uso: npm run version          (escribe)
//      npm run version -- --ver (solo comprueba; lo usan las pruebas)
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const FUERA = /^(sw\.js|_headers|_redirects|404\.html|robots\.txt|sitemap\.xml|img\/redes\/.*|fuentes\/OFL.*|.*\.DS_Store)$/;

const archivos = readdirSync(SRC, { recursive: true, withFileTypes: true })
  .filter(d => d.isFile()).map(d => `${d.parentPath}/${d.name}`.replaceAll('//', '/').slice(SRC.length)).filter(a => !FUERA.test(a)).sort();
const huella = createHash('sha256');
for (const a of [...archivos, '_headers']) huella.update(a).update(readFileSync(SRC + a));
const lista = archivos.map(a => `/${a.replace(/(^|\/)index\.html$/, '$1')}`);

const antes = readFileSync(`${SRC}sw.js`, 'utf8');
const despues = antes
  .replace(/^const VERSION = .*;$/m, `const VERSION = '${huella.digest('hex').slice(0, 12)}';`)
  .replace(/^const ARCHIVOS = .*;$/m, `const ARCHIVOS = ${JSON.stringify(lista)};`);
if (process.argv.includes('--ver')) {
  if (antes !== despues) { console.error('src/sw.js quedó atrás: corré `npm run version`.'); process.exit(1); }
  console.log('src/sw.js está al día');
} else { writeFileSync(`${SRC}sw.js`, despues); console.log(`${lista.length} archivos para usar sin conexión`); }
