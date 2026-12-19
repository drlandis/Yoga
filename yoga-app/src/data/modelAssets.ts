/**
 * Bundled instructor models, keyed by Instructor.modelKey.
 * When instructors move to Supabase Storage this map becomes a download-and-cache step.
 * To add your own VRoid Studio instructor: export a .vrm, put it in assets/models/,
 * add a line here and an entry in instructors.json.
 */
export const MODEL_ASSETS: Record<string, number> = {
  'placeholder-sample-a': require('../../assets/models/placeholder-sample-a.vrm'),
  'placeholder-seed-san': require('../../assets/models/placeholder-seed-san.vrm'),
};
