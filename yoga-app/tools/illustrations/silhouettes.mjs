/**
 * Draws placeholder pose silhouettes from the pose data, one per instructor and pose.
 * The app shows them (tinted) until real illustrations exist, and the generator can send
 * them to the image model as a pose guide.
 *
 *   npm run illustrations:silhouettes
 *
 * Renders the pose preview headless (same PoseAnimator as the old 3D stage), keeps only the
 * body's outline, and writes white-on-transparent PNG files to assets/illustrations/<set>/
 * plus dark-on-white pose guides for the image model to tools/illustrations/guides/<set>/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// Playwright is a development tool, not an app dependency: install it once with
// `npm install --no-save playwright && npx playwright install chromium` if it is missing.
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const poses = JSON.parse(fs.readFileSync(path.join(root, 'tools/illustrations/poses.json'), 'utf8'));
const instructors = JSON.parse(fs.readFileSync(path.join(root, 'src/data/instructors.json'), 'utf8'));
const SIZE = 1024;

execSync('npm run -s pose-preview:build', { cwd: root, stdio: 'inherit' });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 1400 } });
await page.route('http://preview.local/**', (route) => {
  const p = decodeURIComponent(new URL(route.request().url()).pathname);
  const file = path.join(root, p.endsWith('/') ? p + 'index.html' : p);
  return fs.existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
});

for (const inst of instructors) {
  const guide = inst.silhouetteGuide;
  if (!guide) continue;
  const outDir = path.join(root, 'assets/illustrations', inst.illustrationSet);
  fs.mkdirSync(outDir, { recursive: true });
  for (const [poseId, spec] of Object.entries(poses)) {
    if (poseId.startsWith('_')) continue;
    const q = new URLSearchParams({ pose: poseId, still: '1', bare: '1', model: guide.model, dir: spec.view.join(','), hide: (guide.hide ?? []).join(',') });
    await page.goto(`http://preview.local/tools/pose-preview/?${q}`);
    await page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 60000 });
    const dataUrl = await page.evaluate((size) => {
      const src = document.querySelector('canvas');
      const w = src.width;
      const h = src.height;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.drawImage(src, 0, 0);
      const img = ctx.getImageData(0, 0, w, h);
      // Keep the body: drop small specks that are not connected to it (hidden clothing seams).
      const label = new Int32Array(w * h).fill(-1);
      const sizes = [];
      const stack = [];
      for (let start = 0; start < w * h; start++) {
        if (label[start] !== -1 || img.data[start * 4 + 3] <= 8) continue;
        const id = sizes.length;
        let count = 0;
        label[start] = id;
        stack.push(start);
        while (stack.length) {
          const k = stack.pop();
          count++;
          const x = k % w;
          const y = (k - x) / w;
          for (const n of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, y > 0 ? k - w : -1, y < h - 1 ? k + w : -1]) {
            if (n >= 0 && label[n] === -1 && img.data[n * 4 + 3] > 8) {
              label[n] = id;
              stack.push(n);
            }
          }
        }
        sizes.push(count);
      }
      const keep = Math.max(...sizes) * 0.04;
      let x0 = w, y0 = h, x1 = 0, y1 = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const k = y * w + x;
        const i = k * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
        if (label[k] >= 0 && sizes[label[k]] < keep) img.data[i + 3] = 0;
        if (img.data[i + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      ctx.putImageData(img, 0, 0);
      // Fit the figure in the square: 84% of the width or height, standing on a common floor line.
      const bw = x1 - x0 + 1;
      const bh = y1 - y0 + 1;
      const scale = Math.min((size * 0.84) / bw, (size * 0.84) / bh);
      const out = document.createElement('canvas');
      out.width = size;
      out.height = size;
      const o = out.getContext('2d');
      o.imageSmoothingQuality = 'high';
      const dw = bw * scale;
      const dh = bh * scale;
      o.drawImage(c, x0, y0, bw, bh, (size - dw) / 2, size * 0.92 - dh, dw, dh);
      // Pose guide for the image model: the same outline, dark on white.
      const guide = document.createElement('canvas');
      guide.width = size;
      guide.height = size;
      const g = guide.getContext('2d');
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, size, size);
      const tinted = document.createElement('canvas');
      tinted.width = size;
      tinted.height = size;
      const t = tinted.getContext('2d');
      t.drawImage(out, 0, 0);
      t.globalCompositeOperation = 'source-in';
      t.fillStyle = '#404040';
      t.fillRect(0, 0, size, size);
      g.drawImage(tinted, 0, 0);
      return [out.toDataURL('image/png'), guide.toDataURL('image/png')];
    }, SIZE);
    const file = path.join(outDir, `${poseId}.silhouette.png`);
    fs.writeFileSync(file, Buffer.from(dataUrl[0].split(',')[1], 'base64'));
    const guideDir = path.join(root, 'tools/illustrations/guides', inst.illustrationSet);
    fs.mkdirSync(guideDir, { recursive: true });
    fs.writeFileSync(path.join(guideDir, `${poseId}.guide.png`), Buffer.from(dataUrl[1].split(',')[1], 'base64'));
    console.log('wrote', path.relative(root, file), 'and its pose guide');
  }
}
await browser.close();
