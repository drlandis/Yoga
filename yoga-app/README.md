# Yoga App

Personal animated yoga app for Android: a three-dimensional (3D) instructor demonstrates each pose with a hold timer and cues. Plan, architecture and decisions live in `CLAUDE.md`.

## Run it on your phone with Expo Go

You need Node.js (version 20 or newer) on the laptop and the Expo Go app on the Android phone, both on the same Wi-Fi network.

```bash
cd yoga-app
npm install
npx expo start
```

Scan the QR code with Expo Go. The first load of an instructor takes a few seconds while the 10 megabyte (MB) model is read.

If the phone cannot reach the laptop (for example on a guest network), use `npx expo start --tunnel`.

Expo Go must support Expo Software Development Kit (SDK) 58. If it asks to update, update it from the Play Store.

## Useful commands

```bash
npm run typecheck                         # TypeScript check
npm run pose-preview                      # pose authoring preview in a desktop browser
node tools/pose-solver/solve.mjs --write  # recompute solver-authored poses
npx expo start --web                      # the whole app in a desktop browser
```

## Adding your own VRoid Studio instructors

1. Export from VRoid Studio as `.vrm` (VRM 1.0 or 0.0 both work).
2. Copy it to `assets/models/`, for example `assets/models/instructor-maya.vrm`.
3. Add it to `src/data/modelAssets.ts` and add an entry to `src/data/instructors.json`.
4. Restart `npx expo start`. The new instructor appears on the home screen.
