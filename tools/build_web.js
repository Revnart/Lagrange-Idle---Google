// Inlines fonts, CSS, and JS into one offline HTML file: dist/index.html
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

const FONTS = [
  ['Plex', 'ibm-plex-sans', [400, 600]],
  ['PlexCond', 'ibm-plex-sans-condensed', [600]],
  ['PlexMono', 'ibm-plex-mono', [400, 600]],
];
const SUBSETS = [
  ['latin', 'U+0000-00FF,U+2000-206F,U+2212'],
  ['latin-ext', 'U+0100-02FF,U+1E00-1EFF'],
];
const SCRIPTS = [
  'config.js',
  'data.js',
  'content.js',
  'engine.js',
  'guide.js',
  'cloud.js',
  'flight.js',
  'ui.js',
];

function loadBundleJs() {
  const parts = SCRIPTS.map((file) => {
    const code = fs.readFileSync(path.join(SRC, file), 'utf8');
    new vm.Script(code, { filename: path.join('src', file) });
    return code;
  });
  const js = parts.join('\n');
  if (js.includes('</script')) {
    throw new Error('Inline script contains forbidden </script tag');
  }
  new vm.Script(js, { filename: 'dist/bundle.js' });
  return js;
}

// Illustrations: src/img/<name>.(svg|png|webp|jpg) becomes the CSS class .art-<name>.
// Slots without a file of their own show src/img/placeholder.svg.
const MIME = { '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
function artCss() {
  const dir = path.join(SRC, 'img');
  const files = fs.readdirSync(dir).filter((f) => MIME[path.extname(f)]).sort();
  files.sort((a, b) => b.startsWith('placeholder.') - a.startsWith('placeholder.'));
  return files.map((f) => {
    const name = path.basename(f, path.extname(f));
    const uri = `data:${MIME[path.extname(f)]};base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}`;
    return `${name === 'placeholder' ? '.pic' : `.pic.art-${name}`}{background-image:url(${uri})}`;
  }).join('');
}

function build() {
  let faces = '';
  for (const [fam, file, weights] of FONTS) {
    for (const [sub, rng] of SUBSETS) {
      for (const w of weights) {
        const fontPath = path.join(SRC, 'fonts', `${file}-${sub}-${w}-normal.woff2`);
        const b64 = fs.readFileSync(fontPath).toString('base64');
        faces += `@font-face{font-family:'${fam}';font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${b64}) format('woff2');unicode-range:${rng}}`;
      }
    }
  }

  /* Orbitron ships a latin subset only; other letters fall back to PlexMono */
  const orb = fs.readFileSync(path.join(SRC, 'fonts', 'orbitron-latin-600-normal.woff2')).toString('base64');
  faces += `@font-face{font-family:'Orbitron';font-weight:600;font-display:swap;src:url(data:font/woff2;base64,${orb}) format('woff2')}`;

  const css = faces + fs.readFileSync(path.join(SRC, 'style.css'), 'utf8') + artCss();
  const js = loadBundleJs();
  const iconPath = path.join(ROOT, 'android', 'res', 'mipmap-xxxhdpi', 'ic_launcher.png');
  const iconUri = `data:image/png;base64,${fs.readFileSync(iconPath).toString('base64')}`;
  const template = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  const html = template
    .replaceAll('/*ICON*/', iconUri)
    .replace('/*CSS*/', () => css)
    .replace('/*JS*/', () => js);

  fs.mkdirSync(DIST, { recursive: true });
  const outPath = path.join(DIST, 'index.html');
  fs.writeFileSync(outPath, html, 'utf8');
  return Buffer.byteLength(html, 'utf8');
}

if (require.main === module) {
  if (process.argv.includes('--check')) {
    loadBundleJs();
    console.log('Syntax check passed for all source scripts.');
  } else {
    const bytes = build();
    console.log(`Built dist/index.html (${bytes} bytes)`);
  }
}

module.exports = { build, loadBundleJs };
