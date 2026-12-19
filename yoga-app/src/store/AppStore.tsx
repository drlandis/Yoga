import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BUILTIN_FLOWS } from '../data/catalog';
import type { Flow, Session } from '../data/types';
import { LocalRepository, type Repository, type Settings } from './repository';

interface AppStore {
  ready: boolean;
  flows: Flow[];
  sessions: Session[];
  settings: Settings;
  getFlow(id: string): Flow | undefined;
  isBuiltin(id: string): boolean;
  isEdited(id: string): boolean;
  saveFlow(flow: Flow): Promise<void>;
  removeFlow(id: string): Promise<void>;
  saveSession(session: Session): Promise<void>;
  setInstructor(id: string): Promise<void>;
}

const Ctx = createContext<AppStore | null>(null);
const builtinById = new Map(BUILTIN_FLOWS.map((f) => [f.id, f]));

export function AppStoreProvider({ children, repository }: { children: ReactNode; repository?: Repository }) {
  const repo = useMemo(() => repository ?? new LocalRepository(), [repository]);
  const [ready, setReady] = useState(false);
  const [flows, setFlows] = useState<Flow[]>(BUILTIN_FLOWS);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [settings, setSettings] = useState<Settings>({ instructorId: 'sample-a' });

  const refresh = useCallback(async () => {
    const [f, s, st] = await Promise.all([repo.listFlows(), repo.listSessions(), repo.getSettings()]);
    setFlows(f);
    setSessions(s);
    setSettings(st);
  }, [repo]);

  useEffect(() => {
    refresh().finally(() => setReady(true));
  }, [refresh]);

  const value = useMemo<AppStore>(
    () => ({
      ready,
      flows,
      sessions,
      settings,
      getFlow: (id) => flows.find((f) => f.id === id),
      isBuiltin: (id) => builtinById.has(id),
      isEdited: (id) => {
        const builtin = builtinById.get(id);
        const current = flows.find((f) => f.id === id);
        // A saved override is a different object from the shipped one.
        return !!builtin && !!current && current !== builtin;
      },
      saveFlow: async (flow) => {
        await repo.saveFlow(flow);
        await refresh();
      },
      removeFlow: async (id) => {
        await repo.removeFlow(id);
        await refresh();
      },
      saveSession: async (session) => {
        await repo.saveSession(session);
        await refresh();
      },
      setInstructor: async (instructorId) => {
        const next = { ...settings, instructorId };
        setSettings(next);
        await repo.saveSettings(next);
      },
    }),
    [ready, flows, sessions, settings, repo, refresh],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppStore(): AppStore {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppStore must be used inside AppStoreProvider');
  return v;
}
