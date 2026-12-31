import type { Student, Course } from '../types';

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const stamp = (m: number) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

export default function WeeklyCalendar({ student, courses }: { student: Student; courses: Course[] }) {
  const enrolled = new Set(student.courses.map(c => c.courseCode));
  const sessions = courses.filter(c => enrolled.has(c.code)).flatMap(c =>
    c.meetings.map(m => ({ ...m, code: c.code, overlaps: student.conflicts.some(pair =>
      (pair.courseCode1 === c.code && pair.time1 === m.raw) ||
      (pair.courseCode2 === c.code && pair.time2 === m.raw)) })));
  return <section className="panel">
    <h2>Weekly calendar</h2>
    {!sessions.length && <p>No class times recorded.</p>}
    {[5, 6, 0, 1, 2, 3, 4].map(day => {
      const entries = sessions.filter(m => m.day === day).sort((a, b) => a.start - b.start);
      return entries.length > 0 && <div className="day" key={day}>
        <strong>{days[day]}</strong>
        {entries.map((m, i) => <div key={i} className={m.overlaps ? 'warning' : 'event'}>
          {m.code} {m.overlaps && '· overlap'}<small>{stamp(m.start)}–{stamp(m.end)}</small>
        </div>)}
      </div>;
    })}
  </section>;
}
