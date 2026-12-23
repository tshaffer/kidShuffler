import express, { type ErrorRequestHandler, type Express } from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { chartSchema, classSchema, roomSchema, type AppState, type Chart } from '@kidshuffler/shared';
import { z, ZodError } from 'zod';
import type { Store } from './store.js';

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

function upsert<T extends { id: string }>(items: T[], item: T): void {
  const i = items.findIndex((x) => x.id === item.id);
  if (i < 0) items.push(item);
  else items[i] = item;
}

function findClass(state: AppState, id: string) {
  const found = state.classes.find((c) => c.id === id);
  if (!found) throw new HttpError(404, 'That class no longer exists.');
  return found;
}

/** Frees a student's seat in charts still in use. Past charts keep their record. */
function unseat(charts: Chart[], classId: string, studentIds: Set<string>): void {
  for (const chart of charts) {
    if (chart.classId !== classId || chart.status === 'past') continue;
    for (const [seat, student] of Object.entries(chart.seating)) {
      if (!studentIds.has(student)) continue;
      delete chart.seating[seat];
      chart.locked = chart.locked.filter((s) => s !== seat);
    }
  }
}

export function createApp(store: Store, webDist?: string): Express {
  const app = express();
  app.disable('x-powered-by');

  // No login yet, so only answer requests addressed to this Mac.
  app.use((req, res, next) => {
    if (['localhost', '127.0.0.1'].includes(req.hostname)) next();
    else res.status(403).json({ error: 'KidShuffler only runs on this Mac for now.' });
  });
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/state', async (_req, res) => {
    res.json(await store.read());
  });

  app.put('/api/room', async (req, res) => {
    const room = roomSchema.parse(req.body);
    res.json(await store.update((s) => { s.room = room; }));
  });

  app.put('/api/classes/:id', async (req, res) => {
    const next = classSchema.parse({ ...req.body, id: req.params.id });
    res.json(await store.update((s) => {
      const before = s.classes.find((c) => c.id === next.id);
      const ids = new Set(next.students.map((x) => x.id));
      next.apart = next.apart.filter((r) => ids.has(r.a) && ids.has(r.b));
      unseat(s.charts, next.id, new Set(before?.students.filter((x) => !ids.has(x.id)).map((x) => x.id)));
      upsert(s.classes, next);
    }));
  });

  app.delete('/api/classes/:id', async (req, res) => {
    res.json(await store.update((s) => {
      s.classes = s.classes.filter((c) => c.id !== req.params.id);
      s.charts = s.charts.filter((c) => c.classId !== req.params.id);
    }));
  });

  app.post('/api/classes/:id/move-student', async (req, res) => {
    const { studentId, toClassId } = z.object({ studentId: z.string(), toClassId: z.string() }).parse(req.body);
    res.json(await store.update((s) => {
      const from = findClass(s, req.params.id);
      const to = findClass(s, toClassId);
      const student = from.students.find((x) => x.id === studentId);
      if (!student || from === to) throw new HttpError(400, 'That student can’t be moved there.');
      from.students = from.students.filter((x) => x.id !== studentId);
      from.apart = from.apart.filter((r) => r.a !== studentId && r.b !== studentId);
      unseat(s.charts, from.id, new Set([studentId]));
      to.students.push({ ...student, fixedSeat: '' });
    }));
  });

  app.put('/api/charts/:id', async (req, res) => {
    const next = chartSchema.parse({ ...req.body, id: req.params.id });
    res.json(await store.update((s) => {
      const schoolClass = findClass(s, next.classId);
      const before = s.charts.find((c) => c.id === next.id);
      if (before?.status === 'past') throw new HttpError(409, 'Past charts can’t be changed.');
      if (next.status !== (before?.status ?? 'draft')) throw new HttpError(400, 'Use “Mark in use” to change a chart’s status.');
      const placed = Object.values(next.seating);
      const roster = new Set(schoolClass.students.map((x) => x.id));
      if (new Set(placed).size !== placed.length || placed.some((x) => !roster.has(x))) {
        throw new HttpError(400, 'That chart doesn’t match the class roster.');
      }
      upsert(s.charts, next);
    }));
  });

  /** Makes a draft the class's current chart; the previous one becomes a read-only record. */
  app.post('/api/charts/:id/use', async (req, res) => {
    const { date } = z.object({ date: chartSchema.shape.date }).parse(req.body);
    res.json(await store.update((s) => {
      const chart = s.charts.find((c) => c.id === req.params.id);
      if (chart?.status !== 'draft') throw new HttpError(409, 'Only a draft can be marked in use.');
      const { students } = findClass(s, chart.classId);
      for (const c of s.charts) {
        if (c.classId !== chart.classId || c.status !== 'current') continue;
        c.status = 'past';
        c.roster = structuredClone(students);
      }
      chart.status = 'current';
      chart.date = date;
    }));
  });

  app.delete('/api/charts/:id', async (req, res) => {
    res.json(await store.update((s) => { s.charts = s.charts.filter((c) => c.id !== req.params.id); }));
  });

  app.use('/api', (_req, res) => { res.status(404).json({ error: 'Not found' }); });

  if (webDist && existsSync(webDist)) {
    app.use(express.static(webDist));
    app.use((_req, res) => { res.sendFile(join(webDist, 'index.html')); });
  }

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof HttpError) res.status(error.status).json({ error: error.message });
    else if (error instanceof ZodError) res.status(400).json({ error: 'Some of that information isn’t valid.' });
    else {
      // Message only: request bodies contain student names.
      console.error('[kidshuffler]', error instanceof SyntaxError ? 'Unreadable JSON' : (error as Error).message);
      res.status(500).json({ error: 'KidShuffler couldn’t read or save the data file.' });
    }
  };
  app.use(onError);
  return app;
}
