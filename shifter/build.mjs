// Puts the files in src/ together as one page: shifter/live/app-<version>.html, then points version.txt at it.
// Run: node shifter/build.mjs            (GitHub does this by itself after every change to shifter/src)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (f) => fs.readFileSync(path.join(here, 'src', f), 'utf8');
const icon = (n) => 'data:image/png;base64,' + fs.readFileSync(path.join(here, 'src/assets', `icon-${n}.png`)).toString('base64');

const files = fs.readdirSync(path.join(here, 'src/js')).filter((f) => f.endsWith('.js')).sort();
const js = "'use strict';\n{\n" + files.map((f) => src('js/' + f)).join('\n') + '\n}\n';
new vm.Script(js, { filename: 'shifter.js' }); // stops here if the code has a mistake
if (/<\/script/i.test(js)) throw Error('Write <\\/script> instead of </script> inside the code.');

let page = src('page.html');
const put = (mark, text) => {
  if (!page.includes(mark)) throw Error(`page.html must keep ${mark}`);
  page = page.split(mark).join(text);
};
put('/*FONT*/', src('assets/fonts.css'));
put('/*CSS*/', src('style.css'));
put('/*LIBS*/', '<script>' + src('assets/jszip.js') + '</script>');
put('/*APP*/', js);
put('/*ICON64*/', icon(64));
put('/*ICON180*/', icon(180));

const version = new Date(Date.now() + 8 * 36e5).toISOString().replace(/\D/g, '').slice(0, 14); // Philippine time
const live = path.join(here, 'live');
fs.mkdirSync(live, { recursive: true });
fs.writeFileSync(path.join(live, `app-${version}.html`), page);
fs.writeFileSync(path.join(here, 'version.txt'), version);
fs.readdirSync(live).filter((f) => /^app-\d{14}\.html$/.test(f)).sort().slice(0, -5).forEach((f) => fs.unlinkSync(path.join(live, f))); // keep the last five
console.log('Shifter', version, Math.round(page.length / 1024) + ' KB');
