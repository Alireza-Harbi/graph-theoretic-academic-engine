import { useEffect, useState } from 'react';
import type { AppState, Mutation } from './types';
import DashboardOverview from './components/DashboardOverview';
import ChromaticTab from './components/ChromaticTab';
import StudentExplorer from './components/StudentExplorer';
import CourseManager from './components/CourseManager';
import CancellationSimulator from './components/CancellationSimulator';
import { request } from './api';

const tabs = ['Dashboard', 'Students', 'Courses', 'Impact Analysis', 'Chromatic Solver'] as const;
type Tab = typeof tabs[number];

export default function App() {
  const [tab, setTab] = useState<Tab>('Dashboard');
  const [state, setState] = useState<AppState>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    request<AppState>('get_state', {}, controller.signal)
      .then(setState)
      .catch(e => { if (!controller.signal.aborted) setError(e.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const update: Mutation = async (action, payload) => {
    setLoading(true);
    try { setState(await request<AppState>(action, payload)); }
    finally { setLoading(false); }
  };

  return <>
    <header className="mast">
      <div className="shell">
        <div className="brand">Chromatic University</div>
        <nav aria-label="Sections">
          {tabs.map(t => <button key={t} aria-current={t === tab ? 'page' : undefined}
            onClick={() => setTab(t)}>{t}</button>)}
        </nav>
      </div>
    </header>
    <main className="shell">
      <h1>{tab}</h1>
      {error && <p role="alert">{error} <button onClick={() => location.reload()}>Retry</button></p>}
      {!state && loading && <p role="status">Reading the course catalog…</p>}
      {state && <>
        {tab === 'Dashboard' && <DashboardOverview state={state} open={setTab}/>}
        {tab === 'Students' && <StudentExplorer state={state} onMutation={update} loading={loading}/>}
        {tab === 'Courses' && <CourseManager state={state} onMutation={update} loading={loading}/>}
        {tab === 'Impact Analysis' && <CancellationSimulator state={state}/>}
        {tab === 'Chromatic Solver' && <ChromaticTab state={state}/>}
      </>}
    </main>
  </>;
}
