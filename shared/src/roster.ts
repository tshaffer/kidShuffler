import type { SchoolClass, Student } from './schema.js';

export function newStudent(id: string, name: string): Student {
  return {
    id, name, otherName: '', pronunciation: '', pronouns: '', iep: false, plan504: false, mll: false, language: '',
    needsScreen: false, needsInterpreter: false, academic: 'none', gender: '', noSeat: false, fixedSeat: '',
  };
}

export function newClass(id: string, label: string): SchoolClass {
  return { id, label, students: [], apart: [], emptySeats: [], balanceGender: false };
}

/**
 * Turns one pasted line into first name + last initial, so full last names are never saved.
 * Handles "First Last", "Last, First" and "First L.", with or without a leading number.
 */
export function shortName(line: string): string {
  const clean = line.replace(/^\s*\d+[.)]?\s+/, '').replace(/["\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  let first: string;
  let last: string;
  const comma = clean.indexOf(',');
  if (comma >= 0) {
    last = clean.slice(0, comma).trim();
    first = clean.slice(comma + 1).trim().split(' ')[0] ?? '';
    if (!first) return last;
  } else {
    const words = clean.split(' ');
    first = words[0]!;
    last = words.length > 1 ? words[words.length - 1]! : '';
  }
  const initial = [...last.replace(/[^\p{L}]/gu, '')][0];
  return initial ? `${first} ${initial.toUpperCase()}.` : first;
}

export function parseRoster(text: string): string[] {
  return text.split(/\r?\n/).map(shortName).filter(Boolean);
}
