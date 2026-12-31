import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { applyMutation, parseCsv, readState, simulateCancellationImpact } from '../src/engine';

async function fixture(t: TestContext) {
  const folder = await mkdtemp(join(tmpdir(), 'academic-roster-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const file = join(folder, 'data.csv');
  await writeFile(file, [
    'StudentID,Name,CourseCode,Grade,ClassTimeSchedule,PrerequisiteEdges',
    '1001,"Lee, Mae",AA,0,Mon 09:00-11:00,',
    '1001,"Lee, Mae",BB,14,Mon 10:00-11:00,',
    '1001,"Lee, Mae",CC,16,Tue 08:30-09:30,AA;BB',
    '1002,Kai,DD,0,Fri 09:00-10:00,',
    ',,EE,,,',
  ].join('\n') + '\n');
  return file;
}

test('web state comes from the native report including the clique and isolated courses', async t => {
  const s = await readState(await fixture(t));
  assert.equal(s.coloringAnalysis.algorithm, 'DSATUR-C++');
  assert.deepEqual(s.coloringAnalysis.clique, ['AA', 'BB', 'CC']);
  assert.equal(s.minimumRooms, 2);
  assert.equal(s.totalCourses, 5);
  assert.equal(s.totalEnrollments, 4);
  assert.equal(s.averageGPA, 5);
  assert.equal(s.students[0].name, 'Lee, Mae');
  assert.equal(s.scheduleConflicts[0].conflicts.length, 1);
  assert.equal(s.curriculum.longestPath, 2);
});

test('preview and edit agree, including additional missing prerequisites', async t => {
  const file = await fixture(t);
  const original = await readFile(file, 'utf8');
  const selection = { student_id: '1001', course_id: 'AA' };
  const report = await simulateCancellationImpact(parseCsv(original), selection);
  assert.equal(await readFile(file, 'utf8'), original);
  await applyMutation(file, 'drop_enrollment', selection);
  const s = await readState(file);
  assert.equal(s.averageGPA, report.gpaAfter);
  assert.equal(s.examSchedule.length, report.slotsAfter);
  assert.equal(s.scheduleConflicts.length, report.activeConflictsCountAfter);
  assert.equal(s.totalCourses, 5);
  assert.deepEqual(report.prerequisiteCascades[0].brokenPrerequisites, ['AA']);
  const again = await simulateCancellationImpact(parseCsv(await readFile(file, 'utf8')), { course_id: 'BB' });
  assert.deepEqual(again.prerequisiteCascades[0].brokenPrerequisites, ['BB']);
});

test('invalid edits leave original roster unchanged', async t => {
  const file = await fixture(t);
  const original = await readFile(file, 'utf8');
  await assert.rejects(applyMutation(file, 'change_time', { course_id: 'AA', schedule: 'Sun 11:00-10:00' }), /must end/);
  await assert.rejects(applyMutation(file, 'update_student_id', { student_id: '1001', new_student_id: '1002' }), /already exists/);
  await assert.rejects(applyMutation(file, 'update_course_code', { course_id: 'AA', new_course_id: 'CC' }), /already exists/);
  assert.equal(await readFile(file, 'utf8'), original);
});

test('renames preserve multiple prerequisites and local notes', async t => {
  const file = await fixture(t);
  await applyMutation(file, 'update_course_code', { course_id: 'AA', new_course_id: 'ZZ' });
  await applyMutation(file, 'update_student_notes', { student_id: '1001', notes: 'Meeting on Friday' });
  await applyMutation(file, 'update_student_id', { student_id: '1001', new_student_id: '1003' });
  const s = await readState(file);
  assert.deepEqual(s.courses.find(c => c.code === 'CC')?.prerequisites, ['BB', 'ZZ']);
  assert.equal(s.students.find(v => v.id === '1003')?.activityNotes, 'Meeting on Friday');
  assert.equal(s.prerequisiteViolations.length, 0);
});
