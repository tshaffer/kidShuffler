import { PAGE, TABLE, type Feature, type Layout, type Table } from '@kidshuffler/shared';
import { Alert, Box, Button, MenuItem, Paper, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useState } from 'react';
import { newId, useApp } from './appState.js';
import { ChartView, FitWidth } from './ChartView.js';

type Mode = 'move' | 'screenSeats' | 'interpreterSeats';
const HELP: Record<Mode, string> = {
  move: 'Drag tables and labels. Click one to change it.',
  screenSeats: 'Click the seats that have a good view of a TV.',
  interpreterSeats: 'Click the seats that have a clear view of the interpreter.',
};
const snap = (v: number, min: number, max: number) => Math.round(Math.max(min, Math.min(max, v)) / 10) * 10;

function overlapping(tables: Table[]): string[] {
  return tables.flatMap((a, i) => tables.slice(i + 1).flatMap((b) =>
    Math.abs(a.x - b.x) < TABLE.width && Math.abs(a.y - b.y) < TABLE.height + 24 ? [`${a.number} and ${b.number}`] : []));
}

export function LayoutPage() {
  const { state, editRoom } = useApp();
  const saved = state.room.layout;
  const [layout, setLayout] = useState<Layout>(saved);
  const [mode, setMode] = useState<Mode>('move');
  const [picked, setPicked] = useState<string | null>(null);
  const dirty = JSON.stringify(layout) !== JSON.stringify(saved);

  const table = layout.tables.find((t) => t.id === picked);
  const feature = layout.features.find((f) => f.id === picked);
  const editTable = (id: string, patch: Partial<Table>) =>
    setLayout((l) => ({ ...l, tables: l.tables.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
  const editFeature = (id: string, patch: Partial<Feature>) =>
    setLayout((l) => ({ ...l, features: l.features.map((f) => (f.id === id ? { ...f, ...patch } : f)) }));

  const move = (id: string, x: number, y: number) => {
    if (layout.tables.some((t) => t.id === id)) {
      editTable(id, { x: snap(x, 150, PAGE.width - 150), y: snap(y, 110, PAGE.height - 150) });
    } else editFeature(id, { x: snap(x, 40, PAGE.width - 40), y: snap(y, 30, PAGE.height - 70) });
  };

  const add = (seats: 4 | 6) => {
    const id = newId();
    const number = Math.max(0, ...layout.tables.map((t) => t.number)) + 1;
    setLayout((l) => ({ ...l, tables: [...l.tables, { id, number, seats, x: PAGE.width / 2, y: 260 }] }));
    setPicked(id);
    setMode('move');
  };
  const addLabel = () => {
    const id = newId();
    setLayout((l) => ({ ...l, features: [...l.features, { id, kind: 'other', label: 'Label', x: PAGE.width / 2, y: 40 }] }));
    setPicked(id);
    setMode('move');
  };
  const remove = (id: string) => {
    const keep = (seat: string) => !seat.startsWith(`${id}:`);
    setLayout((l) => ({
      tables: l.tables.filter((t) => t.id !== id), features: l.features.filter((f) => f.id !== id),
      screenSeats: l.screenSeats.filter(keep), interpreterSeats: l.interpreterSeats.filter(keep),
    }));
    setPicked(null);
  };
  const toggle = (seat: string) => {
    if (mode === 'move') return;
    setLayout((l) => ({ ...l, [mode]: l[mode].includes(seat) ? l[mode].filter((s) => s !== seat) : [...l[mode], seat] }));
  };

  const numbers = layout.tables.map((t) => t.number);
  const repeated = numbers.find((n, i) => numbers.indexOf(n) !== i);
  const overlaps = overlapping(layout.tables);

  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h5" component="h2">Room layout</Typography>
          <Typography variant="body2" color="text.secondary">Used by every class. Charts you already made keep the layout they were made with.</Typography>
        </Box>
        <Button disabled={!dirty} onClick={() => { setLayout(saved); setPicked(null); }}>Discard changes</Button>
        <Button variant="contained" disabled={!dirty || repeated !== undefined} onClick={() => void editRoom((r) => ({ ...r, layout }))}>Save layout</Button>
      </Stack>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <ToggleButtonGroup exclusive size="small" value={mode} onChange={(_, v: Mode | null) => { if (v) { setMode(v); setPicked(null); } }}>
          <ToggleButton value="move">Move and edit</ToggleButton>
          <ToggleButton value="screenSeats">TV view seats</ToggleButton>
          <ToggleButton value="interpreterSeats">Interpreter view seats</ToggleButton>
        </ToggleButtonGroup>
        <Button onClick={() => add(4)}>Add 4-seat table</Button>
        <Button onClick={() => add(6)}>Add 6-seat table</Button>
        <Button onClick={addLabel}>Add label</Button>
      </Stack>
      {repeated !== undefined && <Alert severity="error">Two tables are numbered {repeated}. Give each its own number.</Alert>}
      {overlaps.length > 0 && <Alert severity="warning">Tables overlap: {overlaps.join('; ')}.</Alert>}
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={3}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <FitWidth>
            {(scale) => (
              <ChartView
                layout={layout} scale={scale} picked={picked}
                {...(mode === 'move'
                  ? { onPick: setPicked, onMove: move }
                  : { onSeatClick: toggle, seatClass: (id: string) => (layout[mode].includes(id) ? 'marked' : '') })}
              />
            )}
          </FitWidth>
        </Box>
        <Paper variant="outlined" sx={{ p: 2, width: { xs: '100%', md: 260 }, alignSelf: 'flex-start' }}>
          <Typography variant="body2" color="text.secondary">{HELP[mode]}</Typography>
          {table && (
            <Stack spacing={2} sx={{ mt: 2 }}>
              <TextField size="small" type="number" label="Table number" value={table.number}
                onChange={(e) => editTable(table.id, { number: Math.max(1, Math.min(99, Math.round(Number(e.target.value)) || 1)) })} />
              <TextField select size="small" label="Seats" value={table.seats} onChange={(e) => editTable(table.id, { seats: Number(e.target.value) as 4 | 6 })}>
                <MenuItem value={4}>4</MenuItem>
                <MenuItem value={6}>6</MenuItem>
              </TextField>
              <Button color="error" onClick={() => remove(table.id)}>Remove table</Button>
            </Stack>
          )}
          {feature && (
            <Stack spacing={2} sx={{ mt: 2 }}>
              <TextField size="small" label="Label" value={feature.label} onChange={(e) => editFeature(feature.id, { label: e.target.value.slice(0, 40) })} />
              <Button color="error" onClick={() => remove(feature.id)}>Remove label</Button>
            </Stack>
          )}
        </Paper>
      </Stack>
    </Stack>
  );
}
