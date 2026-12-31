import type { AppState } from '../types';

type Props = {
  state: AppState;
  open: (tab: 'Students' | 'Courses' | 'Impact Analysis' | 'Chromatic Solver') => void;
};

export default function DashboardOverview({ state: s, open }: Props) {
  const { curriculum, coloringAnalysis: proof } = s;
  return <>
    <div className="metrics">
      {[
        ['Students', s.totalStudents], ['Courses', s.totalCourses], ['Enrollments', s.totalEnrollments],
        ['Mean GPA', s.averageGPA.toFixed(2)], ['Peak rooms', s.minimumRooms], ['Exam slots', proof.upperBound],
      ].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
    </div>
    <div className="columns">
      <section className="panel">
        <h2>Weekly overlaps <small>{s.scheduleConflicts.length} {s.scheduleConflicts.length === 1 ? 'student' : 'students'}</small></h2>
        {s.scheduleConflicts.length === 0 && <p>No overlapping classes.</p>}
        {s.scheduleConflicts.map(s => <div className="line" key={s.studentId}>
          <strong>{s.studentName} · {s.studentId}</strong>
          {s.conflicts.map((c, i) => <p key={i}>{c.courseCode1} and {c.courseCode2} · {c.time1} / {c.time2}</p>)}
        </div>)}
        <button onClick={() => open('Students')}>Manage students</button>
      </section>
      <section className="panel">
        <h2>Missing prerequisites <small>{s.prerequisiteViolations.length} {s.prerequisiteViolations.length === 1 ? 'record' : 'records'}</small></h2>
        {s.prerequisiteViolations.length === 0 && <p>All required courses are present.</p>}
        {s.prerequisiteViolations.map(v => <div className="line" key={v.studentId + v.courseCode}>
          <strong>{v.studentName} · {v.studentId}</strong>
          <p>{v.courseCode} requires {v.missingPrerequisites.join(', ')}</p>
        </div>)}
        <button onClick={() => open('Courses')}>Manage courses</button>
      </section>
      <section className="panel">
        <h2>Prerequisite order</h2>
        {curriculum.unknown.length ? <p>Missing from catalog · {curriculum.unknown.join(', ')}</p>
          : curriculum.cycleCourse ? <p>Cycle detected at {curriculum.cycleCourse}. No valid order.</p>
          : <><p>Longest chain · {curriculum.longestPath} courses</p>
            <p className="mono">{curriculum.order.join(' · ') || 'No courses'}</p></>}
        <button onClick={() => open('Impact Analysis')}>Preview a cancellation</button>
      </section>
      <section className="panel">
        <h2>Exam schedule</h2>
        <p>{proof.isOptimal ? <>Minimum verified · χ(G) = {proof.upperBound}</>
          : <>Current bounds · {proof.lowerBound} ≤ χ(G) ≤ {proof.upperBound}</>}</p>
        <SlotList state={s}/>
        <button className="primary" onClick={() => open('Chromatic Solver')}>Explore conflicts</button>
      </section>
    </div>
  </>;
}

export function SlotList({ state }: { state: AppState }) {
  return <div className="slots">{state.examSchedule.map(slot =>
    <div key={slot.slotIndex} style={{ borderLeftColor: slot.color }}>
      <strong>{slot.timeSlot}</strong><span>{slot.courses.join(', ')}</span>
    </div>)}</div>;
}
