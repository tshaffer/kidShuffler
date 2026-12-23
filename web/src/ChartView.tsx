import {
  PAGE, TABLE, seatLabel, seatsOf, type Layout, type PrintOptions, type Seat, type Seating, type Student,
} from '@kidshuffler/shared';
import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { shortDate } from './appState.js';

export interface ChartViewProps {
  layout: Layout;
  label?: string;
  date?: string;
  students?: Student[];
  seating?: Seating;
  options?: PrintOptions;
  locked?: string[];
  selected?: string | null;
  seatClass?: (seatId: string) => string;
  onSeatClick?: (seatId: string) => void;
  /** Called when the mouse goes down on a seated student, to start a drag. */
  onStudentPress?: (e: PointerEvent, student: Student) => void;
  /** Seat a student is being dragged over. */
  overSeat?: string | null;
  /** Layout editing: tables and labels can be dragged. */
  scale?: number;
  picked?: string | null;
  onPick?: (id: string) => void;
  onMove?: (id: string, x: number, y: number) => void;
}

function SeatContent({ student, options, compact }: { student: Student; options?: PrintOptions; compact: boolean }) {
  const sub = [
    options?.pronunciation && student.pronunciation && `“${student.pronunciation}”`,
    student.otherName && `(${student.otherName})`,
    options?.pronouns && student.pronouns,
  ].filter(Boolean).join(' ');
  const tags = options?.support
    ? [student.iep && 'IEP', student.plan504 && '504', student.mll && (student.language ? `MLL: ${student.language}` : 'MLL')].filter(Boolean)
    : [];
  const size = Math.min(compact ? 14 : 19, 190 / student.name.length);
  return (
    <>
      <div className="name" style={{ fontSize: size }}>{student.name}</div>
      {sub && <div className="sub">{sub}</div>}
      {tags.length > 0 && <div className="tags">{tags.map((t) => <span className="tag" key={String(t)}>{t}</span>)}</div>}
    </>
  );
}

/** The seating chart. The same component is used on screen and on paper, so they always match. */
export function ChartView(props: ChartViewProps) {
  const { layout, students = [], seating = {}, options, locked = [], selected, scale = 1, picked, onPick, onMove } = props;
  const byId = new Map(students.map((s) => [s.id, s]));
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);

  const movable = (id: string, x: number, y: number) => onMove ? {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { id, dx: e.clientX / scale - x, dy: e.clientY / scale - y };
      onPick?.(id);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const d = drag.current;
      if (d?.id === id) onMove(id, e.clientX / scale - d.dx, e.clientY / scale - d.dy);
    },
    onPointerUp: () => { drag.current = null; },
    onPointerCancel: () => { drag.current = null; },
  } : {};

  const renderSeat = (seat: Seat, rows: number) => {
    const student = byId.get(seating[seat.id] ?? '');
    const compact = rows > 2;
    const className = ['seat', compact && 'compact', props.seatClass?.(seat.id), selected === seat.id && 'selected', props.overSeat === seat.id && 'drop']
      .filter(Boolean).join(' ');
    const content = (
      <>
        {student && <SeatContent student={student} options={options} compact={compact} />}
        {locked.includes(seat.id) && <span className="lock" title="Locked">🔒</span>}
      </>
    );
    if (!props.onSeatClick) return <div key={seat.id} className={className}>{content}</div>;
    return (
      <button
        key={seat.id} type="button" className={className}
        aria-label={`${seatLabel(seat, rows)}: ${student?.name ?? 'empty'}`}
        aria-pressed={selected === seat.id}
        onClick={() => props.onSeatClick!(seat.id)}
        data-seat={seat.id}
        onPointerDown={(e) => { if (student) props.onStudentPress?.(e, student); }}
      >
        {content}
      </button>
    );
  };

  return (
    <div className="page">
      {props.label && <div className="class-label" style={{ fontSize: Math.min(92, 330 / props.label.length) }}>{props.label}</div>}
      {props.date && <div className="date">{shortDate(props.date)}</div>}
      {layout.tables.map((t) => {
        const rows = t.seats / 2;
        const top = t.y - TABLE.height / 2;
        return (
          <div key={t.id}>
            <div
              className={`table${onMove ? ' movable' : ''}${picked === t.id ? ' picked' : ''}`}
              style={{ left: t.x - TABLE.width / 2, top, width: TABLE.width, height: TABLE.height, gridTemplateRows: `repeat(${rows}, 1fr)` }}
              {...movable(t.id, t.x, t.y)}
            >
              {seatsOf(t).map((s) => renderSeat(s, rows))}
            </div>
            <div className="table-number" style={{ left: t.x - 30, top: top + TABLE.height + 1 }}>{t.number}</div>
          </div>
        );
      })}
      {layout.features.map((f) => (
        <div
          key={f.id} className={`feature ${f.kind}${onMove ? ' movable' : ''}${picked === f.id ? ' picked' : ''}`}
          style={{ left: f.x, top: f.y }} {...movable(f.id, f.x, f.y)}
        >
          {f.label}
        </div>
      ))}
      {options && <Legend students={students} seating={seating} options={options} />}
    </div>
  );
}

function Legend({ students, seating, options }: { students: Student[]; seating: Seating; options: PrintOptions }) {
  const seated = new Set(Object.values(seating));
  const here = students.filter((s) => seated.has(s.id));
  const parts: ReactNode[] = [];
  const add = (show: boolean, term: string, meaning: string) => { if (show) parts.push(<span key={term}><b>{term}</b> {meaning}</span>); };
  add(options.support && here.some((s) => s.iep), 'IEP', '= Individualized Education Program');
  add(options.support && here.some((s) => s.plan504), '504', '= 504 plan');
  add(options.support && here.some((s) => s.mll), 'MLL', '= multilingual learner: language');
  add(options.pronunciation && here.some((s) => s.pronunciation), '“ ”', '= say it like this');
  add(here.some((s) => s.otherName), '( )', '= other name');
  const unseated = students.filter((s) => !seated.has(s.id));
  return (
    <div className="legend">
      {parts.map((p, i) => <span key={i}>{i > 0 && '   ·   '}{p}</span>)}
      {unseated.length > 0 && <div><b>No seat:</b> {unseated.map((s) => s.name).join(', ')}</div>}
    </div>
  );
}

/** Shrinks the page to fit the space available on screen. */
export function FitWidth({ children, max = 1056 }: { children: (scale: number) => ReactNode; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current!;
    const observer = new ResizeObserver(() => setScale(Math.min(max, el.clientWidth) / PAGE.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, [max]);
  return (
    <div ref={ref} style={{ height: PAGE.height * scale }}>
      <div style={{ width: PAGE.width, transform: `scale(${scale})`, transformOrigin: 'top left', boxShadow: '0 1px 6px rgba(0,0,0,.25)' }}>
        {children(scale)}
      </div>
    </div>
  );
}

/** Pages that appear only on paper. */
export function PrintPages({ children }: { children: ReactNode }) {
  return createPortal(<div className="print-only">{children}</div>, document.body);
}
