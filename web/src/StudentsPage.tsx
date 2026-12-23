import { newStudent, parseRoster, seatLabel, seatsOf, shortName, type SchoolClass, type Student } from '@kidshuffler/shared';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Paper, Stack, TextField, Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { newId, useApp } from './appState.js';

/** Saves when you leave the box or press Return. */
function TextCell({ value, label, width, placeholder, required, onSave }: {
  value: string; label: string; width: number; placeholder?: string; required?: boolean; onSave: (v: string) => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <input
      type="text" aria-label={label} value={text} maxLength={60} placeholder={placeholder} style={{ width }}
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      onBlur={() => {
        const next = text.trim();
        if (next === value) setText(value);
        else if (required && !next) setText(value);
        else onSave(next);
      }}
    />
  );
}

export function StudentsPage({ schoolClass }: { schoolClass: SchoolClass }) {
  const { state, editClass, moveStudent, deleteClass } = useApp();
  const navigate = useNavigate();
  const [pasting, setPasting] = useState(false);
  const [moving, setMoving] = useState<Student | null>(null);
  const [removing, setRemoving] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState('');

  const edit = (id: string, patch: Partial<Student>) =>
    void editClass(schoolClass.id, (c) => ({ ...c, students: c.students.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  const addStudents = (names: string[]) =>
    editClass(schoolClass.id, (c) => ({ ...c, students: [...c.students, ...names.map((n) => newStudent(newId(), n))] }));

  const seats = state.room.layout.tables.flatMap((t) => seatsOf(t).map((s) => ({ id: s.id, label: seatLabel(s, t.seats / 2) })));
  const names = schoolClass.students.map((s) => s.name.toLowerCase());
  const repeated = [...new Set(schoolClass.students.map((s) => s.name).filter((n, i) => names.indexOf(n.toLowerCase()) !== i))];

  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Button variant="contained" onClick={() => setPasting(true)}>Paste a list</Button>
        <Stack component="form" direction="row" spacing={1} onSubmit={(e) => {
          e.preventDefault();
          const short = shortName(name);
          if (short) void addStudents([short]);
          setName('');
        }}>
          <TextField size="small" label="Add one student" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" disabled={!name.trim()}>Add</Button>
        </Stack>
        <Box sx={{ flex: 1 }} />
        <Typography variant="body2" component="label" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          Class name
          <span className="roster-grid"><TextCell value={schoolClass.label} label="Class name" width={70} required onSave={(label) => void editClass(schoolClass.id, (c) => ({ ...c, label: label.slice(0, 20) }))} /></span>
        </Typography>
        <Button color="error" onClick={() => setDeleting(true)}>Delete class</Button>
      </Stack>
      {repeated.length > 0 && <Alert severity="warning">Some names are used more than once ({repeated.join(', ')}). Change one so you can tell them apart.</Alert>}

      {schoolClass.students.length > 0 && (
        <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
          <table className="roster-grid">
            <thead>
              <tr>
                <th>Name</th><th>Say it like</th><th>Other name</th><th>IEP</th><th>504</th><th>MLL</th><th>Language</th>
                <th>Needs TV<br />view</th><th>Needs<br />interpreter</th><th>Progress*</th><th>Gender*</th><th>Pronouns</th>
                <th>Fixed seat</th><th>No seat</th><th />
              </tr>
            </thead>
            <tbody>
              {schoolClass.students.map((s) => {
                const check = (key: 'iep' | 'plan504' | 'mll' | 'needsScreen' | 'needsInterpreter' | 'noSeat', label: string) => (
                  <td><input type="checkbox" aria-label={`${s.name}: ${label}`} checked={s[key]} onChange={(e) => edit(s.id, { [key]: e.target.checked })} /></td>
                );
                return (
                  <tr key={s.id}>
                    <td><TextCell value={s.name} label="Name" width={120} required onSave={(v) => edit(s.id, { name: v })} /></td>
                    <td><TextCell value={s.pronunciation} label={`${s.name}: pronunciation`} width={95} onSave={(v) => edit(s.id, { pronunciation: v })} /></td>
                    <td><TextCell value={s.otherName} label={`${s.name}: other name`} width={95} onSave={(v) => edit(s.id, { otherName: v })} /></td>
                    {check('iep', 'IEP')}{check('plan504', '504')}{check('mll', 'MLL')}
                    <td><TextCell value={s.language} label={`${s.name}: language`} width={85} onSave={(v) => edit(s.id, { language: v, ...(v ? { mll: true } : {}) })} /></td>
                    {check('needsScreen', 'needs TV view')}{check('needsInterpreter', 'needs interpreter')}
                    <td>
                      <select aria-label={`${s.name}: progress`} value={s.academic} onChange={(e) => edit(s.id, { academic: e.target.value as Student['academic'] })}>
                        <option value="none">Not set</option><option value="support">Needs support</option><option value="steady">Passing</option>
                      </select>
                    </td>
                    <td>
                      <select aria-label={`${s.name}: gender`} value={s.gender} onChange={(e) => edit(s.id, { gender: e.target.value as Student['gender'] })}>
                        <option value="">Not set</option><option value="F">Girl</option><option value="M">Boy</option><option value="X">Other</option>
                      </select>
                    </td>
                    <td><TextCell value={s.pronouns} label={`${s.name}: pronouns`} width={80} onSave={(v) => edit(s.id, { pronouns: v })} /></td>
                    <td>
                      <select aria-label={`${s.name}: fixed seat`} style={{ width: 105 }} value={s.fixedSeat} onChange={(e) => edit(s.id, { fixedSeat: e.target.value })}>
                        <option value="">Any seat</option>
                        {s.fixedSeat && !seats.some((x) => x.id === s.fixedSeat) && <option value={s.fixedSeat}>Seat no longer exists</option>}
                        {seats.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                      </select>
                    </td>
                    {check('noSeat', 'no seat')}
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <Button size="small" sx={{ minWidth: 0 }} onClick={() => setMoving(s)}>Move</Button>
                      <Button size="small" color="error" sx={{ minWidth: 0 }} onClick={() => setRemoving(s)}>Remove</Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Paper>
      )}
      <Typography variant="body2" color="text.secondary">*Progress and gender only guide the shuffle. They never appear on the chart.</Typography>

      {pasting && <PasteDialog existing={names} onClose={() => setPasting(false)} onAdd={(list) => { void addStudents(list); setPasting(false); }} />}

      <Dialog open={!!moving} onClose={() => setMoving(null)}>
        <DialogTitle>Move {moving?.name} to another class</DialogTitle>
        <DialogContent>
          <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
            <Typography variant="body2">Their details move too. Keep-apart pairs and any fixed seat don’t.</Typography>
            {state.classes.filter((c) => c.id !== schoolClass.id).map((c) => (
              <MenuItem key={c.id} onClick={() => { void moveStudent(schoolClass.id, moving!.id, c.id); setMoving(null); }}>Class {c.label}</MenuItem>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setMoving(null)}>Cancel</Button></DialogActions>
      </Dialog>

      <Dialog open={!!removing} onClose={() => setRemoving(null)}>
        <DialogTitle>Remove {removing?.name}?</DialogTitle>
        <DialogContent>Their seat opens up and their details are deleted. Past charts still show them. This can’t be undone.</DialogContent>
        <DialogActions>
          <Button onClick={() => setRemoving(null)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={() => {
            const id = removing!.id;
            void editClass(schoolClass.id, (c) => ({ ...c, students: c.students.filter((s) => s.id !== id) }));
            setRemoving(null);
          }}>Remove</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={deleting} onClose={() => setDeleting(false)}>
        <DialogTitle>Delete class {schoolClass.label}?</DialogTitle>
        <DialogContent>This deletes its {schoolClass.students.length} students and all of its charts, including past ones. This can’t be undone.</DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(false)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={() => { void deleteClass(schoolClass.id).then((ok) => { if (ok) navigate('/'); }); }}>Delete class</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

function PasteDialog({ existing, onClose, onAdd }: { existing: string[]; onClose: () => void; onAdd: (names: string[]) => void }) {
  const [text, setText] = useState('');
  const [reviewed, setReviewed] = useState<string[] | null>(null);
  const list = (reviewed ?? []).map((n) => n.trim()).filter(Boolean);
  const lower = list.map((n) => n.toLowerCase());
  const same = [...new Set(list.filter((n, i) => existing.includes(lower[i]!) || lower.indexOf(lower[i]!) !== i))];
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{reviewed ? `Check the names (${list.length})` : 'Paste a list of names'}</DialogTitle>
      <DialogContent>
        {reviewed ? (
          <Stack spacing={1}>
            <Typography variant="body2">Fix any that look wrong. Clear a name to skip it.</Typography>
            {same.length > 0 && <Alert severity="warning">Some names are used more than once ({same.join(', ')}). Add another letter to tell them apart, or clear repeats.</Alert>}
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
              {reviewed.map((n, i) => (
                <TextField key={i} size="small" value={n} slotProps={{ htmlInput: { 'aria-label': `Name ${i + 1}`, maxLength: 60 } }}
                  onChange={(e) => setReviewed(reviewed.map((x, j) => (j === i ? e.target.value : x)))} />
              ))}
            </Box>
          </Stack>
        ) : (
          <TextField
            multiline minRows={10} maxRows={18} fullWidth autoFocus value={text} onChange={(e) => setText(e.target.value)} sx={{ mt: 1 }}
            label="One name per line" placeholder={'Ada Winter\nOwens, Beckett'}
            helperText="Names are shortened to first name and last initial before they’re saved."
          />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={reviewed ? () => setReviewed(null) : onClose}>{reviewed ? 'Back' : 'Cancel'}</Button>
        {reviewed
          ? <Button variant="contained" disabled={!list.length} onClick={() => onAdd(list)}>Add {list.length} students</Button>
          : <Button variant="contained" disabled={!parseRoster(text).length} onClick={() => setReviewed(parseRoster(text))}>Next</Button>}
      </DialogActions>
    </Dialog>
  );
}
