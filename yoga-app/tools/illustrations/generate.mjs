/**
 * Generates the pose illustrations for an instructor with an image model.
 *
 *   node tools/illustrations/generate.mjs --instructor asha [--provider google|openai]
 *        [--pose cat-cow,bridge] [--reference] [--force] [--dry-run] [--keep-background]
 *
 * Google (Gemini) is the default: it held one character steadiest across a series of images.
 * No image model follows written pose descriptions reliably, so every pose also gets a pose
 * guide image drawn from the app's pose data (npm run illustrations:silhouettes).
 *
 * Steps for an instructor:
 * 1. Reference sheet (assets/illustrations/<set>/reference.png): the character from the front,
 *    side and back, in the outfit. Made once; --reference makes it again. Check it by eye
 *    before generating poses: every pose copies this face, body and outfit.
 * 2. One image per pose (right side; the app mirrors it for the left side), sent with the
 *    reference sheet and the pose's guide silhouette so the character and the pose both hold.
 * 3. Rewrites src/data/illustrations.ts so the app uses the new images.
 *
 * Prompts: prompts/style.md (shared look), prompts/<set>.md (the character), the instructor's
 * outfit in src/data/instructors.json, and each pose's view and description in poses.json.
 *
 * Keys come from the environment and are never printed:
 *   Google:  GEMINI_API_KEY   (model: GEMINI_IMAGE_MODEL, default gemini-2.5-flash-image)
 *   OpenAI:  OPENAI_API_KEY   (model: OPENAI_IMAGE_MODEL, default gpt-image-1)
 *
 * Google returns images on a flat background; the script makes it transparent (flood fill from
 * the edges, in a headless browser through Playwright) so the art suits day and night themes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeIndex } from './write-index.mjs';
import { clearBackground } from './background.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};

const provider = option('provider', 'google');
const dryRun = flag('dry-run');
const instructors = JSON.parse(fs.readFileSync(path.join(root, 'src/data/instructors.json'), 'utf8'));
const instructor = instructors.find((i) => i.id === option('instructor'));
if (!instructor) {
  console.error(`Choose an instructor with --instructor (${instructors.map((i) => i.id).join(', ')}).`);
  process.exit(1);
}
const set = instructor.illustrationSet;
const poses = JSON.parse(fs.readFileSync(path.join(here, 'poses.json'), 'utf8'));
const poseIds = (option('pose') ?? Object.keys(poses).filter((k) => !k.startsWith('_')).join(',')).split(',');
const outDir = path.join(root, 'assets/illustrations', set);
const guideDir = path.join(here, 'guides', set);
fs.mkdirSync(outDir, { recursive: true });

const read = (f) => fs.readFileSync(path.join(here, 'prompts', f), 'utf8').trim();
const style = read('style.md');
const character = read(`${set}.md`);
const outfit = instructor.outfit ? `Outfit: ${instructor.outfit}` : '';

const referencePrompt = [
  style,
  character,
  outfit,
  'Make a character reference sheet: the same person three times side by side, full body, standing relaxed with arms by the sides: facing front, in left profile, and from the back. Even spacing, same scale, whole body visible in each.',
].filter(Boolean).join('\n\n');

const posePrompt = (id) => [
  style,
  character,
  outfit,
  `Pose: ${poses[id].description}`,
  'The first image is this character\'s reference sheet: keep the same face, hair, body and outfit exactly. ' +
    'The second image is a rough pose guide silhouette: match its body position and viewing angle, but draw correct, natural human anatomy rather than copying its flaws. ' +
    'One person only, whole body visible and centered, nothing cropped, square image.',
].filter(Boolean).join('\n\n');

// Providers ------------------------------------------------------------------------------

function requireKey(name) {
  const key = process.env[name];
  if (!key) {
    console.error(`${name} is not set. Add the key to your environment (never to a file in the repository) and run again.`);
    process.exit(1);
  }
  return key;
}

async function check(res) {
  if (res.ok) return res.json();
  const text = await res.text();
  throw new Error(`${res.status} ${res.statusText}: ${text.slice(0, 500)}`);
}

const openai = {
  ext: 'webp',
  async generate(prompt, size) {
    const key = requireKey('OPENAI_API_KEY');
    const body = { model: process.env.OPENAI_IMAGE_MODEL ?? 'gpt-image-1', prompt, size, quality: 'high', background: 'transparent', output_format: 'png', n: 1 };
    const json = await check(await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }));
    return Buffer.from(json.data[0].b64_json, 'base64');
  },
  async edit(prompt, images) {
    const key = requireKey('OPENAI_API_KEY');
    const form = new FormData();
    form.append('model', process.env.OPENAI_IMAGE_MODEL ?? 'gpt-image-1');
    form.append('prompt', prompt);
    form.append('size', '1024x1024');
    form.append('quality', 'high');
    form.append('background', 'transparent');
    form.append('input_fidelity', 'high');
    form.append('output_format', 'webp');
    form.append('output_compression', '85');
    for (const file of images) form.append('image[]', new Blob([fs.readFileSync(file)], { type: 'image/png' }), path.basename(file));
    const json = await check(await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: form,
    }));
    return Buffer.from(json.data[0].b64_json, 'base64');
  },
};

const google = {
  ext: 'png',
  opaque: true,
  async call(prompt, images, aspectRatio) {
    const key = requireKey('GEMINI_API_KEY');
    const model = process.env.GEMINI_IMAGE_MODEL ?? 'gemini-2.5-flash-image';
    const parts = [
      { text: `${prompt}\n\nBackground: plain flat solid color #ebe1c8, nothing else.` },
      ...images.map((f) => ({ inline_data: { mime_type: 'image/png', data: fs.readFileSync(f).toString('base64') } })),
    ];
    const json = await check(await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio } } }),
    }));
    const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData ?? p.inline_data);
    if (!part) throw new Error(`No image in the response: ${JSON.stringify(json).slice(0, 500)}`);
    return Buffer.from((part.inlineData ?? part.inline_data).data, 'base64');
  },
  generate(prompt) {
    return this.call(prompt, [], '3:2');
  },
  edit(prompt, images) {
    return this.call(prompt, images, '1:1');
  },
};

const api = { openai, google }[provider];
if (!api) {
  console.error('Provider must be openai or google.');
  process.exit(1);
}

// Run ------------------------------------------------------------------------------------

const referenceFile = path.join(outDir, 'reference.png');
if (flag('reference') || !fs.existsSync(referenceFile)) {
  console.log(`\n# Reference sheet for ${instructor.name}\n${referencePrompt}`);
  if (!dryRun) {
    fs.writeFileSync(referenceFile, await api.generate(referencePrompt, '1536x1024'));
    console.log(`wrote ${path.relative(root, referenceFile)}. Look at it before trusting the poses.`);
  }
}

for (const id of poseIds) {
  if (!poses[id]) {
    console.warn(`skipping unknown pose ${id}`);
    continue;
  }
  const outFile = path.join(outDir, `${id}.${api.ext}`);
  if (fs.existsSync(outFile) && !flag('force')) {
    console.log(`${id}: already done (use --force to redo)`);
    continue;
  }
  const guide = path.join(guideDir, `${id}.guide.png`);
  const prompt = posePrompt(id);
  console.log(`\n# ${id}\n${prompt}`);
  if (dryRun) continue;
  try {
    if (!fs.existsSync(guide)) console.warn(`${id}: no pose guide (run npm run illustrations:silhouettes); the pose may drift`);
    const inputs = [referenceFile, ...(fs.existsSync(guide) ? [guide] : [])];
    let image = await api.edit(prompt, inputs);
    if (api.opaque && !flag('keep-background')) image = await clearBackground(image);
    fs.writeFileSync(outFile, image);
    console.log(`wrote ${path.relative(root, outFile)}`);
  } catch (e) {
    console.error(`${id} failed: ${e.message}`);
  }
}

if (!dryRun) writeIndex();
