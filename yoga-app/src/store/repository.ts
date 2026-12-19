import AsyncStorage from '@react-native-async-storage/async-storage';
import { BUILTIN_FLOWS } from '../data/catalog';
import type { Flow, Session } from '../data/types';

/**
 * Storage boundary. Screens only talk to this interface, so a Supabase-backed
 * implementation can replace LocalRepository later without touching the UI.
 */
export interface Settings {
  instructorId: string;
}

export interface Repository {
  listFlows(): Promise<Flow[]>;
  saveFlow(flow: Flow): Promise<void>;
  /** Built-in flows: drops local edits. User flows: deletes them. */
  removeFlow(flowId: string): Promise<void>;
  listSessions(): Promise<Session[]>;
  saveSession(session: Session): Promise<void>;
  getSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<void>;
}

const KEYS = {
  flows: 'yoga.flows.v1',
  sessions: 'yoga.sessions.v1',
  settings: 'yoga.settings.v1',
};

/** Copy in memory, used when device storage is unavailable (for example a sandboxed web page). */
const memory = new Map<string, string>();

async function readJson<T>(key: string, fallback: T): Promise<T> {
  let raw: string | null | undefined = memory.get(key);
  try {
    raw = (await AsyncStorage.getItem(key)) ?? raw;
  } catch {
    // Storage blocked: keep the in-memory copy.
  }
  try {
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  const raw = JSON.stringify(value);
  memory.set(key, raw);
  try {
    await AsyncStorage.setItem(key, raw);
  } catch {
    // Storage blocked: the change lasts until the page is closed.
  }
}

/** On-device storage. Saved flows are user flows plus edited copies of built-ins (same id). */
export class LocalRepository implements Repository {
  async listFlows(): Promise<Flow[]> {
    const saved = await readJson<Record<string, Flow>>(KEYS.flows, {});
    const builtins = BUILTIN_FLOWS.map((f) => saved[f.id] ?? f);
    const builtinIds = new Set(BUILTIN_FLOWS.map((f) => f.id));
    const userFlows = Object.values(saved)
      .filter((f) => !builtinIds.has(f.id))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return [...builtins, ...userFlows];
  }

  async saveFlow(flow: Flow): Promise<void> {
    const saved = await readJson<Record<string, Flow>>(KEYS.flows, {});
    saved[flow.id] = { ...flow, updatedAt: new Date().toISOString() };
    await writeJson(KEYS.flows, saved);
  }

  async removeFlow(flowId: string): Promise<void> {
    const saved = await readJson<Record<string, Flow>>(KEYS.flows, {});
    delete saved[flowId];
    await writeJson(KEYS.flows, saved);
  }

  async listSessions(): Promise<Session[]> {
    return readJson<Session[]>(KEYS.sessions, []);
  }

  async saveSession(session: Session): Promise<void> {
    const sessions = await this.listSessions();
    const others = sessions.filter((s) => s.id !== session.id);
    await writeJson(KEYS.sessions, [session, ...others].slice(0, 500));
  }

  async getSettings(): Promise<Settings> {
    return readJson<Settings>(KEYS.settings, { instructorId: 'sample-a' });
  }

  async saveSettings(settings: Settings): Promise<void> {
    await writeJson(KEYS.settings, settings);
  }
}

/** Random version 4 style identifier, good enough for local records and a Postgres uuid column. */
export function newId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
