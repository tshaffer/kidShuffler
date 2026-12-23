import { Alert, Button, Stack, Typography } from '@mui/material';
import { useApp } from './appState.js';
import { ChartView, FitWidth, PrintPages } from './ChartView.js';

/** One page per class: the chart in use, or the draft if none is in use yet. */
export function PrintAllPage() {
  const { state } = useApp();
  const pages = state.classes.map((c) => {
    const charts = state.charts.filter((x) => x.classId === c.id);
    return { c, chart: charts.find((x) => x.status === 'current') ?? charts.find((x) => x.status === 'draft') };
  });
  const ready = pages.flatMap(({ c, chart }) => (chart ? [{ c, chart }] : []));
  const missing = pages.filter((p) => !p.chart).map((p) => p.c.label);
  const views = ready.map(({ c, chart }) => (
    <ChartView key={c.id} layout={chart.layout} label={c.label} date={chart.date} students={c.students} seating={chart.seating} options={state.room.print} />
  ));
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <Typography variant="h5" component="h2" sx={{ flex: 1 }}>Print all classes</Typography>
        <Button variant="contained" disabled={!ready.length} onClick={() => window.print()}>
          Print {ready.length} page{ready.length === 1 ? '' : 's'}
        </Button>
      </Stack>
      {missing.length > 0 && <Alert severity="info">No chart yet for class {missing.join(', ')}.</Alert>}
      {ready.map(({ c, chart }, i) => (
        <div key={c.id}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
            Class {c.label}: {chart.status === 'draft' ? 'draft, not marked in use' : 'in use'}
          </Typography>
          <FitWidth max={700}>{() => views[i]}</FitWidth>
        </div>
      ))}
      <PrintPages>{views}</PrintPages>
    </Stack>
  );
}
