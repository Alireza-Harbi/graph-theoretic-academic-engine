import { execFile } from 'node:child_process';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import type { AppState, Enrollment, ExamSlot } from './types';

const CSV_HEADERS = [
  'StudentID',
  'Name',
  'CourseCode',
  'Grade',
  'ClassTimeSchedule',
  'PrerequisiteEdges',
];

// Relaxed to support both 4-digit and 7-digit student IDs existing in the CSV
const STUDENT_ID_PATTERN = /^\d{4,7}$/;
// Relaxed to support both "CS-101" and "CS101" patterns existing in the user's data
const COURSE_ID_PATTERN = /^[A-Z0-9-]{2,10}$/;

export class CsvMutationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'CsvMutationError';
    this.statusCode = statusCode;
  }
}

// Canonical Grade format: one complete decimal value in the inclusive range 0-20.
// Scientific notation, signs, partial numbers, and midterm/final pairs are rejected.
const GRADE_PATTERN = /^(?:20(?:\.0+)?|(?:[0-9]|1[0-9])(?:\.[0-9]+)?)$/;

export function parseGrade(value: unknown): number {
  const text = String(value ?? '').trim();
  if (!GRADE_PATTERN.test(text)) {
    throw new CsvMutationError('Grade must be a complete numeric value from 0 to 20.');
  }

  const grade = Number(text);
  if (!Number.isFinite(grade) || grade < 0 || grade > 20) {
    throw new CsvMutationError('Grade must be a complete numeric value from 0 to 20.');
  }

  return grade;
}

export function normalizeGrade(value: unknown): string {
  return String(parseGrade(value));
}

