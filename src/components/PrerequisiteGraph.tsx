import type { Student } from '../types';

export default function PrerequisiteGraph({ student }: { student: Student }) {
  const taken = new Set(student.courses.map(c => c.courseCode));
  const edges = student.courses.flatMap(c =>
    c.prerequisites.map(source => ({ source, target: c.courseCode })));
  return <section className="panel">
    <h2>Prerequisite links</h2>
    {!edges.length && <p>No prerequisites for these courses.</p>}
    {edges.map(({ source, target }) => <div className="day" key={source + '/' + target}>
      <span className={taken.has(source) ? 'event' : 'warning'}>{source}{!taken.has(source) && ' · missing'}</span>
      <span aria-label="is required for">→</span><span className="event">{target}</span>
    </div>)}
  </section>;
}
