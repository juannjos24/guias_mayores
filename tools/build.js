#!/usr/bin/env node
'use strict';
/* ============================================================
   build.js — Genera una carpeta por invitado (/juan/, /maria-jose/…) con su nombre
   en las etiquetas Open Graph y su imagen, para que WhatsApp muestre la vista previa
   personalizada (WhatsApp no ejecuta JavaScript, por eso ?n=Juan no basta para eso).

   Uso:  node tools/build.js           páginas + imágenes + enlaces.md
         node tools/build.js --no-og   sin regenerar imágenes
   Lee:  tools/invitados.txt (un nombre por línea) e index.html (plantilla)
   Sin dependencias. Las imágenes necesitan google-chrome/chromium e ImageMagick (convert).
   ============================================================ */
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const BASE_URL = 'https://juannjos24.github.io/invitacion_guias_mayores/';   // ← cámbiala si el repo o el usuario es otro
const NO_OG = process.argv.includes('--no-og');

const nombres = fs.readFileSync(path.join(__dirname, 'invitados.txt'), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const RESERVADAS = ['assets', 'src', 'tools', 'backend'];
const template = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

const chrome = NO_OG ? null : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].find((b) => spawnSync('which', [b]).status === 0);
const hasConvert = spawnSync('which', ['convert']).status === 0;
const profile = chrome ? fs.mkdtempSync(path.join(os.tmpdir(), 'og-chrome-')) : null;
fs.mkdirSync(path.join(ROOT, 'assets/og'), { recursive: true });

function og(id, nombre) {
  const out = path.join(ROOT, 'assets/og', id + '.jpg');
  if (!chrome || !hasConvert) return fs.existsSync(out);
  const png = path.join(profile, id + '.png');
  const url = 'file://' + path.join(ROOT, 'tools/og.html') + (nombre ? '?n=' + encodeURIComponent(nombre) : '');
  // Chrome headless recorta el alto de la ventana: se captura de más y se recorta a 1200×630
  spawnSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--user-data-dir=' + profile,
    '--window-size=1200,900', '--virtual-time-budget=8000', '--screenshot=' + png, url], { stdio: 'ignore', timeout: 60000 });
  if (fs.existsSync(png)) spawnSync('convert', [png, '-crop', '1200x630+0+0', '+repage', '-quality', '88', out], { stdio: 'ignore' });
  return fs.existsSync(out);
}

if (!og('emperadores', '')) console.warn('! falta assets/og/emperadores.jpg (instala Chrome e ImageMagick y vuelve a correr)');
const filas = [];
for (const nombre of nombres) {
  const id = slug(nombre);
  if (!id || RESERVADAS.includes(id)) { console.warn('! nombre no válido: ' + nombre); continue; }
  const img = og(id, nombre) ? id : 'emperadores';
  const titulo = `${nombre}, tienes una invitación de Emperadores`;
  const html = template
    .replace('<meta charset="UTF-8">', '<!-- GENERADO por tools/build.js: no editar a mano -->\n  <base href="../">\n  <meta charset="UTF-8">')
    .replace(/<title>.*?<\/title>/, `<title>${esc(titulo)}</title>`)
    .replace('<meta name="invitado" content="">', `<meta name="invitado" content="${esc(nombre)}">`)
    .replace(/(property="og:title" content=")[^"]*/, '$1' + esc(titulo))
    .replace(/(property="og:image" content=")[^"]*/, '$1' + BASE_URL + 'assets/og/' + img + '.jpg')
    .replace(/(property="og:url" content=")[^"]*/, '$1' + BASE_URL + id + '/');
  fs.mkdirSync(path.join(ROOT, id), { recursive: true });
  fs.writeFileSync(path.join(ROOT, id, 'index.html'), html);
  filas.push(`| ${nombre} | ${BASE_URL}${id}/ |`);
  console.log('✓ /' + id + '/');
}
fs.writeFileSync(path.join(ROOT, 'enlaces.md'), `# Enlaces para compartir\n\nGenerado por \`node tools/build.js\`.\n\n| Invitado | Enlace |\n|---|---|\n${filas.join('\n')}\n\nSin generar carpeta también funciona: \`${BASE_URL}?n=Nombre\` (solo que la vista previa de WhatsApp será la genérica).\n`);
if (profile) fs.rmSync(profile, { recursive: true, force: true });
