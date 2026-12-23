import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';

interface Drag { studentId: string; name: string; x: number; y: number; seat: string | null }

const seatAt = (x: number, y: number): string | null =>
  document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-seat]')?.dataset['seat'] ?? null;

/** Dragging students between seats with a mouse or trackpad. A press without movement stays a click. */
export function useStudentDrag(onDrop: (studentId: string, seatId: string) => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const drop = useRef(onDrop);
  drop.current = onDrop;
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const start = (e: ReactPointerEvent, studentId: string, name: string) => {
    if (e.button !== 0) return;
    const { clientX, clientY } = e;
    let moving = false;
    const move = (ev: PointerEvent) => {
      if (!moving && Math.hypot(ev.clientX - clientX, ev.clientY - clientY) < 6) return;
      moving = true;
      setDrag({ studentId, name, x: ev.clientX, y: ev.clientY, seat: seatAt(ev.clientX, ev.clientY) });
    };
    const finish = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', finish);
      window.removeEventListener('keydown', escape);
      stop.current = null;
      setDrag(null);
    };
    const up = (ev: PointerEvent) => {
      const seat = moving ? seatAt(ev.clientX, ev.clientY) : null;
      finish();
      if (!moving) return;
      // The click that follows a drag must not also select a seat.
      const swallow = (c: MouseEvent) => { c.stopPropagation(); c.preventDefault(); };
      window.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
      if (seat) drop.current(studentId, seat);
    };
    const escape = (ev: KeyboardEvent) => { if (ev.key === 'Escape') finish(); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', finish);
    window.addEventListener('keydown', escape);
    stop.current = finish;
  };

  const ghost = drag && createPortal(<div className="drag-ghost" style={{ left: drag.x + 12, top: drag.y + 8 }}>{drag.name}</div>, document.body);
  return { start, overSeat: drag?.seat ?? null, ghost };
}
