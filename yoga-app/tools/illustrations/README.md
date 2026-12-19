# Pose illustrations

Each instructor is a set of illustrations, one per pose, in `assets/illustrations/<set>/`. Sided poses are drawn on the right side; the app mirrors the image for the left side.

Until real art exists, the app shows the placeholder silhouette for each pose (`<pose>.silhouette.png`, tinted to the theme). A finished image named `<pose>.webp` or `<pose>.png` in the same folder replaces it.

## Files

- `prompts/style.md`: the shared look (flat editorial illustration, black outfits, no background).
- `prompts/<set>.md`: the character (face, hair, build). Edit freely.
- Outfits: the `outfit` field of each instructor in `src/data/instructors.json`.
- `poses.json`: per pose, the viewing angle and an anatomical description for the prompt.
- `guides/<set>/<pose>.guide.png`: the pose outline sent to the image model as a pose guide.

## Commands

```
npm run illustrations:silhouettes                          # redraw placeholders and pose guides from the pose data
npm run illustrations:generate -- --instructor asha --dry-run   # print every prompt, call nothing
npm run illustrations:generate -- --instructor asha             # Google Gemini (default)
npm run illustrations:generate -- --instructor theo --provider openai
npm run illustrations:generate -- --instructor asha --pose bridge,cobra --force   # redo some poses
npm run illustrations:index                                # rebuild src/data/illustrations.ts by hand
```

The first run for an instructor makes `reference.png`, a front, side and back character sheet. Look at it before the poses: every pose copies that face, body and outfit. Run with `--reference` to make a new one. Poses that already exist are skipped unless `--force` is given.

## Keys (needed once, set up by the owner)

The script reads the key from an environment variable and never writes or prints it. Pick one provider:

- **Google** (default, recommended: in a May 2026 comparison it kept one character the most consistent across a series). Create a key in Google AI Studio (aistudio.google.com, "Get API key"), then `export GEMINI_API_KEY=...`. Image generation needs billing enabled on the key's Google Cloud project. Images come back on a flat background, which the script removes so the art suits day and night themes (`--keep-background` skips that). Optional: `GEMINI_IMAGE_MODEL` (default `gemini-2.5-flash-image`).
- **OpenAI** (secondary). Create an API key at platform.openai.com (API keys page) on an account with billing, then `export OPENAI_API_KEY=...`. Image generation may need the organization to be verified on the OpenAI platform first. Transparent backgrounds come straight from the model. Optional: `OPENAI_IMAGE_MODEL` (default `gpt-image-1`).

No model follows written pose descriptions reliably, so each pose request also carries the pose guide from `guides/`, drawn from the app's pose data. Keep the guides current with `npm run illustrations:silhouettes` after changing a pose.

Cost: 1 reference sheet plus 11 poses per instructor, 24 images for two instructors, plus redos. Check the provider's current per-image price before running.
