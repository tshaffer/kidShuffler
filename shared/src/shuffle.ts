import {
  allSeats, areElbowPartners, areFacePartners, elbowPairs, isApart, seatLabel, type Seat,
} from './layout.js';
import type { ApartRule, Chart, Layout, SchoolClass, Seating, Student } from './schema.js';

/** Earlier charts that were really used, newest first. */
export type History = Pick<Chart, 'layout' | 'seating'>[];

export interface SeatingInput {
  layout: Layout;
  schoolClass: SchoolClass;
  history: History;
}

export interface Issue {
  /** 'rule' = a firm rule is broken; 'note' = a preference that wasn't met. */
  level: 'rule' | 'note';
  text: string;
  studentIds: string[];
}

const APART_TEXT: Record<ApartRule['strength'], string> = {
  1: 'should be at different tables',
  2: 'should be out of each other’s view',
  3: 'should face opposite walls',
};

/** Everything wrong with a seating, in words. Used after a shuffle and after every manual change. */
export function checkSeating({ layout, schoolClass, history }: SeatingInput, seating: Seating): Issue[] {
  const issues: Issue[] = [];
  const rule = (text: string, ...studentIds: string[]) => issues.push({ level: 'rule', text, studentIds });
  const note = (text: string, ...studentIds: string[]) => issues.push({ level: 'note', text, studentIds });

  const seats = allSeats(layout);
  const tables = new Map(layout.tables.map((t) => [t.id, t]));
  const students = new Map(schoolClass.students.map((s) => [s.id, s]));
  const seatOf = new Map<string, Seat>();
  for (const seat of seats) {
    const sid = seating[seat.id];
    if (sid && students.has(sid)) seatOf.set(sid, seat);
  }
  const label = (seat: Seat) => seatLabel(seat, (tables.get(seat.tableId)?.seats ?? 4) / 2);

  for (const s of schoolClass.students) {
    const seat = seatOf.get(s.id);
    if (!seat) {
      if (!s.noSeat) rule(`${s.name} has no seat.`, s.id);
      continue;
    }
    if (s.noSeat) rule(`${s.name} is marked as not needing a seat but has one.`, s.id);
    if (s.needsScreen && !layout.screenSeats.includes(seat.id)) rule(`${s.name} needs a seat with a good view of a TV.`, s.id);
    if (s.needsInterpreter && !layout.interpreterSeats.includes(seat.id)) rule(`${s.name} needs a clear view of the interpreter.`, s.id);
    if (s.fixedSeat && s.fixedSeat !== seat.id) {
      const fixed = seats.find((x) => x.id === s.fixedSeat);
      rule(fixed ? `${s.name} should always be at ${label(fixed)}.` : `${s.name}’s fixed seat is no longer in the room layout.`, s.id);
    }
    if (schoolClass.emptySeats.includes(seat.id)) rule(`${label(seat)} should stay empty, but ${s.name} is there.`, s.id);
  }

  for (const r of schoolClass.apart) {
    const a = seatOf.get(r.a);
    const b = seatOf.get(r.b);
    if (a && b && !isApart(a, b, r.strength, tables)) {
      rule(`${students.get(r.a)!.name} and ${students.get(r.b)!.name} ${APART_TEXT[r.strength]}.`, r.a, r.b);
    }
  }

  const used = history.map((h) => elbowPairs(h.layout, h.seating));
  for (const pair of elbowPairs(layout, seating)) {
    const [a, b] = pair.split('|') as [string, string];
    const ago = used.findIndex((set) => set.has(pair));
    if (ago < 0 || !students.has(a) || !students.has(b)) continue;
    note(`${students.get(a)!.name} and ${students.get(b)!.name} were elbow partners ${ago === 0 ? 'in the last chart' : `${ago + 1} charts ago`}.`, a, b);
  }

  for (const s of schoolClass.students) {
    const seat = seatOf.get(s.id);
    if (s.academic !== 'support' || !seat) continue;
    const steadyBeside = [...seatOf].some(([id, x]) => areElbowPartners(seat, x) && students.get(id)!.academic === 'steady');
    if (!steadyBeside) note(`${s.name} isn’t beside a student marked as passing.`, s.id);
  }

  for (const t of layout.tables) {
    const here = [...seatOf].filter(([, x]) => x.tableId === t.id);
    if (here.length === 1) note(`${students.get(here[0]![0])!.name} is alone at table ${t.number}.`, here[0]![0]);
  }
  return issues;
}

