// Builds www/ (what the Android app shows) from web/ (the web preview). Local copies of the icon font and of the slip
// reader replace the CDN links, so the app needs no network at all.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const web = path.join(root, 'web'), out = path.join(root, 'www'), mods = path.join(root, 'node_modules');
const copy = (from, to) => {
  if (!fs.existsSync(from)) throw new Error(`missing ${from}\n  folder holds: ${fs.existsSync(path.dirname(from)) ? fs.readdirSync(path.dirname(from)).join(', ') : '(no such folder)'}`);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true });
};

fs.rmSync(out, { recursive: true, force: true });
let html = fs.readFileSync(path.join(web, 'index.html'), 'utf8');
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error(`web/index.html no longer contains: ${from.slice(0, 70)}`);
  html = html.split(from).join(to);
};
swap('https://cdnjs.cloudflare.com/ajax/libs/ionicons/4.6.1/css/ionicons.min.css', 'vendor/ionicons/css/ionicons.min.css');
swap('<script>\n(async () => {', "<script>window.JOD_APP = { vendor: 'vendor/', picker: true };</script>\n<script>\n(async () => {");
swap('<title>จดรายจ่าย ตัวอย่างเว็บแอป</title>', '<title>จดรายจ่าย</title>');
swap('ในเบราว์เซอร์นี้เอง', 'ในเครื่องนี้เอง');
html = html.replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>\n?/, '');
if (html.includes('fonts.googleapis.com')) throw new Error('the web font link is still in the page');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), html);

copy(path.join(web, 'logo.jpg'), path.join(out, 'logo.jpg'));
copy(path.join(mods, 'tesseract.js/dist/tesseract.min.js'), path.join(out, 'vendor/tesseract/tesseract.min.js'));
// The slip reader's worker, engine core and model go in as script files that set one string each: Android does not
// let a worker load local files, so the page reads them with script tags and builds the worker from the strings.
const pack = (name, key, text) => fs.writeFileSync(path.join(out, 'vendor/tesseract', name), `window.JOD_PACK=window.JOD_PACK||{};window.JOD_PACK.${key}=${JSON.stringify(text)};\n`);
const text = (file) => { if (!fs.existsSync(file)) throw new Error(`missing ${file}`); return fs.readFileSync(file, 'utf8'); };
pack('pack-worker.js', 'worker', text(path.join(mods, 'tesseract.js/dist/worker.min.js')));
pack('pack-core-simd.js', 'core', text(path.join(mods, 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js')));
pack('pack-core.js', 'core', text(path.join(mods, 'tesseract.js-core/tesseract-core-lstm.wasm.js')));
pack('pack-model.js', 'model', fs.readFileSync(path.join(web, 'eng.traineddata')).toString('base64'));
copy(path.join(mods, 'ionicons/dist/css/ionicons.min.css'), path.join(out, 'vendor/ionicons/css/ionicons.min.css'));
copy(path.join(mods, 'ionicons/dist/fonts'), path.join(out, 'vendor/ionicons/fonts'));

const list = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(path.join(dir, e.name)) : [path.join(dir, e.name)]));
for (const file of list(out)) console.log(String(fs.statSync(file).size).padStart(9), path.relative(root, file));
