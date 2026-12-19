import { createRequire } from 'node:module';

/** Makes the flat background transparent: flood fill from the image edges, soft at the boundary. */
let browserPage;
export async function clearBackground(png) {
  if (!browserPage) {
    const { chromium } = createRequire(import.meta.url)('playwright');
    const browser = await chromium.launch();
    browserPage = await browser.newPage();
    process.on('exit', () => browser.close());
  }
  const out = await browserPage.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const { width: w, height: h } = c;
    const d = ctx.getImageData(0, 0, w, h);
    const px = d.data;
    // Background color: the median of the four corners.
    const corners = [0, w - 1, (h - 1) * w, h * w - 1].map((k) => [px[k * 4], px[k * 4 + 1], px[k * 4 + 2]]);
    const bg = [0, 1, 2].map((ch) => corners.map((c) => c[ch]).sort((a, b) => a - b)[1]);
    const dist = (k) => Math.hypot(px[k * 4] - bg[0], px[k * 4 + 1] - bg[1], px[k * 4 + 2] - bg[2]);
    const seen = new Uint8Array(w * h);
    const stack = [];
    for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
    while (stack.length) {
      const k = stack.pop();
      if (seen[k]) continue;
      seen[k] = 1;
      const e = dist(k);
      if (e > 48) continue; // reached the figure
      px[k * 4 + 3] = e < 18 ? 0 : Math.round(((e - 18) / 30) * 255); // soft edge
      const x = k % w;
      if (x > 0) stack.push(k - 1);
      if (x < w - 1) stack.push(k + 1);
      if (k >= w) stack.push(k - w);
      if (k < w * (h - 1)) stack.push(k + w);
    }
    ctx.putImageData(d, 0, 0);
    return c.toDataURL('image/png').split(',')[1];
  }, png.toString('base64'));
  return Buffer.from(out, 'base64');
}

