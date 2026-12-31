import { useState, type FormEvent } from 'react';
import { request } from '../api';
import type { AppState } from '../types';
import type { simulateCancellationImpact } from '../engine';

type Comparison = Awaited<ReturnType<typeof simulateCancellationImpact>>;

export default function CancellationSimulator({ state }: { state: AppState }) {
  const [mode, setMode] = useState('enrollment');
  const [id, setId] = useState('');
  const [result, setResult] = useState<Comparison>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const codes = mode === 'course' ? state.courses.map(c => c.code)
    : state.students.find(s => s.id === id)?.courses.map(c => c.courseCode) ?? [];

  async function preview(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError('');
    try { setResult(await request<Comparison>('simulate_cancellation', payload)); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  return <div className="columns">
    <section className="panel">
      <h2>Preview a change</h2>
      <p>The preview leaves the enrollment file unchanged.</p>
      <form onSubmit={preview} onChange={() => { setError(''); setResult(undefined); }}>
        <fieldset className="stack wide" disabled={busy}>
          <label>Change<select value={mode} onChange={e => setMode(e.target.value)}>
            <option value="enrollment">Drop an enrollment</option>
            <option value="course">Cancel a course</option>
            <option value="student">Withdraw a student</option>
          </select></label>
          {mode !== 'course' && <label>Student<select required name="student_id" value={id} onChange={e => setId(e.target.value)}>
            <option value="">Choose a student</option>
            {state.students.map(s => <option value={s.id} key={s.id}>{s.name} · {s.id}</option>)}
          </select></label>}
          {mode !== 'student' && <label>Course<select required key={id + mode} name="course_id" defaultValue="">
            <option value="">Choose a course</option>
            {codes.map(c => <option key={c}>{c}</option>)}
          </select></label>}
          <button className="primary">{busy ? 'Calculating…' : 'Run preview'}</button>
        </fieldset>
      </form>
      {error && <p role="alert">{error}</p>}
    </section>
    {result && <section className="panel" aria-live="polite">
      <h2>{result.description}</h2>
      <table>
        <thead><tr><th>Measure</th><th>Before</th><th>After</th></tr></thead>
        <tbody>
          {[
            ['Exam slots used', result.slotsBefore, result.slotsAfter],
            ['Peak rooms', result.roomsBefore, result.roomsAfter],
            ['Students with overlaps', result.activeConflictsCountBefore, result.activeConflictsCountAfter],
            ['Prerequisite violations', result.prereqViolationsCountBefore, result.prereqViolationsCountAfter],
            ['Mean GPA', result.gpaBefore, result.gpaAfter],
          ].map(([label, a, b]) => <tr key={label}><td>{label}</td><td>{a}</td><td>{b}</td></tr>)}
        </tbody>
      </table>
      <p>GPA change · {result.gpaChange}</p>
      <p>Overlaps cleared · {result.resolvedConflicts.join(', ') || 'None'}</p>
      <h3>New missing prerequisites</h3>
      {!result.prerequisiteCascades.length && <p>None</p>}
      {result.prerequisiteCascades.map(c => <p key={c.studentId + c.affectedCourse}>
        {c.studentName} · {c.affectedCourse} requires {c.brokenPrerequisites.join(', ')}
      </p>)}
    </section>}
  </div>;
}
