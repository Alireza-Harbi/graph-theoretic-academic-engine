import { useState } from 'react';
import type { EditorProps } from '../types';
import { EditorForm } from './EditorForm';
import { SlotList } from './DashboardOverview';

export default function CourseManager({ state, onMutation: save, loading }: EditorProps) {
  const [selected, select] = useState('');
  const course = state.courses.find(c => c.code === selected) ?? state.courses[0];
  const code = course?.code;
  return <fieldset disabled={loading}>
    <details className="panel create">
      <summary>Add course</summary>
      <EditorForm reset label="Create course" submit={async f => {
        await save('add_course', f);
        select(f.course_id.trim().toUpperCase());
      }}>
        <label>Course code<input name="course_id" required minLength={2} maxLength={10} placeholder="EE-201"/></label>
        <label>Class time<input name="schedule" placeholder="Sat 09:00-11:00"/></label>
        <label>Prerequisites<input name="prerequisite_edges" placeholder="CS-101;MATH-101"/></label>
      </EditorForm>
    </details>
    <div className="directory">
      <aside className="panel">
        <h2>Catalog</h2>
        <div className="choices">
          {state.courses.map(c => <button key={c.code} aria-pressed={c.code === code} onClick={() => select(c.code)}>
            {c.code}<small>{c.students.length} enrolled</small>
          </button>)}
          {!course && <p>The catalog is empty.</p>}
        </div>
      </aside>
      {course && <div className="stack" key={code}>
        <section className="panel">
          <h2>{code} <small>{course.students.length} enrolled · Mean grade {course.averageGrade.toFixed(2)}</small></h2>
          <p>Prerequisites · {course.prerequisites.join(', ') || 'None'}</p>
          <EditorForm label="Save time" submit={f => save('update_course_time', { course_id: code, ...f })}>
            <label className="wide">Class time<input name="schedule" defaultValue={course.schedule} placeholder="Mon 09:00-11:00;Wed 10:00-11:00"/></label>
          </EditorForm>
          <details><summary>Rename or cancel course</summary>
            <EditorForm label="Save code" submit={async f => {
              await save('update_course_code', { course_id: code, ...f });
              select(f.new_course_id.trim().toUpperCase());
            }}><label>Course code<input name="new_course_id" required defaultValue={code}/></label></EditorForm>
            <EditorForm label="Cancel course" danger={'Cancel ' + code + ' and remove all its enrollments?'}
              submit={() => save('cancel_course', { course_id: code })}>{null}</EditorForm>
          </details>
        </section>
        <section className="panel">
          <h2>Class roster</h2>
          {course.students.length ? <table>
            <thead><tr><th>ID</th><th>Student</th><th>Grade</th></tr></thead>
            <tbody>{course.students.map(s => <tr key={s.studentId}>
              <td>{s.studentId}</td><td>{s.name}</td><td>{s.grade}</td>
            </tr>)}</tbody>
          </table> : <p>No enrollments.</p>}
        </section>
        <section className="panel"><h2>Exam schedule</h2><SlotList state={state}/></section>
      </div>}
    </div>
  </fieldset>;
}
