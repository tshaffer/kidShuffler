import { z } from 'zod';

const id = z.string().min(1).max(80);
const text = z.string().max(120);

export const tableSchema = z.object({
  id,
  number: z.number().int().min(1).max(99),
  /** Center of the table on the printed page (1056 x 816, i.e. US Letter landscape at 96 dpi). */
  x: z.number(),
  y: z.number(),
  seats: z.union([z.literal(4), z.literal(6)]),
});

export const featureSchema = z.object({
  id,
  kind: z.enum(['desk', 'door', 'tv', 'interpreter', 'other']),
  label: text,
  x: z.number(),
  y: z.number(),
});

export const layoutSchema = z.object({
  tables: z.array(tableSchema).max(20),
  features: z.array(featureSchema).max(20),
  /** Seats with a good view of a TV. */
  screenSeats: z.array(id),
  /** Seats with a clear line of sight to the interpreter. */
  interpreterSeats: z.array(id),
});

export const printOptionsSchema = z.object({
  pronunciation: z.boolean(),
  pronouns: z.boolean(),
  support: z.boolean(),
});

export const roomSchema = z.object({ layout: layoutSchema, print: printOptionsSchema });

export const studentSchema = z.object({
  id,
  /** First name and last initial only. */
  name: z.string().trim().min(1).max(60),
  otherName: text,
  pronunciation: text,
  pronouns: text,
  iep: z.boolean(),
  plan504: z.boolean(),
  mll: z.boolean(),
  language: text,
  needsScreen: z.boolean(),
  needsInterpreter: z.boolean(),
  /** Private marker, never printed. 'support' students are seated beside 'steady' ones. */
  academic: z.enum(['none', 'support', 'steady']),
  /** Optional and never printed; only used for the table-balance preference. */
  gender: z.enum(['', 'F', 'M', 'X']),
  /** On the roster but not given a seat. */
  noSeat: z.boolean(),
  /** Always sits here; '' when not fixed. */
  fixedSeat: z.string().max(80),
});

export const apartRuleSchema = z.object({
  id,
  a: id,
  b: id,
  /** 1 = different tables, 2 = also out of view, 3 = also backs to each other. */
  strength: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});

export const classSchema = z.object({
  id,
  /** Shown large on the chart, e.g. "1". */
  label: z.string().trim().min(1).max(20),
  students: z.array(studentSchema).max(60),
  apart: z.array(apartRuleSchema).max(100),
  /** Seats kept empty in this class. */
  emptySeats: z.array(id),
  balanceGender: z.boolean(),
});

/** Seat id -> student id. */
export const seatingSchema = z.record(z.string(), z.string());

export const chartSchema = z.object({
  id,
  classId: id,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  createdAt: z.string(),
  status: z.enum(['draft', 'current', 'past']),
  layout: layoutSchema,
  seating: seatingSchema,
  locked: z.array(id),
  /** Frozen copy of the roster, set when the chart becomes 'past'. */
  roster: z.array(studentSchema).nullable(),
});

export const appStateSchema = z.object({
  room: roomSchema,
  classes: z.array(classSchema),
  charts: z.array(chartSchema),
});

export type Table = z.infer<typeof tableSchema>;
export type Feature = z.infer<typeof featureSchema>;
export type Layout = z.infer<typeof layoutSchema>;
export type PrintOptions = z.infer<typeof printOptionsSchema>;
export type Room = z.infer<typeof roomSchema>;
export type Student = z.infer<typeof studentSchema>;
export type ApartRule = z.infer<typeof apartRuleSchema>;
export type SchoolClass = z.infer<typeof classSchema>;
export type Seating = z.infer<typeof seatingSchema>;
export type Chart = z.infer<typeof chartSchema>;
export type AppState = z.infer<typeof appStateSchema>;
