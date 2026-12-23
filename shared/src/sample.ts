import { defaultLayout } from './layout.js';
import { newClass, newStudent } from './roster.js';
import type { AppState, SchoolClass, Student } from './schema.js';

/** Invented names only. */
const NAMES = [
  'Ada W.', 'Beckett O.', 'Clover J.', 'Dov P.', 'Esme T.', 'Fitz R.', 'Goldie N.', 'Huck S.', 'Indigo B.', 'Jasper Q.',
  'Kestrel M.', 'Linus F.', 'Marigold H.', 'Nico V.', 'Opal D.', 'Percy L.', 'Quinn A.', 'Rosalind E.', 'Soren K.',
  'Tamsin G.', 'Ulric Y.', 'Violet C.', 'Wilder I.', 'Xanthe Z.', 'Yarrow U.', 'Zeke B.', 'Bramble C.',
];

const DETAILS: Record<string, Partial<Student>> = {
  'Ada W.': { iep: true },
  'Beckett O.': { academic: 'steady' },
  'Dov P.': { pronunciation: 'dohv', academic: 'support' },
  'Esme T.': { academic: 'steady' },
  'Fitz R.': { otherName: 'Fitzgerald', plan504: true, academic: 'support' },
  'Huck S.': { mll: true, language: 'Spanish' },
  'Indigo B.': { needsScreen: true, academic: 'steady' },
  'Kestrel M.': { academic: 'steady' },
  'Linus F.': { iep: true, mll: true, language: 'Japanese' },
  'Opal D.': { needsInterpreter: true, plan504: true },
  'Quinn A.': { academic: 'steady' },
  'Rosalind E.': { academic: 'steady' },
  'Xanthe Z.': { pronunciation: 'ZAN-thee' },
  'Bramble C.': { noSeat: true },
};

function sampleClass(id: string, label: string, names: string[]): SchoolClass {
  const students: Student[] = names.map((name, i) => ({ ...newStudent(`${id}-s${i + 1}`, name), gender: i % 2 ? 'M' : 'F' }));
  for (const s of students) Object.assign(s, DETAILS[s.name]);
  return {
    ...newClass(id, label),
    students,
    apart: [
      { id: `${id}-r1`, a: `${id}-s2`, b: `${id}-s6`, strength: 2 },
      { id: `${id}-r2`, a: `${id}-s10`, b: `${id}-s14`, strength: 3 },
    ],
    emptySeats: ['t7:L0', 't7:L1', 't7:R0', 't7:R1'],
    balanceGender: true,
  };
}

export function sampleState(): AppState {
  return {
    room: { layout: defaultLayout(), print: { pronunciation: true, pronouns: false, support: true } },
    classes: [
      sampleClass('c1', '1', NAMES),
      sampleClass('c2', '2', [...NAMES].reverse().slice(1, 26)),
      ...['3', '4', '5', '6'].map((n) => newClass(`c${n}`, n)),
    ],
    charts: [],
  };
}
