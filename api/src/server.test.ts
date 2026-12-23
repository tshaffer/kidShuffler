import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { shuffleSeating, type AppState, type Chart } from '@kidshuffler/shared';
import { createApp } from './server.js';
import { FileStore } from './store.js';

async function start(t: TestContext) {
  const file = join(await mkdtemp(join(tmpdir(), 'kidshuffler-')), 'data.json');
  const server = createApp(new FileStore(file)).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(base + path, {
      method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as AppState & { error?: string } };
  };
  return { file, call };
}

function draft(state: AppState, id: string): Chart {
  const schoolClass = state.classes[0]!;
  const layout = state.room.layout;
  const { seating } = shuffleSeating({ layout, schoolClass, history: [] }, {}, Math.random, 5000);
  return { id, classId: schoolClass.id, date: '2026-01-05', createdAt: '2026-01-05T00:00:00Z', status: 'draft', layout, seating, locked: [], roster: null };
}

test('a chart goes from draft to current to a frozen past record', async (t) => {
  const { file, call } = await start(t);
  const state = (await call('GET', '/state')).body;
  for (const id of ['one', 'two']) {
    assert.equal((await call('PUT', `/charts/${id}`, draft(state, id))).status, 200);
    assert.equal((await call('POST', `/charts/${id}/use`, { date: '2026-01-06' })).status, 200);
  }
  const { charts } = (await call('GET', '/state')).body;
  assert.deepEqual(charts.map((c) => c.status), ['past', 'current']);
  assert.equal(charts[0]!.roster!.length, state.classes[0]!.students.length);
  assert.equal((await call('PUT', '/charts/one', charts[0])).status, 409);
  assert.deepEqual((JSON.parse(await readFile(file, 'utf8')) as AppState).charts, charts);
});

test('removing or moving a student frees the seat, and deleting a class deletes its charts', async (t) => {
  const { call } = await start(t);
  const state = (await call('GET', '/state')).body;
  const cls = state.classes[0]!;
  await call('PUT', '/charts/one', draft(state, 'one'));
  let after = (await call('PUT', `/classes/${cls.id}`, { ...cls, students: cls.students.filter((s) => s.id !== 'c1-s2') })).body;
  assert.ok(!Object.values(after.charts[0]!.seating).includes('c1-s2'));
  assert.equal(after.classes[0]!.apart.length, 1);
  after = (await call('POST', `/classes/${cls.id}/move-student`, { studentId: 'c1-s3', toClassId: 'c3' })).body;
  assert.ok(!Object.values(after.charts[0]!.seating).includes('c1-s3'));
  assert.deepEqual(after.classes[2]!.students.map((s) => s.id), ['c1-s3']);
  after = (await call('DELETE', `/classes/${cls.id}`)).body;
  assert.equal(after.charts.length, 0);
});

test('bad input is refused', async (t) => {
  const { call } = await start(t);
  const state = (await call('GET', '/state')).body;
  const chart = draft(state, 'one');
  assert.equal((await call('PUT', '/charts/one', { ...chart, seating: { 't1:L0': 'c1-s1', 't1:L1': 'c1-s1' } })).status, 400);
  assert.equal((await call('PUT', '/classes/c1', { label: '' })).status, 400);
  assert.equal((await call('POST', '/classes/c1/move-student', { studentId: 'c1-s1', toClassId: 'nope' })).status, 404);
});

test('a damaged data file is reported, not overwritten', async (t) => {
  const { file, call } = await start(t);
  await writeFile(file, '{ broken');
  assert.equal((await call('DELETE', '/classes/c1')).status, 500);
  assert.equal(await readFile(file, 'utf8'), '{ broken');
});
