/**
 * Builds the web version as a self-contained folder that works from any sub-path,
 * for example as a private claude.ai page you can open on a phone.
 *
 *   node tools/web-artifact/build.mjs [outDir] [--model name=url ...]     (default: dist-artifact)
 *
 * The claude.ai artifact host does not serve .vrm files as page files. Upload each model as
 * an asset (any .glb name) and pass its URL, for example
 *   --model placeholder-sample-a=/_blob/<id>
 * so the bundle loads the model from there. The .vrm files are then left out of the folder.
 *
 * Steps: `expo export --platform web`, then
 * - script tags and the favicon use relative paths,
 * - asset and lazy-chunk URLs in the bundles are prefixed with the page's own folder at runtime,
 * - history calls keep the page's URL unchanged (sandboxed frames may refuse URL changes);
 *   navigation still works because Expo Router keeps its own state.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const modelUrls = new Map();
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--model') {
    const [name, url] = args.splice(i, 2)[1].split('=');
    modelUrls.set(name, url);
    i--;
  }
}
const outDir = path.resolve(args[0] ?? 'dist-artifact');
fs.rmSync(outDir, { recursive: true, force: true });
execSync(`npx expo export --platform web --output-dir "${outDir}"`, {
  stdio: 'inherit',
  env: { ...process.env, EXPO_OFFLINE: '1' },
});

const PRELUDE = `<script>
window.__YB = new URL('./', location.href).href;
(function () {
  var h = window.history;
  ['pushState', 'replaceState'].forEach(function (k) {
    var orig = h[k].bind(h);
    h[k] = function (state, title) {
      try { return orig(state, title); } catch (e) { return undefined; }
    };
  });
})();
</script>`;

const indexPath = path.join(outDir, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
html = html
  .replace(/src="\/_expo\//g, 'src="./expo/')
  .replace('href="/favicon.ico"', 'href="./favicon.ico"')
  .replace('<title>Yoga</title>', '<title>Yoga</title>\n    <meta name="claude:search" content="A personal animated yoga practice app. A 3D instructor demonstrates each pose on a mat with a large hold timer, breath count and spoken-style cue text. Flows for the lower back, psoas and hips can be played, edited and reordered. Styled in green, parchment and gilt.">')
  .replace('<div id="root"></div>', '<div id="root"></div>\n  ' + PRELUDE);
fs.writeFileSync(indexPath, html);

const jsDir = path.join(outDir, '_expo/static/js/web');

// Route chunks are named after files like [id].tsx. Brackets and dots in URLs are fragile
// on some hosts, so give those chunks plain names and update every reference.
const renames = new Map();
for (const file of fs.readdirSync(jsDir)) {
  const safe = file.replace(/\[\.\.\.([^\]]+)\]/g, 'all-$1').replace(/\[([^\]]+)\]/g, 'by-$1');
  if (safe !== file) {
    fs.renameSync(path.join(jsDir, file), path.join(jsDir, safe));
    renames.set(file, safe);
  }
}
for (const file of [...fs.readdirSync(jsDir).map((f) => path.join(jsDir, f)), indexPath]) {
  let text = fs.readFileSync(file, 'utf8');
  for (const [from, to] of renames) text = text.split(from).join(to);
  fs.writeFileSync(file, text);
}

// Hosts may reserve names that start with an underscore: rename the folder and such chunks.
for (const file of fs.readdirSync(jsDir)) {
  if (file.startsWith('_')) {
    const safe = 'u' + file;
    fs.renameSync(path.join(jsDir, file), path.join(jsDir, safe));
    renames.set(file, safe);
  }
}
fs.renameSync(path.join(outDir, '_expo'), path.join(outDir, 'expo'));
const newJsDir = path.join(outDir, 'expo/static/js/web');
for (const file of [...fs.readdirSync(newJsDir).map((f) => path.join(newJsDir, f)), indexPath]) {
  let text = fs.readFileSync(file, 'utf8');
  for (const [from, to] of renames) text = text.split('/' + from).join('/' + to);
  text = text.split('/_expo/static/').join('/expo/static/');
  fs.writeFileSync(file, text);
}

let rewrites = 0;
for (const file of fs.readdirSync(newJsDir)) {
  if (!file.endsWith('.js')) continue;
  const p = path.join(newJsDir, file);
  const before = fs.readFileSync(p, 'utf8');
  const after = before
    .replace(/exports="\/assets\//g, 'exports=window.__YB+"assets/')
    .replace(/uri:"\/assets\//g, 'uri:window.__YB+"assets/')
    .replace(/(":)"\/expo\/static\//g, '$1window.__YB+"expo/static/');
  if (after !== before) {
    rewrites++;
    fs.writeFileSync(p, after);
  }
  const left = after.match(/"\/(assets|_?expo)\//g);
  if (left) console.warn(`warning: ${file} still has ${left.length} absolute paths`);
}
// Point models at uploaded assets when asked, and leave those .vrm files out.
for (const [name, url] of modelUrls) {
  let found = false;
  for (const file of fs.readdirSync(newJsDir)) {
    const p = path.join(newJsDir, file);
    const text = fs.readFileSync(p, 'utf8');
    const re = new RegExp(`window\\.__YB\\+"assets/assets/models/${name}\\.[0-9a-f]+\\.vrm"`, 'g');
    if (re.test(text)) {
      fs.writeFileSync(p, text.replace(re, JSON.stringify(url)));
      found = true;
    }
  }
  if (!found) console.warn(`warning: model ${name} not found in the bundles`);
  const modelDir = path.join(outDir, 'assets/assets/models');
  for (const f of fs.existsSync(modelDir) ? fs.readdirSync(modelDir) : []) {
    if (f.startsWith(name + '.')) fs.rmSync(path.join(modelDir, f));
  }
}
console.log(`web artifact ready in ${outDir} (${rewrites} bundles rewritten)`);
