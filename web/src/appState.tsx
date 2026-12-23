import type { AppState, Chart, Room, SchoolClass } from '@kidshuffler/shared';
import { Alert, Box, Button, CircularProgress, Snackbar } from '@mui/material';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

async function request(method: string, path: string, body?: unknown): Promise<AppState> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('Can’t reach the KidShuffler server. Is it still running?');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Can’t reach the KidShuffler server. Is it still running?');
  return data as AppState;
}

export interface AppActions {
  state: AppState;
  /** Each returns true once saved. Changes run in order, each starting from the latest saved data. */
  editRoom(change: (room: Room) => Room): Promise<boolean>;
  editClass(id: string, change: (c: SchoolClass) => SchoolClass): Promise<boolean>;
  addClass(c: SchoolClass): Promise<boolean>;
  deleteClass(id: string): Promise<boolean>;
  moveStudent(classId: string, studentId: string, toClassId: string): Promise<boolean>;
  saveChart(chart: Chart): Promise<boolean>;
  markInUse(id: string, date: string): Promise<boolean>;
  deleteChart(id: string): Promise<boolean>;
}

const Context = createContext<AppActions | null>(null);

export function useApp(): AppActions {
  return useContext(Context)!;
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>();
  const [error, setError] = useState('');
  const latest = useRef<AppState>(undefined);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const run = useCallback((send: (s: AppState) => Promise<AppState> | undefined): Promise<boolean> => {
    const result = queue.current.then(async () => {
      try {
        const next = await send(latest.current!);
        if (next) {
          latest.current = next;
          setState(next);
        }
        setError('');
        return true;
      } catch (e) {
        setError((e as Error).message);
        return false;
      }
    });
    queue.current = result;
    return result;
  }, []);

  const load = useCallback(() => {
    void run(async () => {
      // The web page can be ready a few seconds before the server is.
      for (let tries = 0; ; tries++) {
        try {
          return await request('GET', '/state');
        } catch (e) {
          if (tries >= 8) throw e;
          await new Promise((r) => setTimeout(r, 500));
        }
      }
    });
  }, [run]);
  useEffect(load, [load]);

  const actions = useMemo<Omit<AppActions, 'state'>>(() => ({
    editRoom: (change) => run((s) => request('PUT', '/room', change(s.room))),
    editClass: (id, change) => run((s) => {
      const c = s.classes.find((x) => x.id === id);
      return c && request('PUT', `/classes/${id}`, change(c));
    }),
    addClass: (c) => run(() => request('PUT', `/classes/${c.id}`, c)),
    deleteClass: (id) => run(() => request('DELETE', `/classes/${id}`)),
    moveStudent: (classId, studentId, toClassId) =>
      run(() => request('POST', `/classes/${classId}/move-student`, { studentId, toClassId })),
    saveChart: (chart) => run(() => request('PUT', `/charts/${chart.id}`, chart)),
    markInUse: (id, date) => run(() => request('POST', `/charts/${id}/use`, { date })),
    deleteChart: (id) => run(() => request('DELETE', `/charts/${id}`)),
  }), [run]);

  if (!state) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', height: '60vh' }}>
        {error ? <Alert severity="error" action={<Button onClick={load}>Try again</Button>}>{error}</Alert> : <CircularProgress />}
      </Box>
    );
  }
  return (
    <Context.Provider value={{ state, ...actions }}>
      {children}
      <Snackbar open={!!error} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
        <Alert severity="error" onClose={() => setError('')}>Not saved. {error}</Alert>
      </Snackbar>
    </Context.Provider>
  );
}

export const newId = (): string => crypto.randomUUID();

/** Today in the teacher's own time zone. */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function shortDate(date: string): string {
  const [, m, d] = date.split('-');
  return `${Number(m)}/${Number(d)}`;
}
