// Retakes the Help page screenshots and makes the PDF guide from that page.
// Uses a throwaway data file with the made-up sample classes, never the real one.
import { execFile, spawn } from 'node:child_process';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { checkSeating, shuffleSeating } from '../shared/dist/index.js';

const run = promisify(execFile);
const root = fileURLToPath(new URL('..', import.meta.url));
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = '4310';
const base = `http://127.0.0.1:${PORT}`;
const temp = await mkdtemp(join(tmpdir(), 'kidshuffler-guide-'));

const server = spawn('node', [join(root, 'api/dist/index.js')], {
  env: { ...process.env, PORT, KIDSHUFFLER_DATA: join(temp, 'data.json') }, stdio: 'inherit',
});
const chrome = (...args) => run(CHROME, [
  '--headless', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(temp, 'chrome')}`, '--virtual-time-budget=6000', ...args,
], { timeout: 60_000 });

try {
  let state;
  for (let i = 0; !state; i++) {
    if (server.exitCode !== null) throw new Error('The guide server did not start.');
    state = await fetch(`${base}/api/state`).then((r) => r.json()).catch((e) => { if (i > 40) throw e; });
    if (!state) await new Promise((r) => setTimeout(r, 250));
  }

  // A shuffled chart with one swap that breaks a rule, so the warning shows.
  const schoolClass = state.classes[0];
  const input = { layout: state.room.layout, schoolClass, history: [] };
  const { seating } = shuffleSeating(input);
  const seatOf = (id) => Object.keys(seating).find((k) => seating[k] === id);
  const { a, b } = schoolClass.apart[0];
  const table = seatOf(b).split(':')[0];
  const swap = Object.keys(seating).filter((k) => k.startsWith(`${table}:`) && seating[k] !== b).map((seat) => {
    const next = { ...seating, [seatOf(a)]: seating[seat], [seat]: a };
    return { next, issues: checkSeating(input, next).length };
  }).sort((x, y) => x.issues - y.issues)[0];
  const now = new Date().toISOString();
  const res = await fetch(`${base}/api/charts/guide`, {
    method: 'PUT', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      id: 'guide', classId: schoolClass.id, date: now.slice(0, 10), createdAt: now, status: 'draft',
      layout: input.layout, seating: swap.next, locked: [], roster: null,
    }),
  });
  if (!res.ok) throw new Error(await res.text());

  const shots = [['layout', '/layout', 1050], ['students', '/class/c1/students', 720], ['rules', '/class/c1/rules', 900], ['chart', '/class/c1/chart', 1025]];
  for (const [name, path, height] of shots) {
    const file = join(root, `web/public/help/${name}.png`);
    // Chrome doesn't fully draw the bottom of the window, so take a taller picture and trim it.
    // (sips centers the crop if the offset is 0 0, hence 1.)
    await chrome(`--window-size=1360,${height + 150}`, '--force-device-scale-factor=1.5', `--screenshot=${file}`, base + path);
    await run('sips', ['-c', String(height * 1.5), '2040', '--cropOffset', '1', '0', file]);
  }
  // The server sends files from web/dist, so put the new pictures there before printing.
  await cp(join(root, 'web/public/help'), join(root, 'web/dist/help'), { recursive: true });
  const pdf = 'KidShuffler-Guide.pdf';
  await chrome('--no-pdf-header-footer', `--print-to-pdf=${join(root, 'web/public', pdf)}`, `${base}/help`);
  await cp(join(root, 'web/public', pdf), join(root, 'web/dist', pdf));
  console.log(`Made web/public/${pdf}`);
} finally {
  server.kill();
  await rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
