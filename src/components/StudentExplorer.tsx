import { useState } from 'react';
import type { EditorProps } from '../types';
import { CoursePicker, EditorForm, Grade } from './EditorForm';
import WeeklyCalendar from './WeeklyCalendar';
import PrerequisiteGraph from './PrerequisiteGraph';

export default function StudentExplorer({ state, onMutation: save, loading }: EditorProps) {
  const [selected, select] = useState('');
  const [query, setQuery] = useState('');
  const student = state.students.find(s => s.id === selected) ?? state.students[0];
  const matches = state.students.filter(s => (s.name + ' ' + s.id).toLowerCase().includes(query.trim().toLowerCase()));
  const courses = state.courses.map(c => c.code);
  const choices = courses.filter(code => !student?.courses.some(c => c.courseCode === code));
  const id = student?.id;
  return <fieldset disabled={loading}>
    <details className="panel create">
      <summary>Add student</summary>
      <EditorForm reset label="Create student" submit={async fields => {
        await save('add_student', { ...fields, courses: [{ course_id: fields.course_id, grade: fields.grade }] });
        select(fields.student_id);
        setQuery('');
      }}>
        <label>Student ID<input name="student_id" pattern="[0-9]{4,7}" required/></label>
        <label>Full name<input name="name" required/></label>
        <CoursePicker codes={courses}/><Grade/>
      </EditorForm>
      {!courses.length && <p>Add a course first.</p>}
    </details>
    <div className="directory">
      <aside className="panel">
        <label>Search by name or ID<input type="search" value={query} onChange={e => setQuery(e.target.value)}/></label>
        <div className="choices">
          {matches.map(s => <button key={s.id} aria-pressed={s.id === id} onClick={() => select(s.id)}>
            {s.name}<small>{s.id}{s.hasConflicts && ' · Overlap'}</small>
          </button>)}
          {!matches.length && <p>No matching students.</p>}
        </div>
      </aside>
      {student && <div key={id} className="stack">
        <section className="panel">
          <h2>{student.name} <small>{id} · GPA {student.gpa.toFixed(2)}</small></h2>
          <details><summary>Edit profile</summary>
            <EditorForm label="Save name" submit={f => save('update_student_name', { student_id: id, ...f })}>
              <label>Full name<input name="name" defaultValue={student.name} required/></label>
            </EditorForm>
            <EditorForm label="Save ID" submit={async f => {
              await save('update_student_id', { student_id: id, ...f });
              select(f.new_student_id);
            }}><label>Student ID<input name="new_student_id" pattern="[0-9]{4,7}" defaultValue={id} required/></label></EditorForm>
          </details>
          {student.conflicts.map((c, i) => <p className="warning" key={i}>
            {c.courseCode1} overlaps {c.courseCode2} · {c.time1} / {c.time2}
          </p>)}
          {student.courses.map(c => {
            const pair = { student_id: id, course_id: c.courseCode };
            return <div className="enrollment" key={c.courseCode}>
              <div><strong>{c.courseCode}</strong><small>{c.schedule || 'Time pending'}</small></div>
              <EditorForm label="Save grade" submit={f => save('update_student_grades', { ...pair, ...f })}>
                <Grade value={c.grade}/>
              </EditorForm>
              <EditorForm label="Drop" danger={'Drop ' + c.courseCode + ' for ' + student.name + '?'}
                submit={() => save('drop_enrollment', pair)}>{null}</EditorForm>
            </div>;
          })}
          {choices.length > 0 && <details><summary>Enroll in a course</summary>
            <EditorForm reset label="Enroll" submit={f => save('enroll_student', { student_id: id, ...f })}>
              <CoursePicker codes={choices}/><Grade/>
            </EditorForm>
          </details>}
        </section>
        <WeeklyCalendar student={student} courses={state.courses}/>
        <PrerequisiteGraph student={student}/>
        <section className="panel">
          <h2>Activity notes</h2>
          <EditorForm label="Save notes" submit={f => save('update_student_notes', { student_id: id, ...f })}>
            <label className="wide">Local notes<textarea name="notes" rows={3} defaultValue={student.activityNotes}/></label>
          </EditorForm>
        </section>
      </div>}
    </div>
  </fieldset>;
}
