import type { ApartRule, SchoolClass } from '@kidshuffler/shared';
import { Alert, Box, Button, FormControlLabel, MenuItem, Paper, Stack, Switch, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { newId, useApp } from './appState.js';
import { ChartView, FitWidth } from './ChartView.js';

const STRENGTHS: { value: ApartRule['strength']; label: string }[] = [
  { value: 1, label: 'Different tables' },
  { value: 2, label: 'Out of view: not at neighboring tables, no eye contact' },
  { value: 3, label: 'Opposite walls: out of view, with backs to each other' },
];

export function RulesPage({ schoolClass }: { schoolClass: SchoolClass }) {
  const { state, editClass } = useApp();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [strength, setStrength] = useState<ApartRule['strength']>(1);
  const students = [...schoolClass.students].sort((x, y) => x.name.localeCompare(y.name));
  const name = (id: string) => schoolClass.students.find((s) => s.id === id)?.name ?? '';
  const exists = schoolClass.apart.some((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
  const layout = state.room.layout;
  const setApart = (change: (rules: ApartRule[]) => ApartRule[]) => editClass(schoolClass.id, (c) => ({ ...c, apart: change(c.apart) }));

  const toggleEmpty = (seat: string) => void editClass(schoolClass.id, (c) => ({
    ...c, emptySeats: c.emptySeats.includes(seat) ? c.emptySeats.filter((s) => s !== seat) : [...c.emptySeats, seat],
  }));

  return (
    <Stack spacing={3} sx={{ maxWidth: 900 }}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" component="h2">Keep apart</Typography>
        <Stack spacing={1} sx={{ my: 2 }}>
          {schoolClass.apart.length === 0 && <Typography color="text.secondary">No pairs yet.</Typography>}
          {schoolClass.apart.map((r) => (
            <Stack key={r.id} direction="row" spacing={2} sx={{ alignItems: 'center' }}>
              <Typography sx={{ width: 220 }}>{name(r.a)} and {name(r.b)}</Typography>
              <TextField select size="small" sx={{ flex: 1 }} value={r.strength} slotProps={{ htmlInput: { 'aria-label': `How far apart: ${name(r.a)} and ${name(r.b)}` } }}
                onChange={(e) => { const s = Number(e.target.value) as ApartRule['strength']; void setApart((rs) => rs.map((x) => (x.id === r.id ? { ...x, strength: s } : x))); }}>
                {STRENGTHS.map((s) => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}
              </TextField>
              <Button color="error" onClick={() => void setApart((rs) => rs.filter((x) => x.id !== r.id))}>Remove</Button>
            </Stack>
          ))}
        </Stack>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
          <TextField select size="small" label="Student" value={a} onChange={(e) => setA(e.target.value)} sx={{ minWidth: 150 }}>
            {students.filter((s) => s.id !== b).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Student" value={b} onChange={(e) => setB(e.target.value)} sx={{ minWidth: 150 }}>
            {students.filter((s) => s.id !== a).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="How far apart" value={strength} onChange={(e) => setStrength(Number(e.target.value) as ApartRule['strength'])} sx={{ flex: 1 }}>
            {STRENGTHS.map((s) => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}
          </TextField>
          <Button variant="outlined" disabled={!a || !b || exists} onClick={() => {
            void setApart((rs) => [...rs, { id: newId(), a, b, strength }]);
            setA('');
            setB('');
          }}>Add pair</Button>
        </Stack>
        {exists && <Alert severity="info" sx={{ mt: 1 }}>That pair is already in the list above.</Alert>}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" component="h2">Preferences</Typography>
        <FormControlLabel
          control={<Switch checked={schoolClass.balanceGender} onChange={(e) => { const on = e.target.checked; void editClass(schoolClass.id, (c) => ({ ...c, balanceGender: on })); }} />}
          label="Balance girls and boys at each table when possible"
        />
        <Typography variant="body2" color="text.secondary">
          Every shuffle also avoids repeat elbow partners and tries to seat students who need support beside students who are passing.
          Set those, along with TV view, interpreter view and fixed seats, on the <Link to={`/class/${schoolClass.id}/students`}>Students</Link> page.
        </Typography>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" component="h2">Seats to keep empty</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Click a seat to keep it empty in this class. Striped seats stay empty.</Typography>
        <Box sx={{ maxWidth: 640 }}>
          <FitWidth>
            {() => <ChartView layout={layout} onSeatClick={toggleEmpty} seatClass={(id) => (schoolClass.emptySeats.includes(id) ? 'empty-marked' : '')} />}
          </FitWidth>
        </Box>
      </Paper>
    </Stack>
  );
}
