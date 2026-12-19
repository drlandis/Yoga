# Data model and the planned Supabase port

The TypeScript types in `src/data/types.ts` are the source of truth. Today they are filled from bundled JavaScript Object Notation (JSON) files plus on-device storage (AsyncStorage). Later they move to Supabase (hosted Postgres, auth and file storage) with no reshaping.

## Entities

| Entity | Now | Later (Supabase) |
| --- | --- | --- |
| Pose | `src/data/poses.json` | `poses` table, readable by everyone, written by the owner |
| Flow | `src/data/flows.json` (built-in) + AsyncStorage (user flows and edited built-ins) | `flows` table with `owner_id`, row level security (RLS) so each person sees their own plus public built-ins |
| FlowStep | Array inside each flow | `steps jsonb` column on `flows` (simple, atomic saves). A `flow_steps` child table is possible later if steps need querying |
| Instructor | `src/data/instructors.json` + bundled `.vrm` files | `instructors` table; model file in a Storage bucket, `model_key` becomes the storage path |
| Voice | `src/data/voices.json` (empty) | `voices` table for ElevenLabs voice identifiers. No keys in the app: speech is generated in an Edge Function |
| Session | AsyncStorage | `sessions` table with `user_id` |

## Planned tables (sketch)

```sql
create table poses (
  id text primary key,                 -- readable slug, e.g. 'low-lunge'
  name text not null,
  sanskrit_name text not null,
  type text not null check (type in ('asana', 'breath', 'kriya', 'meditation')),
  difficulty smallint not null check (difficulty between 1 and 3),
  body_areas text[] not null default '{}',
  cues text[] not null default '{}',
  default_hold_seconds int not null,
  sided boolean not null default false,
  camera text not null default 'threeQuarter',
  hands text,
  eyes_closed boolean not null default false,
  bones jsonb not null,                -- { "leftUpperLeg": [x, y, z], ... } Euler degrees, XYZ order
  cycle jsonb                          -- { "seconds": 8, "bones": { ... } }
);

create table flows (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users,  -- null for built-in flows
  name text not null,
  description text not null default '',
  focus_areas text[] not null default '{}',
  steps jsonb not null,                -- [{ id, poseId, holdSeconds, breathCount?, side?, cueOverride? }]
  source text not null check (source in ('builtin', 'user', 'ai')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table instructors (
  id text primary key,
  name text not null,
  gender text not null check (gender in ('female', 'male', 'neutral')),
  model_path text not null,            -- Storage path of the .vrm file
  voice_id text references voices(id),
  credit text,
  license_url text,
  hidden_meshes text[] not null default '{}'
);

create table voices (
  id text primary key,
  name text not null,
  provider text not null default 'elevenlabs',
  provider_voice_id text not null,
  instructor_id text
);

create table sessions (
  id uuid primary key,
  user_id uuid not null references auth.users,
  flow_id text not null,
  flow_name text not null,
  instructor_id text not null,
  started_at timestamptz not null,
  completed_at timestamptz,
  steps_completed int not null,
  total_steps int not null,
  active_seconds int not null
);
```

## Porting steps (when the time comes)

1. Create the Supabase project (the owner does this and shares the project URL and the public anonymous key; no secrets go in the app).
2. Seed `poses`, built-in `flows` and `instructors` from the JSON files.
3. Write `SupabaseRepository` implementing the `Repository` interface in `src/store/repository.ts`, converting camelCase to snake_case at that boundary only.
4. Swap it in through `AppStoreProvider`'s `repository` prop. Screens do not change.
5. Built-in flow edits: today an edit is stored as an override with the same id. In Supabase, an edit of a built-in becomes a copy owned by the user with `source = 'user'`.

## Identifiers

Built-in content uses readable slugs (`low-lunge`, `psoas-release`). Anything created on the device uses a version 4 universally unique identifier (UUID) from `newId()`, so it can be inserted into a `uuid` column unchanged.