const W = {
  firm: 5000,
  alone: 1500,
  elbowRepeat: 300,
  noSteadyAtTable: 90,
  steadyNotBeside: 50,
  emptySpread: 30,
  sameSeat: 10,
  sameTable: 6,
  gender: 8,
};

export interface ShuffleResult {
  seating: Seating;
  issues: Issue[];
}

/**
 * Makes a new random seating. Locked and fixed students stay put; everyone else starts in a random
 * seat, then seats are swapped many times, keeping swaps that better satisfy the rules
 * (simulated annealing). Firm rules outweigh every preference. If rules are still broken at the
 * end, `issues` names them: that means no chart was found, not proof that none exists.
 */
export function shuffleSeating(
  input: SeatingInput,
  locked: Seating = {},
  random: () => number = Math.random,
  iterations = 60_000,
): ShuffleResult {
  let best: ShuffleResult | undefined;
  let bestCost = Infinity;
  for (let attempt = 0; attempt < 5; attempt++) {
    const { seating, cost } = anneal(input, locked, random, iterations);
    if (cost < bestCost) {
      bestCost = cost;
      best = { seating, issues: checkSeating(input, seating) };
    }
    if (!best!.issues.some((i) => i.level === 'rule')) break;
  }
  return best!;
}

function anneal(
  { layout, schoolClass, history }: SeatingInput,
  locked: Seating,
  random: () => number,
  iterations: number,
): { seating: Seating; cost: number } {
  const seats = allSeats(layout);
  const n = seats.length;
  const seatIndex = new Map(seats.map((s, i) => [s.id, i]));
  const tableMap = new Map(layout.tables.map((t) => [t.id, t]));
  const tableIndex = new Map(layout.tables.map((t, i) => [t.id, i]));
  const tableOf = seats.map((s) => tableIndex.get(s.tableId)!);
  const nTables = layout.tables.length;

  const roster = schoolClass.students.filter((s) => !s.noSeat);
  const byId = new Map(roster.map((s, i) => [s.id, i]));
  const m = roster.length;

  const kept = new Set(schoolClass.emptySeats);
  const at = new Int16Array(n).fill(-1); // seat -> student
  const pos = new Int16Array(m).fill(-1); // student -> seat
  const pinned = new Uint8Array(n);
  const pin = (student: number, seat: number) => {
    if (pos[student] !== -1 || at[seat] !== -1) return;
    at[seat] = student;
    pos[student] = seat;
    pinned[seat] = 1;
  };
  for (const [seatId, studentId] of Object.entries(locked)) {
    const seat = seatIndex.get(seatId);
    const student = byId.get(studentId);
    if (seat !== undefined && student !== undefined) pin(student, seat);
  }
  roster.forEach((s, i) => {
    const seat = seatIndex.get(s.fixedSeat);
    if (seat !== undefined && !kept.has(s.fixedSeat)) pin(i, seat);
  });

  const free = shuffled(seats.flatMap((s, i) => (at[i] === -1 && !kept.has(s.id) ? [i] : [])), random);
  let next = 0;
  for (const student of shuffled(roster.map((_, i) => i), random)) {
    if (pos[student] !== -1 || next >= free.length) continue;
    const seat = free[next++]!;
    at[seat] = student;
    pos[student] = seat;
  }

  // Per student and seat: firm needs, plus a mild push away from where they last sat.
  const seatCost = new Float64Array(m * n);
  const last = history[0];
  const lastSeat = new Map(last ? Object.entries(last.seating).map(([seat, student]) => [student, seat]) : []);
  roster.forEach((s: Student, i) => {
    const was = lastSeat.get(s.id);
    seats.forEach((seat, j) => {
      let c = 0;
      if (s.needsScreen && !layout.screenSeats.includes(seat.id)) c += W.firm;
      if (s.needsInterpreter && !layout.interpreterSeats.includes(seat.id)) c += W.firm;
      if (was === seat.id) c += W.sameSeat;
      if (was?.split(':')[0] === seat.tableId) c += W.sameTable;
      seatCost[i * n + j] = c;
    });
  });

  const apart = schoolClass.apart.flatMap((r) => {
    const a = byId.get(r.a);
    const b = byId.get(r.b);
    if (a === undefined || b === undefined) return [];
    const bad = new Uint8Array(n * n);
    seats.forEach((sa, i) => seats.forEach((sb, j) => {
      bad[i * n + j] = isApart(sa, sb, r.strength, tableMap) ? 0 : 1;
    }));
    return [{ a, b, bad }];
  });

  // Recent elbow partners cost most; older ones fade but never become free.
  const repeat = new Float64Array(m * m);
  history.forEach((h, ago) => {
    for (const pair of elbowPairs(h.layout, h.seating)) {
      const [x, y] = pair.split('|') as [string, string];
      const a = byId.get(x);
      const b = byId.get(y);
      if (a === undefined || b === undefined) continue;
      const c = W.elbowRepeat * (0.4 + 0.6 * 0.8 ** ago);
      repeat[a * m + b]! += c;
      repeat[b * m + a]! += c;
    }
  });

  const elbows: [number, number][] = [];
  const elbowsOf: number[][] = seats.map(() => []);
  const facesOf: number[][] = seats.map(() => []);
  seats.forEach((a, i) => seats.forEach((b, j) => {
    if (areElbowPartners(a, b)) {
      elbowsOf[i]!.push(j);
      if (i < j) elbows.push([i, j]);
    }
    if (areFacePartners(a, b)) facesOf[i]!.push(j);
  }));

  const support = roster.flatMap((s, i) => (s.academic === 'support' ? [i] : []));
  const steady = roster.map((s) => s.academic === 'steady');
  const sex = roster.map((s) => (s.gender === 'F' ? 1 : s.gender === 'M' ? -1 : 0));
  const usable = new Int16Array(nTables);
  seats.forEach((s, i) => { if (!kept.has(s.id) || at[i] !== -1) usable[tableOf[i]!]!++; });
  const count = new Int16Array(nTables);
  const diff = new Int16Array(nTables);
  const sexed = new Int16Array(nTables);
  const isSteady = (seat: number) => at[seat]! >= 0 && steady[at[seat]!]!;

  const cost = (): number => {
    let c = 0;
    count.fill(0); diff.fill(0); sexed.fill(0);
    for (let i = 0; i < m; i++) {
      const p = pos[i]!;
      if (p < 0) continue;
      c += seatCost[i * n + p]!;
      const t = tableOf[p]!;
      count[t]!++;
      diff[t]! += sex[i]!;
      if (sex[i]) sexed[t]!++;
    }
    for (const r of apart) {
      const a = pos[r.a]!;
      const b = pos[r.b]!;
      if (a >= 0 && b >= 0 && r.bad[a * n + b]) c += W.firm;
    }
    for (const [i, j] of elbows) {
      const a = at[i]!;
      const b = at[j]!;
      if (a >= 0 && b >= 0) c += repeat[a * m + b]!;
    }
    for (const s of support) {
      const p = pos[s]!;
      if (p < 0 || elbowsOf[p]!.some(isSteady)) continue;
      c += W.steadyNotBeside;
      if (!facesOf[p]!.some(isSteady)) c += W.noSteadyAtTable;
    }
    for (let t = 0; t < nTables; t++) {
      const empty = usable[t]! - count[t]!;
      c += W.emptySpread * empty * empty;
      if (count[t] === 1) c += W.alone;
      if (schoolClass.balanceGender) c += W.gender * Math.max(0, Math.abs(diff[t]!) - (sexed[t]! % 2));
    }
    return c;
  };

  const movable = seats.flatMap((s, i) => (!pinned[i] && !kept.has(s.id) ? [i] : []));
  let current = cost();
  let bestCost = current;
  let bestAt = at.slice();
  const swap = (i: number, j: number) => {
    const a = at[i]!;
    const b = at[j]!;
    at[i] = b;
    at[j] = a;
    if (a >= 0) pos[a] = j;
    if (b >= 0) pos[b] = i;
  };
  if (movable.length > 1) {
    const hot = 1500;
    const cold = 1;
    for (let k = 0; k < iterations; k++) {
      const i = movable[Math.floor(random() * movable.length)]!;
      const j = movable[Math.floor(random() * movable.length)]!;
      if (i === j || (at[i] === -1 && at[j] === -1)) continue;
      swap(i, j);
      const c = cost();
      const temperature = hot * (cold / hot) ** (k / iterations);
      if (c <= current || random() < Math.exp((current - c) / temperature)) {
        current = c;
        if (c < bestCost) {
          bestCost = c;
          bestAt = at.slice();
        }
      } else {
        swap(i, j);
      }
    }
  }

  const seating: Seating = {};
  bestAt.forEach((student, seat) => {
    if (student >= 0) seating[seats[seat]!.id] = roster[student]!.id;
  });
  return { seating, cost: bestCost };
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

