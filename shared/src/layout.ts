import type { Layout, Seating, Table } from './schema.js';

export const PAGE = { width: 1056, height: 816 } as const;
export const TABLE = { width: 240, height: 164 } as const;

/**
 * A seat's place at its table. Left-side seats face right and right-side seats face left, so
 * elbow partners are one above the other on the same side, and face partners share a row.
 */
export interface Seat {
  id: string;
  tableId: string;
  tableNumber: number;
  side: 'L' | 'R';
  row: number;
  /** Center of the seat on the page. */
  x: number;
  y: number;
}

export function seatsOf(table: Table): Seat[] {
  const rows = table.seats / 2;
  const h = TABLE.height / rows;
  const seats: Seat[] = [];
  for (let row = 0; row < rows; row++) {
    for (const side of ['L', 'R'] as const) {
      seats.push({
        id: `${table.id}:${side}${row}`,
        tableId: table.id,
        tableNumber: table.number,
        side,
        row,
        x: table.x + (side === 'L' ? -1 : 1) * (TABLE.width / 4),
        y: table.y - TABLE.height / 2 + h * (row + 0.5),
      });
    }
  }
  return seats;
}

export function allSeats(layout: Layout): Seat[] {
  return layout.tables.flatMap(seatsOf);
}

export function seatLabel(seat: Seat, rows: number): string {
  const row = seat.row === 0 ? 'top' : seat.row === rows - 1 ? 'bottom' : 'middle';
  return `Table ${seat.tableNumber}, ${row} ${seat.side === 'L' ? 'left' : 'right'}`;
}

export function areElbowPartners(a: Seat, b: Seat): boolean {
  return a.tableId === b.tableId && a.side === b.side && Math.abs(a.row - b.row) === 1;
}

export function areFacePartners(a: Seat, b: Seat): boolean {
  return a.tableId === b.tableId && a.side !== b.side && a.row === b.row;
}

/** Tables directly beside, above or below each other. Diagonal tables are not neighbors. */
export function areNeighborTables(a: Table, b: Table): boolean {
  if (a.id === b.id) return false;
  const gapX = Math.abs(a.x - b.x) - TABLE.width;
  const gapY = Math.abs(a.y - b.y) - TABLE.height;
  const maxGap = 160;
  return (gapX < 0 && gapY < maxGap) || (gapY < 0 && gapX < maxGap);
}

/** Both students face toward each other, within about 45 degrees of straight ahead. */
export function canMakeEyeContact(a: Seat, b: Seat): boolean {
  const [left, right] = a.x <= b.x ? [a, b] : [b, a];
  if (left.side !== 'L' || right.side !== 'R') return false;
  return Math.abs(left.y - right.y) <= right.x - left.x;
}

/** They face opposite walls with their backs toward each other. */
export function areBackToBack(a: Seat, b: Seat): boolean {
  const [left, right] = a.x <= b.x ? [a, b] : [b, a];
  return left.x < right.x && left.side === 'R' && right.side === 'L';
}

export function isApart(a: Seat, b: Seat, strength: 1 | 2 | 3, tables: Map<string, Table>): boolean {
  if (a.tableId === b.tableId) return false;
  if (strength === 1) return true;
  const ta = tables.get(a.tableId);
  const tb = tables.get(b.tableId);
  if (!ta || !tb || areNeighborTables(ta, tb) || canMakeEyeContact(a, b)) return false;
  return strength === 2 || areBackToBack(a, b);
}

export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** Every pair of students sitting side by side. */
export function elbowPairs(layout: Layout, seating: Seating): Set<string> {
  const pairs = new Set<string>();
  for (const table of layout.tables) {
    const seats = seatsOf(table);
    for (const a of seats) {
      const sa = seating[a.id];
      const below = seats.find((s) => s.side === a.side && s.row === a.row + 1);
      const sb = below && seating[below.id];
      if (sa && sb) pairs.add(pairKey(sa, sb));
    }
  }
  return pairs;
}

/** Kristen's room, taken from her paper chart. Which seats see the TVs and interpreter is a first guess. */
export function defaultLayout(): Layout {
  const table = (n: number, x: number, y: number): Table => ({ id: `t${n}`, number: n, x, y, seats: 4 });
  const seats = (n: number, sides: string): string[] => [...sides].flatMap((s) => [`t${n}:${s}0`, `t${n}:${s}1`]);
  return {
    tables: [
      table(1, 230, 570), table(2, 528, 570), table(3, 826, 570),
      table(4, 230, 360), table(5, 528, 360), table(6, 826, 360),
      table(7, 379, 150), table(8, 677, 150),
    ],
    features: [
      { id: 'desk', kind: 'desk', label: "Teacher's Desk", x: 528, y: 734 },
      { id: 'door1', kind: 'door', label: 'Door', x: 968, y: 48 },
      { id: 'door2', kind: 'door', label: 'Door', x: 88, y: 734 },
      { id: 'tv1', kind: 'tv', label: 'TV', x: 528, y: 699 },
      { id: 'tv2', kind: 'tv', label: 'TV', x: 1000, y: 360 },
      { id: 'interpreter', kind: 'interpreter', label: 'Interpreter', x: 850, y: 734 },
    ],
    screenSeats: [...seats(2, 'LR'), ...seats(6, 'LR')],
    interpreterSeats: [...seats(2, 'L'), ...seats(3, 'L')],
  };
}
