import { newClass } from '@kidshuffler/shared';
import { Alert, AppBar, Box, Button, Tab, Tabs, Toolbar, Typography } from '@mui/material';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { newId, useApp } from './appState.js';
import { ChartPage } from './ChartPage.js';
import { HelpPage } from './HelpPage.js';
import { LayoutPage } from './LayoutPage.js';
import { PrintAllPage } from './PrintAllPage.js';
import { RulesPage } from './RulesPage.js';
import { StudentsPage } from './StudentsPage.js';

export function App() {
  const { state, addClass } = useApp();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [, section, classId, page] = pathname.split('/');
  const active = section === 'class' && state.classes.some((c) => c.id === classId) ? classId : false;

  const add = async () => {
    const id = newId();
    const numbers = state.classes.map((c) => Number(c.label)).filter(Number.isFinite);
    if (await addClass(newClass(id, String(Math.max(0, ...numbers) + 1)))) navigate(`/class/${id}/students`);
  };

  return (
    <>
      <AppBar position="static" color="inherit" elevation={0} sx={{ borderBottom: '1px solid #dcdfe4' }}>
        <Toolbar sx={{ gap: 2 }}>
          <Typography variant="h6" component="h1" sx={{ fontWeight: 700 }}>KidShuffler</Typography>
          <Tabs value={active} variant="scrollable" sx={{ flex: 1 }} aria-label="Classes">
            {state.classes.map((c) => (
              <Tab key={c.id} value={c.id} label={`Class ${c.label}`} component={Link} to={`/class/${c.id}/${page || 'chart'}`} />
            ))}
          </Tabs>
          <Button onClick={() => void add()}>Add class</Button>
          <Button component={Link} to="/layout">Room layout</Button>
          <Button component={Link} to="/print">Print all</Button>
          <Button component={Link} to="/help">Help</Button>
        </Toolbar>
      </AppBar>
      <Alert severity="info" sx={{ py: 0, borderRadius: 0 }}>
        Trial version, saved only on this Mac. Please use made-up names until the school has approved real ones.
      </Alert>
      <Box sx={{ p: 3, maxWidth: 1500, mx: 'auto' }}>
        <Routes>
          <Route path="/class/:classId/:page" element={<ClassPages />} />
          <Route path="/layout" element={<LayoutPage />} />
          <Route path="/help" element={<HelpPage />} />
          <Route path="/print" element={<PrintAllPage />} />
          <Route path="*" element={state.classes[0] ? <Navigate to={`/class/${state.classes[0].id}/chart`} replace /> : <Typography>Add a class to get started.</Typography>} />
        </Routes>
      </Box>
    </>
  );
}

function ClassPages() {
  const { classId, page } = useParams();
  const { state } = useApp();
  const schoolClass = state.classes.find((c) => c.id === classId);
  if (!schoolClass || !['chart', 'students', 'rules'].includes(page!)) return <Navigate to="/" replace />;
  return (
    <>
      <Tabs value={page} sx={{ mb: 2 }} aria-label="Class pages">
        <Tab value="chart" label="Chart" component={Link} to={`/class/${classId}/chart`} />
        <Tab value="students" label={`Students (${schoolClass.students.length})`} component={Link} to={`/class/${classId}/students`} />
        <Tab value="rules" label="Rules" component={Link} to={`/class/${classId}/rules`} />
      </Tabs>
      {page === 'chart' && <ChartPage key={classId} schoolClass={schoolClass} />}
      {page === 'students' && <StudentsPage key={classId} schoolClass={schoolClass} />}
      {page === 'rules' && <RulesPage key={classId} schoolClass={schoolClass} />}
    </>
  );
}
