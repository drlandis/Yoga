# Yoga App (working title)

A personal yoga app for Android. An illustrated instructor shows each pose, with gentle motion, a big hold timer and on-screen cues. Built with Expo (a React Native framework) in TypeScript.

Read `AGENTS.md` too: it holds Expo's own guidance for this Expo Software Development Kit (SDK) version.

## House rules

- No em dashes anywhere: code, comments, data, User Interface (UI) text, docs, commit messages. Use commas, colons, periods or parentheses.
- Spell out an abbreviation the first time it appears in a document or screen, for example "Expo Application Services (EAS)".
- Commit as you go, in small steps with clear messages.
- Never create accounts or enter keys or secrets for the owner. Say when one is needed and what for.
- UI follows the owner's Grove & Tide design system (see "Design" below). Reference app for feel: Bend (simple, calm, big readable timer, one obvious action per screen).

## Plan

### Phase 1 (now): local app, runs in Expo Go
- Expo + React Native + TypeScript, Android first. Test on the phone with Expo Go; build an Android Package Kit (APK) with Expo Application Services (EAS) later.
- Illustrated instructors (Bend-style): one image per pose per instructor, a slow breathing swell, crossfades between poses. Left-side poses mirror the right-side image.
- Instructors: Asha (female: black yoga pants, black sports bra) and Theo (male: black shorts only), each a consistent character across every pose. Final art comes from the image pipeline in `tools/illustrations/` (Google Gemini by default, OpenAI as an option; owner's key). Until then the app shows clean placeholder silhouettes drawn from the pose data.
- Poses are data: per-bone rotations in JavaScript Object Notation (JSON). They now drive the placeholder silhouettes and the pose guides sent to the image model. The earlier live 3D stage (three.js, three-vrm, react-three-fiber) stays in `src/three/` and `src/engine/`, unused by the app.
- 11 poses aimed at the lower back, psoas and hips: mountain (neutral start), child's pose, cat-cow, low lunge, pigeon, supine twist, bridge, downward dog, cobra, seated forward fold, savasana.
- Flow player: the illustrated instructor for each pose, big hold timer, cue text, previous, pause and next.
- Flow editor: add, remove and reorder poses, change hold times and breath counts in any flow, including built-ins (with reset to default).
- Data is local JSON plus on-device storage (AsyncStorage). The model is shaped to port to Supabase.

### Phase 2 (later, do not build yet)
- Supabase (hosted Postgres database, auth, file storage): accounts, synced flows and sessions, instructor models in storage. See `docs/data-model.md`.
- ElevenLabs text-to-speech voice cues with several voices.
- Artificial Intelligence (AI) custom flows from the Claude Application Programming Interface (API), called from a Supabase Edge Function so no key ships in the app.
- Guided tantric meditations and kundalini kriyas with a breath pacer (the `Pose.type` values `breath`, `kriya`, `meditation` and `Pose.cycle` are already in the model for this).

## Architecture

```
src/
  app/            Expo Router screens (every file is a route)
  components/     Grove & Tide UI components (Plate, Button, Badge, Divider, Stepper...)
  theme/          Design tokens and theme provider
  data/           types.ts (the data model), poses.json, flows.json, instructors.json, model asset map
  engine/         Pure animation logic shared by the app and the pose preview tool
    boneMath.ts     Euler to quaternion, left/right mirroring, easing
    PoseAnimator.ts Drives a VRM: blends poses, in-pose cycles (cat-cow), breathing, blinking, auto-grounding
    camera.ts       Camera presets per pose (front, threeQuarter, side, high)
  components/PoseIllustration.tsx  The player's stage: illustration, breathing, crossfade, mirroring
  data/illustrations.ts            Generated index of pose images (tools/illustrations/write-index.mjs)
  three/          Legacy live 3D stage (React Three Fiber, VRM), kept but not used
  store/          Repository layer (local now, Supabase later) and React hooks
  player/         Flow player state machine (pure reducer)
tools/
  pose-preview/   Renders poses in a desktop browser with the same PoseAnimator (npm run pose-preview)
  pose-solver/    Authoring aid: describe limb directions, get bone rotations (node tools/pose-solver/solve.mjs)
  illustrations/  Silhouettes, prompts and the image generation script (see its README.md)
  web-artifact/   Builds the web version as a private claude.ai page for the phone
docs/             Data model and Supabase mapping
```

### Pose data conventions
- Rotations are Euler angles in degrees, order XYZ, relative to the VRM 1.0 normalized T-pose. The character faces +Z, +X is the character's left, +Y is up.
- Bones not listed stay at rest. Sided poses describe the right side; the left side is mirrored automatically (x kept, y and z negated, left and right swapped).
- No root positions are stored. `PoseAnimator` grounds the body every frame: the lowest contact point sits on the floor and the body is centered over the mat. This keeps pose data model-independent.
- VRM 0.x models (older VRoid exports) face -Z internally; `PoseAnimator` converts automatically.
- To author or tune a pose: run the pose preview, adjust `src/data/poses.json` or a spec in the pose solver, rebuild, check from several angles.

## Commands

```
npm install
npx expo start            # then scan the QR code with Expo Go on the phone
npm run typecheck
npm run pose-preview      # browser pose preview at http://localhost:8123/tools/pose-preview/
node tools/pose-solver/solve.mjs --write
npm run illustrations:silhouettes   # placeholder art and pose guides from the pose data
npm run illustrations:generate -- --instructor asha   # needs GEMINI_API_KEY (or OPENAI_API_KEY with --provider openai)
```

## Design (Grove & Tide)

- The app uses the Grove family: `grove` by day, `grove-night` by night (follows the phone setting). Do not mix in Tide tokens.
- Build UI only from semantic tokens in `src/theme/tokens.ts` (surface, surface-raised, surface-sunken, ink, ink-muted, primary, secondary, metal, spark, border-strong, hairline, focus, danger and their on-* partners).
- One `spark` (copper) element per screen: the main call to action.
- Fonts: Cinzel for titles only, EB Garamond for reading, Josefin Sans uppercase for eyebrows, labels and buttons.
- Square plates, 2px radius on buttons and inputs, arch tops for the instructor stage. No emoji.
- Illustrations: flat editorial style, solid black outfits, transparent background so the stage color shows through in day and night.

## Decisions

- 2026-12-19: Expo SDK 58 (latest at the time) with Expo Router, TypeScript, React Native 0.88. Expo Go on the phone must match SDK 58.
- 2026-12-19: three.js 0.187, @react-three/fiber 9.8 (native entry), @pixiv/three-vrm 3.6. Only Expo Go bundled native modules are used, so no development build is needed yet.
- 2026-12-19: The VRM file is read as bytes with expo-file-system and parsed with GLTFLoader.parse; react-three-fiber's native polyfills handle embedded textures.
- 2026-12-19: Placeholder instructors are VRM Consortium samples under the VRM Public License 1.0: "VRM1_Constraint_Twist_Sample" by pixiv Inc. (credit not required) and "Seed-san" by VirtualCast, Inc. (credit required, shown in the app and in CREDITS.md). Both allow redistribution and modification.
- 2026-12-19: Pose rotations are stored as Euler degrees (readable, hand-editable, JSON friendly) and converted to quaternions for smooth spherical interpolation.
- 2026-12-19: Root position is computed (auto-grounding) instead of stored, so the same pose data fits any instructor's proportions.
- 2026-12-19: Added Mountain pose as a neutral start, making 11 poses.
- 2026-12-19: Cat-cow uses an in-pose `cycle` (8 second breath) instead of two separate poses; the same mechanism will drive breath pacers and kriyas later.
- 2026-12-19: Built-in flows are editable. Edits are saved on device as overrides keyed by flow id, with "reset to default".
- 2026-12-19: Grove (green and gilt) chosen over Tide for the yoga app; day and night follow the system setting.
- 2026-12-19: Built in the cloud workspace (no laptop connection was available) inside the `Yoga` repository, folder `yoga-app/`. The owner pulls it on the laptop to run Expo.
- 2026-12-19: Web version for the phone while away from the laptop: a private claude.ai artifact built by `tools/web-artifact/build.mjs`. The host does not serve .vrm page files, so the two models are uploaded as artifact assets (glTF binary) and the bundle points at their asset URLs (`--model name=url`). Not a replacement for the Android app; the web build skips nothing in the app code.
- 2026-12-19: Pose changes that turn the whole body more than 115 degrees at the hips (face down to face up, upright to lying) fade the stage out and back in instead of blending every bone, which passed through contorted shapes. Hair and clothing physics reset when a pose is placed at once.
- 2026-12-19: The pose solver accounts for the VRM rest foot pointing about 25 degrees down; it had tipped every solved foot up. Child's pose and cat-cow (both phases) are now solved too, with shins and the tops of the feet flat on the mat. Tabletop tips the torso up 8 degrees because these models' arms are longer than their thighs.
- 2026-12-19: Pivot from live 3D to illustrated instructors. The owner found the 3D rendering ugly and the motion unconvincing; hand-authored joint angles on free sample models will not reach a polished look. Chosen: one illustration per pose per instructor (Bend-style) with breathing motion and crossfades. Pre-rendered motion-capture video stays an option for later. The 3D code is kept in the tree, unused.
- 2026-12-19: Instructors are Asha (female) and Theo (male). Outfits per the owner: all black; Asha in yoga pants and a sports bra, Theo in shorts only. Character looks live in `tools/illustrations/prompts/` and can be changed before generating.
- 2026-12-19: Image pipeline supports Google Gemini (default; best character consistency across a series in a May 2026 comparison, background removed by the script) and OpenAI image models, keys from environment variables only. Each pose prompt sends the character reference sheet plus a pose guide silhouette drawn from the existing pose data.
