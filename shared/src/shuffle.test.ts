import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  allSeats, areBackToBack, areElbowPartners, areFacePartners, areNeighborTables, canMakeEyeContact, checkSeating,
  defaultLayout, elbowPairs, newClass, newStudent, parseRoster, sampleState, shuffleSeating, type History, type SeatingInput,
} from './index.js';

function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const layout = defaultLayout();
const seat = (id: string) => allSeats(layout).find((s) => s.id === id)!;
const table = (n: number) => layout.tables.find((t) => t.number === n)!;
const classOf = (count: number) => ({
  ...newClass('c', '1'), students: Array.from({ length: count }, (_, i) => newStudent(`s${i}`, `Kid${i}`)),
});
const firm = (input: SeatingInput, seating: Record<string, string>) =>
  checkSeating(input, seating).filter((i) => i.level === 'rule').map((i) => i.text);

test('elbow partners share a side; face partners share a row; diagonals are neither', () => {
  assert.ok(areElbowPartners(seat('t1:L0'), seat('t1:L1')));
  assert.ok(areFacePartners(seat('t1:L0'), seat('t1:R0')));
  assert.ok(!areElbowPartners(seat('t1:L0'), seat('t1:R1')) && !areFacePartners(seat('t1:L0'), seat('t1:R1')));
});

test('table neighbors, eye contact and backs turned match the room', () => {
  for (const [a, b] of [[1, 2], [1, 4], [4, 7], [5, 7], [7, 8]]) assert.ok(areNeighborTables(table(a!), table(b!)), `${a}-${b}`);
  for (const [a, b] of [[1, 3], [1, 5], [1, 7], [4, 6]]) assert.ok(!areNeighborTables(table(a!), table(b!)), `${a}-${b}`);
  assert.ok(canMakeEyeContact(seat('t1:L0'), seat('t3:R0')));
  assert.ok(!canMakeEyeContact(seat('t1:R0'), seat('t3:L0')));
  assert.ok(areBackToBack(seat('t1:R0'), seat('t3:L0')));
  assert.ok(!areBackToBack(seat('t1:L0'), seat('t3:R0')));
});

test('six-seat middle seats have two elbow partners', () => {
  const big = { ...layout, tables: [{ ...table(1), seats: 6 as const }] };
  const seats = allSeats(big);
  assert.equal(seats.length, 6);
  assert.equal(seats.filter((s) => areElbowPartners(s, seats.find((x) => x.id === 't1:L1')!)).length, 2);
});

test('sample classes meet every firm rule and seat everyone once', () => {
  for (const schoolClass of sampleState().classes.slice(0, 2)) {
    for (let seed = 1; seed <= 10; seed++) {
      const input = { layout, schoolClass, history: [] };
      const { seating } = shuffleSeating(input, {}, seeded(seed));
      assert.deepEqual(firm(input, seating), []);
      const seated = Object.values(seating);
      assert.equal(new Set(seated).size, seated.length);
      assert.equal(seated.length, schoolClass.students.filter((s) => !s.noSeat).length);
    }
  }
});

test('elbow partners do not repeat over ten charts of a full class of 32', () => {
  const schoolClass = classOf(32);
  const history: History = [];
  const seen = new Set<string>();
  const random = seeded(7);
  for (let i = 0; i < 10; i++) {
    const { seating } = shuffleSeating({ layout, schoolClass, history }, {}, random);
    for (const pair of elbowPairs(layout, seating)) {
      assert.ok(!seen.has(pair), `repeat in chart ${i + 1}`);
      seen.add(pair);
    }
    history.unshift({ layout, seating });
  }
});

test('locked and fixed students stay put, and kept-empty seats stay empty', () => {
  const schoolClass = classOf(28);
  schoolClass.students[4]!.fixedSeat = 't8:R1';
  schoolClass.emptySeats = ['t7:L0', 't7:L1', 't7:R0', 't7:R1'];
  const { seating, issues } = shuffleSeating({ layout, schoolClass, history: [] }, { 't2:L0': 's9' }, seeded(3));
  assert.equal(seating['t2:L0'], 's9');
  assert.equal(seating['t8:R1'], 's4');
  assert.ok(schoolClass.emptySeats.every((id) => !seating[id]));
  assert.deepEqual(issues, []);
});

test('support students get a passing elbow partner when there are enough', () => {
  const schoolClass = classOf(32);
  schoolClass.students.forEach((s, i) => { s.academic = i < 8 ? 'support' : i < 20 ? 'steady' : 'none'; });
  assert.deepEqual(shuffleSeating({ layout, schoolClass, history: [] }, {}, seeded(5)).issues, []);
});

test('empty seats are spread so nobody sits alone', () => {
  const schoolClass = classOf(29);
  const { seating } = shuffleSeating({ layout, schoolClass, history: [] }, {}, seeded(9));
  const counts = layout.tables.map((t) => Object.keys(seating).filter((s) => s.startsWith(`${t.id}:`)).length).sort();
  assert.deepEqual(counts, [3, 3, 3, 4, 4, 4, 4, 4]);
});

test('rules that cannot be met are named', () => {
  const schoolClass = classOf(6);
  const tiny = { ...layout, tables: [table(1), table(2)] };
  schoolClass.apart = [
    { id: 'a', a: 's0', b: 's1', strength: 1 }, { id: 'b', a: 's1', b: 's2', strength: 1 }, { id: 'c', a: 's0', b: 's2', strength: 1 },
  ];
  const broken = shuffleSeating({ layout: tiny, schoolClass, history: [] }, {}, seeded(2)).issues.filter((i) => i.level === 'rule');
  assert.equal(broken.length, 1);
  assert.match(broken[0]!.text, /different tables/);
  const crowded = shuffleSeating({ layout: tiny, schoolClass: classOf(9), history: [] }, {}, seeded(2));
  assert.equal(crowded.issues.filter((i) => /has no seat/.test(i.text)).length, 1);
});

test('pasted names are shortened to first name and last initial', () => {
  assert.deepEqual(
    parseRoster('Ada Winter\nOwens, Beckett James\n3. Clover J.\n\nDov\nEsme van Tull\nO’Dell,\tPia'),
    ['Ada W.', 'Beckett O.', 'Clover J.', 'Dov', 'Esme T.', 'Pia O.'],
  );
});
