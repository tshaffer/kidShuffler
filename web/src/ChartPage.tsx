import {
  allSeats, checkSeating, shuffleSeating, type Chart, type SchoolClass, type Seating, type ShuffleResult,
} from '@kidshuffler/shared';
import {
  Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Paper,
  Stack, TextField, Typography,
} from '@mui/material';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { newId, shortDate, today, useApp } from './appState.js';
import { ChartView, FitWidth, PrintPages } from './ChartView.js';
import { useStudentDrag } from './useStudentDrag.js';

type Snapshot = Pick<Chart, 'layout' | 'seating' | 'locked'>;
const snapshot = ({ layout, seating, locked }: Chart): Snapshot => ({ layout, seating, locked });

const newestFirst = (a: Chart, b: Chart) => b.createdAt.localeCompare(a.createdAt);
const STATUS = { draft: 'Draft', current: 'In use', past: 'Past' } as const;

export function ChartPage({ schoolClass }: { schoolClass: SchoolClass }) {
  const { state, saveChart, markInUse, deleteChart, editRoom } = useApp();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ chartId: string; back: Snapshot[]; forward: Snapshot[] }>({ chartId: '', back: [], forward: [] });
  const [problem, setProblem] = useState<{ chart: Chart; result: ShuffleResult } | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; text: string; action: string; run: () => void } | null>(null);
  const [busy, setBusy] = useState(false);

  const charts = useMemo(
    () => state.charts.filter((c) => c.classId === schoolClass.id).sort(newestFirst),
    [state.charts, schoolClass.id],
  );
  const draft = charts.find((c) => c.status === 'draft');
  const current = charts.find((c) => c.status === 'current');
  const chart = charts.find((c) => c.id === chosenId) ?? draft ?? current ?? charts[0];
  const editable = !!chart && chart.status !== 'past';
  const students = chart?.roster ?? schoolClass.students;

  const usedCharts = charts.filter((c) => c.status !== 'draft');
  const issues = useMemo(() => {
    if (!chart || chart.status === 'past') return [];
    const history = usedCharts.filter((c) => c.id !== chart.id);
    return checkSeating({ layout: chart.layout, schoolClass, history }, chart.seating);
  }, [chart, schoolClass, charts]);
  const broken = issues.filter((i) => i.level === 'rule');
  const notes = issues.filter((i) => i.level === 'note');

  const seated = new Set(Object.values(chart?.seating ?? {}));
  const waiting = editable ? schoolClass.students.filter((s) => !s.noSeat && !seated.has(s.id)) : [];
  const history = undo.chartId === chart?.id ? undo : { back: [], forward: [] };

  const apply = async (target: Chart, before: Chart | undefined) => {
    if (!(await saveChart(target))) return;
    setChosenId(target.id);
    setSelected(null);
    setUndo((u) => ({
      chartId: target.id,
      back: before ? [...(u.chartId === target.id ? u.back : []), snapshot(before)] : [],
      forward: [],
    }));
  };

  const step = async (direction: 'back' | 'forward') => {
    const to = history[direction].at(-1);
    if (!chart || !to) return;
    // Someone may have left the class since; don't bring them back.
    const roster = new Set(schoolClass.students.map((s) => s.id));
    const seating = Object.fromEntries(Object.entries(to.seating).filter(([, s]) => roster.has(s)));
    if (!(await saveChart({ ...chart, ...to, seating }))) return;
    setSelected(null);
    const other = direction === 'back' ? 'forward' : 'back';
    setUndo({ chartId: chart.id, back: history.back, forward: history.forward, [direction]: history[direction].slice(0, -1), [other]: [...history[other], snapshot(chart)] });
  };

  const shuffle = () => {
    setBusy(true);
    // Let the button show "Shuffling…" before the work starts.
    setTimeout(() => {
      const layout = state.room.layout;
      const exists = new Set(allSeats(layout).map((s) => s.id));
      const locked = (draft?.locked ?? []).filter((id) => exists.has(id) && draft!.seating[id]);
      const lockedSeating: Seating = Object.fromEntries(locked.map((id) => [id, draft!.seating[id]!]));
      const result = shuffleSeating({ layout, schoolClass, history: usedCharts }, lockedSeating);
      const next: Chart = {
        id: draft?.id ?? newId(), classId: schoolClass.id, date: today(), createdAt: new Date().toISOString(),
        status: 'draft', layout, seating: result.seating, locked, roster: null,
      };
      setBusy(false);
      if (result.issues.some((i) => i.level === 'rule')) setProblem({ chart: next, result });
      else void apply(next, draft);
    }, 30);
  };

  /** Puts a student in a seat. Whoever was there takes the student's old seat, or goes to the waiting list. */
  const place = (studentId: string, seatId: string) => {
    if (!chart || !schoolClass.students.some((s) => s.id === studentId)) return;
    const seating = { ...chart.seating };
    const from = Object.keys(seating).find((k) => seating[k] === studentId);
    if (from === seatId) return setSelected(null);
    const other = seating[seatId];
    if (from) delete seating[from];
    if (from && other) seating[from] = other;
    seating[seatId] = studentId;
    void apply({ ...chart, seating, locked: chart.locked.filter((l) => l !== from && l !== seatId) }, chart);
  };

  const drag = useStudentDrag(place);

  const clickSeat = (seatId: string) => {
    if (!chart) return;
    if (!selected) return setSelected(seatId);
    if (selected === seatId) return setSelected(null);
    const moving = selected.startsWith('student:') ? selected.slice(8) : chart.seating[selected];
    if (moving) place(moving, seatId);
    else setSelected(seatId);
  };

  const reuse = (source: Chart) => {
    const roster = new Set(schoolClass.students.map((s) => s.id));
    const seating = Object.fromEntries(Object.entries(source.seating).filter(([, s]) => roster.has(s)));
    void apply({ ...source, id: draft?.id ?? newId(), status: 'draft', date: today(), createdAt: new Date().toISOString(), seating, locked: [], roster: null }, draft);
  };

  if (schoolClass.students.length === 0) {
    return <Alert severity="info" action={<Button component={Link} to={`/class/${schoolClass.id}/students`}>Add students</Button>}>This class has no students yet.</Alert>;
  }

  const selectedStudent = schoolClass.students.find((s) => s.id === (selected && chart?.seating[selected]));
  const seatLevel = new Map<string, 'rule' | 'note'>();
  if (chart) {
    const seatOf = new Map(Object.entries(chart.seating).map(([seat, s]) => [s, seat]));
    for (const i of [...notes, ...broken]) for (const s of i.studentIds) { const seat = seatOf.get(s); if (seat) seatLevel.set(seat, i.level); }
  }
  const print = state.room.print;

  return (
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} sx={{ alignItems: 'flex-start' }}>
      <Box sx={{ flex: 1, minWidth: 0, width: '100%' }}>
        <Stack direction="row" spacing={1} useFlexGap sx={{ mb: 2, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button variant="contained" onClick={shuffle} disabled={busy}>
            {busy ? 'Shuffling…' : draft ? 'Shuffle again' : 'Shuffle seats'}
          </Button>
          <Button onClick={() => void step('back')} disabled={!history.back.length}>Undo</Button>
          <Button onClick={() => void step('forward')} disabled={!history.forward.length}>Redo</Button>
          <Box sx={{ flex: 1 }} />
          {chart?.status === 'draft' && (
            <Button variant="outlined" onClick={() => {
              const use = () => void markInUse(chart.id, today());
              if (broken.length) setConfirm({ title: 'Use this chart?', text: `It still breaks ${broken.length} rule${broken.length > 1 ? 's' : ''}.`, action: 'Use it anyway', run: use });
              else use();
            }}>Mark in use</Button>
          )}
          {chart?.status === 'past' && (
            <Button variant="outlined" onClick={() => {
              if (draft) setConfirm({ title: 'Replace your draft?', text: 'This chart will replace the draft you have now. You can undo it.', action: 'Replace draft', run: () => reuse(chart) });
              else reuse(chart);
            }}>Reuse as a new draft</Button>
          )}
          {chart && <Button variant="outlined" onClick={() => window.print()}>Print</Button>}
        </Stack>

        {chart ? (
          <>
            <FitWidth>
              {() => (
                <ChartView
                  layout={chart.layout} label={schoolClass.label} date={chart.date} students={students} seating={chart.seating}
                  options={print} locked={chart.locked} selected={selected} seatClass={(id) => seatLevel.get(id) ?? ''}
                  {...(editable ? { onSeatClick: clickSeat, onStudentPress: (e, s) => drag.start(e, s.id, s.name), overSeat: drag.overSeat } : {})}
                />
              )}
            </FitWidth>
            <PrintPages>
              <ChartView layout={chart.layout} label={schoolClass.label} date={chart.date} students={students} seating={chart.seating} options={print} />
            </PrintPages>
          </>
        ) : (
          <Paper variant="outlined" sx={{ p: 6, textAlign: 'center' }}>
            <Typography>No chart yet. Choose <b>Shuffle seats</b> to make the first one.</Typography>
          </Paper>
        )}
      </Box>

      {chart && (
        <Stack spacing={2} sx={{ width: { xs: '100%', md: 300 }, flexShrink: 0 }}>
          <TextField select size="small" label="Chart" value={chart.id} onChange={(e) => { setChosenId(e.target.value); setSelected(null); }}>
            {charts.map((c) => <MenuItem key={c.id} value={c.id}>{STATUS[c.status]}, {shortDate(c.date)}</MenuItem>)}
          </TextField>

          {editable && (
            <Paper variant="outlined" sx={{ p: 2 }}>
              {selectedStudent && selected ? (
                <>
                  <Typography sx={{ fontWeight: 600 }}>{selectedStudent.name}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Click another seat to move or swap.</Typography>
                  <Stack direction="row" spacing={1}>
                    {chart.status === 'draft' && (
                      <Button size="small" variant="outlined" onClick={() => {
                        const locked = chart.locked.includes(selected) ? chart.locked.filter((l) => l !== selected) : [...chart.locked, selected];
                        void apply({ ...chart, locked }, chart);
                      }}>{chart.locked.includes(selected) ? 'Unlock seat' : 'Lock seat'}</Button>
                    )}
                    <Button size="small" onClick={() => {
                      const seating = { ...chart.seating };
                      delete seating[selected];
                      void apply({ ...chart, seating, locked: chart.locked.filter((l) => l !== selected) }, chart);
                    }}>Take out of seat</Button>
                  </Stack>
                </>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Drag a student onto another to swap them, or click one and then the other.
                  {chart.status === 'draft' && ' Locked students stay put when you shuffle again.'}
                </Typography>
              )}
            </Paper>
          )}

          {waiting.length > 0 && (
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography sx={{ fontWeight: 600, mb: 1 }}>Needs a seat</Typography>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                {waiting.map((s) => (
                  <Chip
                    key={s.id} label={s.name} onPointerDown={(e) => drag.start(e, s.id, s.name)}
                    color={selected === `student:${s.id}` ? 'primary' : 'default'}
                    onClick={() => setSelected(selected === `student:${s.id}` ? null : `student:${s.id}`)}
                  />
                ))}
              </Stack>
            </Paper>
          )}

          {broken.length > 0 && (
            <Alert severity="error"><b>Rules not met</b>{broken.map((i) => <div key={i.text}>{i.text}</div>)}</Alert>
          )}
          {notes.length > 0 && (
            <Alert severity="warning"><b>Worth a look</b>{notes.map((i) => <div key={i.text}>{i.text}</div>)}</Alert>
          )}
          {editable && issues.length === 0 && <Alert severity="success">Meets all your rules and preferences.</Alert>}
          {chart.status === 'past' && <Alert severity="info">Past charts can’t be changed.</Alert>}

          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography sx={{ fontWeight: 600 }}>Show on the chart</Typography>
            {([['support', 'IEP, 504 and MLL'], ['pronunciation', 'Pronunciation'], ['pronouns', 'Pronouns']] as const).map(([key, label]) => (
              <FormControlLabel
                key={key} sx={{ display: 'block' }} label={label}
                control={<Checkbox size="small" checked={print[key]} onChange={(e) => { const on = e.target.checked; void editRoom((r) => ({ ...r, print: { ...r.print, [key]: on } })); }} />}
              />
            ))}
          </Paper>

          <Button color="error" size="small" onClick={() => setConfirm({
            title: 'Delete this chart?',
            text: chart.status === 'draft' ? 'This can’t be undone.' : 'This can’t be undone, and future shuffles won’t remember its elbow partners.',
            action: 'Delete chart', run: () => { setChosenId(null); setSelected(null); void deleteChart(chart.id); },
          })}>Delete this chart</Button>
        </Stack>
      )}

      {drag.ghost}
      <Dialog open={!!problem} onClose={() => setProblem(null)}>
        <DialogTitle>Couldn’t find a chart that meets every rule</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 1 }}>The closest one breaks:</Typography>
          <Box component="ul" sx={{ mt: 0 }}>
            {problem?.result.issues.filter((i) => i.level === 'rule').map((i) => <li key={i.text}>{i.text}</li>)}
          </Box>
          <Typography>Try again, relax one of these rules, or use this chart as it is.</Typography>
        </DialogContent>
        <DialogActions>
          <Button component={Link} to={`/class/${schoolClass.id}/rules`}>Change rules</Button>
          <Button onClick={() => { void apply(problem!.chart, draft); setProblem(null); }}>Use it anyway</Button>
          <Button variant="contained" onClick={() => { setProblem(null); shuffle(); }}>Try again</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!confirm} onClose={() => setConfirm(null)}>
        <DialogTitle>{confirm?.title}</DialogTitle>
        <DialogContent>{confirm?.text}</DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => { confirm!.run(); setConfirm(null); }}>{confirm?.action}</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
