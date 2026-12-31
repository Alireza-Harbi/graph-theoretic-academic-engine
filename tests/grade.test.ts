import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import {
  applyMutation,
  compileState,
  CsvMutationError,
  normalizeGrade,
  parseCsv,
  parseGrade,
} from '../src/engine';

interface GradeCase {
  input: string;
  valid: boolean;
  normalized: string;
}

async function loadGradeCases(): Promise<GradeCase[]> {
  const fixtureUrl = new URL('./fixtures/grade-cases.tsv', import.meta.url);
  const contents = await readFile(fixtureUrl, 'utf8');
  return contents
    .split(/\r?\n/)
    .slice(1)
    .filter((line) => line.length > 0)
    .map((line) => {
      const [input, valid, normalized = ''] = line.split('\t');
      return { input, valid: valid === 'true', normalized };
    });
}

test('canonical Grade parser accepts only complete values from 0 to 20', async () => {
  const cases = await loadGradeCases();

  for (const gradeCase of cases) {
    if (gradeCase.valid) {
      assert.equal(
        parseGrade(gradeCase.input),
        Number(gradeCase.normalized),
        `expected ${JSON.stringify(gradeCase.input)} to be valid`,
      );
      assert.equal(normalizeGrade(gradeCase.input), gradeCase.normalized);
    } else {
      assert.throws(
        () => parseGrade(gradeCase.input),
        CsvMutationError,
        `expected ${JSON.stringify(gradeCase.input)} to be rejected`,
      );
    }
  }

  assert.equal(normalizeGrade(18.5), '18.5');
  assert.equal(normalizeGrade(0), '0');
  assert.equal(normalizeGrade(20), '20');
});

test('18.5 remains 18.5 in course averages and student GPA calculations', async () => {
  const rows = parseCsv(
    'StudentID,Name,CourseCode,Grade,ClassTimeSchedule,PrerequisiteEdges\n' +
      '1234567,Ava Rahimi,CS-101,18.5,,\n' +
      '1234567,Ava Rahimi,MATH-102,17.5,,\n' +
      '2345678,Noah Karimi,EE-201,0,,\n' +
      '3456789,Mina Ahmadi,PHYS-103,20,,\n',
  );

  const state = await compileState(rows);
  const ava = state.students.find((student) => student.id === '1234567');
  const cs101 = state.courses.find((course) => course.code === 'CS-101');
  const noah = state.students.find((student) => student.id === '2345678');
  const mina = state.students.find((student) => student.id === '3456789');

  assert.equal(ava?.courses[0].grade, 18.5);
  assert.equal(ava?.gpa, 18);
  assert.equal(cs101?.averageGrade, 18.5);
  assert.equal(noah?.gpa, 0);
  assert.equal(mina?.gpa, 20);
});

test('grade mutations store one numeric string and reject the old pair format', async (t) => {
  const temporaryDirectory = await mkdtemp(join(tmpdir(), 'academic-grade-test-'));
  const csvPath = join(temporaryDirectory, 'data.csv');
  t.after(async () => rm(temporaryDirectory, { recursive: true, force: true }));

  await writeFile(
    csvPath,
    'StudentID,Name,CourseCode,Grade,ClassTimeSchedule,PrerequisiteEdges\n' +
      '1234567,Ava Rahimi,CS-101,10,,\n',
    'utf8',
  );

  const rows = await applyMutation(csvPath, 'update_student_grades', {
    student_id: '1234567',
    course_id: 'CS-101',
    grade: 18.5,
  });
  assert.equal(rows[0].Grade, '18.5');
  assert.match(await readFile(csvPath, 'utf8'), /,18\.5,,/);

  await assert.rejects(
    applyMutation(csvPath, 'update_student_grades', {
      student_id: '1234567',
      course_id: 'CS-101',
      grade: '10/15',
    }),
    CsvMutationError,
  );
});