// Normalized line endings
function normalizeLineEndings(value: string): string {
  return value.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

// Parse a single CSV line accounting for quotes
function parseCsvLine(line: string, lineNumber: number): string[] {
  const fields: string[] = [];
  let field = '';
  let insideQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];

    if (character === '"') {
      if (insideQuotes && line[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (character === ',' && !insideQuotes) {
      fields.push(field);
      field = '';
    } else {
      field += character;
    }
  }

  if (insideQuotes) {
    throw new CsvMutationError(
      `Unterminated quoted CSV field at line ${lineNumber}.`,
    );
  }

  fields.push(field);
  return fields;
}

// Parse the raw CSV string into structured Enrollment rows
export function parseCsv(rawCsv: string): Enrollment[] {
  const normalized = normalizeLineEndings(rawCsv);
  const lines = normalized.split('\n');

  if (lines.length > 0 && lines.at(-1) === '') {
    lines.pop();
  }

  if (lines.length === 0) {
    return [];
  }

  const headers = parseCsvLine(lines[0], 1);
  if (
    headers.length !== CSV_HEADERS.length ||
    headers.some((header, index) => header !== CSV_HEADERS[index])
  ) {
    throw new CsvMutationError(
      `data.csv must use the headers: ${CSV_HEADERS.join(',')}`,
    );
  }

  return lines.slice(1).map((line, index) => {
    const fields = parseCsvLine(line, index + 2);
    if (fields.length !== CSV_HEADERS.length) {
      throw new CsvMutationError(
        `Expected ${CSV_HEADERS.length} columns at line ${index + 2}.`,
      );
    }

    const row: any = {};
    CSV_HEADERS.forEach((header, fieldIndex) => {
      row[header] = fields[fieldIndex];
    });
    return row as Enrollment;
  });
}

function escapeCsvField(value: any): string {
  const text = String(value ?? '').replace(/\r\n?/g, '\n');
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function serializeCsv(rows: Enrollment[]): string {
  const lines = [
    CSV_HEADERS.join(','),
    ...rows.map((row) =>
      CSV_HEADERS.map((header) => escapeCsvField((row as any)[header])).join(','),
    ),
  ];
  return `${lines.join('\n')}\n`;
}

// Normalize functions
function normalizeStudentId(value: any): string {
  const studentId = String(value ?? '').trim();
  if (!studentId) {
    throw new CsvMutationError('student_id is required.');
  }
  if (!STUDENT_ID_PATTERN.test(studentId)) {
    throw new CsvMutationError(`student_id (${studentId}) must be between 4 and 7 digits.`);
  }
  return studentId;
}

function normalizeCourseId(value: any): string {
  const courseId = String(value ?? '').trim().toUpperCase();
  if (!courseId) {
    throw new CsvMutationError('course_id is required.');
  }
  if (!COURSE_ID_PATTERN.test(courseId)) {
    throw new CsvMutationError(
      `course_id (${courseId}) must match uppercase alphanumeric characters, dashes, and be 2-10 characters.`,
    );
  }
  return courseId;
}

function buildExamSchedule(colors: Record<string, number>): ExamSlot[] {
  const colorMap = new Map<number, string[]>();
  Object.entries(colors).forEach(([course, color]) => {
    if (!colorMap.has(color)) colorMap.set(color, []);
    colorMap.get(color)!.push(course);
  });

  const slotTimes = [
    'Slot A: Sat 09:00-11:00', 'Slot B: Sat 14:00-16:00', 'Slot C: Sun 09:00-11:00', 'Slot D: Sun 14:00-16:00',
    'Slot E: Mon 09:00-11:00', 'Slot F: Mon 14:00-16:00', 'Slot G: Tue 09:00-11:00', 'Slot H: Tue 14:00-16:00',
    'Slot I: Wed 09:00-11:00', 'Slot J: Wed 14:00-16:00', 'Slot K: Thu 09:00-11:00', 'Slot L: Thu 14:00-16:00',
  ];
  const slotColors = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#14B8A6'];

  return Array.from(colorMap.entries())
    .map(([colorIndex, group]) => ({
      slotIndex: colorIndex,
      timeSlot: slotTimes[colorIndex] || `Slot ${colorIndex + 1}: TBA`,
      courses: [...group].sort(),
      color: slotColors[colorIndex % slotColors.length],
    }))
    .sort((left, right) => left.slotIndex - right.slotIndex);
}

async function atomicWrite(csvPath: string, contents: string) {
  const directory = path.dirname(csvPath);
  const temporaryPath = path.join(
    directory,
    `.${path.basename(csvPath)}.${process.pid}.${crypto.randomUUID()}.tmp`,
  );

  try {
    await fs.writeFile(temporaryPath, contents, {
      encoding: 'utf8',
      flag: 'wx',
    });
    await fs.rename(temporaryPath, csvPath);
  } catch (error) {
    await fs.rm(temporaryPath, { force: true });
    throw error;
  }
}

type Notes = Record<string, string>;
type Payload = Record<string, any>;
const notesFile = (csv: string) => path.join(path.dirname(csv), 'student_notes.json');

async function readNotes(csv: string): Promise<Notes> {
  try {
    return JSON.parse(await fs.readFile(notesFile(csv), 'utf8'));
  } catch (error: any) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
}

// Use a fresh process for each snapshot. Pass CSV on stdin so simulations
// and proposed edits can be evaluated without modifying the source file.
function nativeReport(input: string): Promise<AppState> {
  return new Promise((resolve, reject) => {
    const child = execFile(path.resolve('build/academic'), ['--state'],
      { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 15000 },
      (error, stdout, stderr) => {
        if (error) {
          if (error.code === 1) reject(new CsvMutationError(stderr.trim()));
          else reject(error);
          return;
        }
        try { resolve(JSON.parse(stdout)); } catch (e) { reject(e); }
      });
    // A validation error can close the read end before the write completes.
    child.stdin?.on('error', e => { if ((e as NodeJS.ErrnoException).code !== 'EPIPE') reject(e); });
    child.stdin?.end(input);
  });
}

export async function compileState(rows: Enrollment[], notes: Notes = {}): Promise<AppState> {
  const state = await nativeReport(serializeCsv(rows));
  for (const s of state.students) s.activityNotes = notes[s.id] ?? '';
  state.scheduleConflicts = state.students.filter(s => s.hasConflicts).map(s => ({
    studentId: s.id, studentName: s.name, conflicts: s.conflicts,
  }));
  state.examSchedule = buildExamSchedule(state.coloringAnalysis.colors);
  return state;
}

export async function readState(csv: string) {
  return compileState(parseCsv(await fs.readFile(csv, 'utf8')), await readNotes(csv));
}

const studentId = (p: Payload) => normalizeStudentId(p.student_id ?? p.studentId);
const courseId = (p: Payload) => normalizeCourseId(p.course_id ?? p.courseId ?? p.course_code ?? p.courseCode);
const gradeOf = (p: Payload) => p.grade ?? p.average_score ?? p.averageScore ?? p.average;
const nameOf = (p: Payload) => String(p.name ?? p.student_name ?? p.studentName ?? '').trim();
const timeOf = (p: Payload) => String(p.schedule ?? p.class_time_schedule ?? p.classTimeSchedule ?? '').trim();
const prereqs = (text: string) => text.split(/[;,]/).map(s => s.trim()).filter(Boolean).map(normalizeCourseId);

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new CsvMutationError(message);
}

function courseRow(code: string, schedule = '', requirements = ''): Enrollment {
  return { StudentID: '', Name: '', Grade: '', CourseCode: code,
    ClassTimeSchedule: schedule, PrerequisiteEdges: requirements };
}

function enroll(rows: Enrollment[], id: string, name: string, input: Payload) {
  const code = courseId(input);
  const current = rows.filter(r => r.StudentID === id);
  const taken = new Set(current.map(r => r.CourseCode));
  check(!taken.has(code), 'Duplicate enrollment in ' + code);
  const metadata = rows.find(r => r.CourseCode === code) ?? courseRow(code);
  const missing = prereqs(metadata.PrerequisiteEdges).filter(p => !taken.has(p));
  check(!missing.length, 'Missing prerequisite courses — ' + missing.join(', '));
  check(name && !/[\r\n]/.test(name), 'A student name on one line is required.');
  check(!current.length || current[0].Name === name, 'Student name does not match the existing ID.');
  rows.push({ ...metadata, StudentID: id, Name: name, Grade: normalizeGrade(gradeOf(input) ?? 15) });
}

// The preview and the actual edit must keep the same empty courses.
function remove(rows: Enrollment[], id?: string, code?: string): Enrollment[] {
  check(id || code, 'Choose a student or a course.');
  const matches = (r: Enrollment) => (!id || r.StudentID === id) && (!code || r.CourseCode === code);
  const removed = rows.filter(matches);
  check(removed.length, 'No matching record.');
  const kept = rows.filter(r => !matches(r));
  if (id) {
    const remaining = new Set(kept.map(r => r.CourseCode));
    for (const r of removed) {
      if (!remaining.has(r.CourseCode)) {
        kept.push(courseRow(r.CourseCode, r.ClassTimeSchedule, r.PrerequisiteEdges));
        remaining.add(r.CourseCode);
      }
    }
  }
  return kept;
}

function edit(rows: Enrollment[], action: string, p: Payload, notes: Notes): Enrollment[] {
  switch (action) {
    case 'add_student': {
      const id = studentId(p);
      check(!rows.some(r => r.StudentID === id), 'Student ID already exists.');
      const courses = p.courses ?? p.enrolled_courses ?? p.enrolledCourses;
      check(Array.isArray(courses) && courses.length, 'Choose at least one course.');
      for (const c of courses) enroll(rows, id, nameOf(p), typeof c === 'string' ? { course_id: c } : c);
      break;
    }
    case 'add_course': {
      const code = courseId(p);
      check(!rows.some(r => r.CourseCode === code), 'Course code already exists.');
      const requirements = prereqs(String(p.prerequisite_edges ?? p.prerequisiteEdges ?? ''));
      check(!requirements.includes(code), 'A course cannot require itself.');
      rows.push(courseRow(code, timeOf(p), [...new Set(requirements)].join(';')));
      break;
    }
    case 'add_enrollment':
    case 'enroll_student': {
      const id = studentId(p);
      enroll(rows, id, nameOf(p) || rows.find(r => r.StudentID === id)?.Name || '', p);
      break;
    }
    case 'drop_enrollment':
    case 'remove_enrollment':
    case 'unenroll_student': return remove(rows, studentId(p), courseId(p));
    case 'cancel_course': return remove(rows, undefined, courseId(p));
    case 'withdraw_student': return remove(rows, studentId(p));
    case 'change_time':
    case 'update_course_time':
    case 'update_course_code': {
      const code = courseId(p);
      check(rows.some(r => r.CourseCode === code), 'Unknown course.');
      if (action !== 'update_course_code') {
        for (const r of rows) if (r.CourseCode === code) r.ClassTimeSchedule = timeOf(p);
        break;
      }
      const next = normalizeCourseId(p.new_course_id ?? p.newCourseId ?? p.new_course_code ?? p.newCourseCode);
      check(next === code || !rows.some(r => r.CourseCode === next), 'Course code already exists.');
      for (const r of rows) {
        if (r.CourseCode === code) r.CourseCode = next;
        r.PrerequisiteEdges = prereqs(r.PrerequisiteEdges).map(c => c === code ? next : c).join(';');
      }
      break;
    }
    case 'update_student_id':
    case 'update_student_name':
    case 'update_student_grades':
    case 'update_student_notes': {
      const id = studentId(p);
      const records = rows.filter(r => r.StudentID === id);
      check(records.length, 'Unknown student.');
      if (action === 'update_student_id') {
        const next = normalizeStudentId(p.new_student_id ?? p.newStudentId);
        if (id === next) break;
        check(!rows.some(r => r.StudentID === next), 'Student ID already exists.');
        for (const r of records) r.StudentID = next;
        if (id in notes) { notes[next] = notes[id]; delete notes[id]; }
      } else if (action === 'update_student_name') {
        check(nameOf(p), 'Name is required.');
        for (const r of records) r.Name = nameOf(p);
      } else if (action === 'update_student_notes') {
        notes[id] = String(p.notes ?? '').trim();
      } else {
        const code = courseId(p);
        const record = records.find(r => r.CourseCode === code);
        check(record, 'No matching enrollment.');
        record.Grade = normalizeGrade(gradeOf(p));
      }
      break;
    }
    default: throw new CsvMutationError('Unsupported change.');
  }
  return rows;
}

export async function commitEdit(csv: string, action: string, payload: Payload) {
  const rows = parseCsv(await fs.readFile(csv, 'utf8'));
  const notes = await readNotes(csv);
  const priorNotes = JSON.stringify(notes);
  const previousIds = new Set(rows.map(r => r.StudentID).filter(Boolean));
  const changed = edit(rows, action, payload, notes);
  const ids = new Set(changed.map(r => r.StudentID));
  for (const id of previousIds) if (!ids.has(id)) delete notes[id];
  for (const row of changed) {
    check(!Object.values(row).some(v => /[\r\n]/.test(v)), 'CSV fields must fit on one line.');
  }
  const state = await compileState(changed, notes);
  if (action !== 'update_student_notes') await atomicWrite(csv, serializeCsv(changed));
  if (priorNotes !== JSON.stringify(notes)) await atomicWrite(notesFile(csv), JSON.stringify(notes, null, 2));
  return { state, rows: changed };
}

export async function applyMutation(csv: string, action: string, payload: Payload) {
  return (await commitEdit(csv, action, payload)).rows;
}

export async function simulateCancellationImpact(rows: Enrollment[], p: Payload) {
  const id = p.student_id || p.studentId ? studentId(p) : undefined;
  const code = p.course_id || p.courseId || p.course_code || p.courseCode ? courseId(p) : undefined;
  const filtered = remove(rows, id, code);
  const before = await compileState(rows);
  const after = await compileState(filtered);
  const stillConflicting = new Set(after.scheduleConflicts.map(s => s.studentId));
  const prior = new Map(before.prerequisiteViolations.map(v =>
    [v.studentId + '/' + v.courseCode, new Set(v.missingPrerequisites)]));
  const prerequisiteCascades = after.prerequisiteViolations.map(v => ({
    studentId: v.studentId, studentName: v.studentName, affectedCourse: v.courseCode,
    brokenPrerequisites: v.missingPrerequisites.filter(c => !prior.get(v.studentId + '/' + v.courseCode)?.has(c)),
  })).filter(v => v.brokenPrerequisites.length);
  return {
    description: id && code ? 'Drop ' + code + ' for ' + id : code ? 'Cancel ' + code : 'Withdraw ' + id,
    gpaBefore: before.averageGPA, gpaAfter: after.averageGPA,
    gpaChange: Number((after.averageGPA - before.averageGPA).toFixed(2)),
    resolvedConflicts: before.scheduleConflicts.filter(s => !stillConflicting.has(s.studentId))
      .map(s => s.studentName + ' (' + s.studentId + ')'),
    prerequisiteCascades,
    activeConflictsCountBefore: before.scheduleConflicts.length,
    activeConflictsCountAfter: after.scheduleConflicts.length,
    prereqViolationsCountBefore: before.prerequisiteViolations.length,
    prereqViolationsCountAfter: after.prerequisiteViolations.length,
    slotsBefore: before.examSchedule.length, slotsAfter: after.examSchedule.length,
    roomsBefore: before.minimumRooms, roomsAfter: after.minimumRooms,
  };
}
