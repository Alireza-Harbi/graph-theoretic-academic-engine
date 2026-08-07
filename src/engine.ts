// ============================================================================
// WebAssembly Integration Wrapper (Fallback to Faithful TS Port)
// ============================================================================
import * as fs from 'node:fs/promises';
import * as fsSync from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';


let wasmEngine: any = null;
export async function initWasm() {
  try {
    const Module = (await import('../public/engine.js')).default;
    if (Module) {
      wasmEngine = await Module();
    }
  } catch (e) {
    console.warn("WASM module not found or failed to load. Run build_wasm.sh to compile it.");
  }
}
const isWasmUnavailable = () => !wasmEngine || !wasmEngine.minimumRoomsNeeded;


import {
  Enrollment,
  Student,
  Course,
  ClassTime,
  Conflict,
  ExamSlot,
  PrerequisiteViolation,
  ScheduleConflictSummary,
  AppState,
  ColoringAnalysis,
} from './types';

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

// Time parsing e.g. "Mon 09:00-11:00"
// PORTED FROM: RoomCounter.cpp — appendScheduleEvents
export function parseClassTimes(scheduleStr: string): ClassTime[] {
  if (!scheduleStr || !scheduleStr.trim()) return [];
  const parts = scheduleStr.split(';').map((s) => s.trim()).filter(Boolean);
  const result: ClassTime[] = [];

  for (const part of parts) {
    // Expected format: "Mon 09:00-11:00" or similar
    const match = part.match(/^([A-Za-z]{3})\s+(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/);
    if (match) {
      const [, day, sH, sM, eH, eM] = match;
      const start = parseInt(sH, 10) * 60 + parseInt(sM, 10);
      const end = parseInt(eH, 10) * 60 + parseInt(eM, 10);
      result.push({ day, start, end, raw: part });
    }
  }
  return result;
}

// Check overlap of two schedules
export function hasOverlap(t1: ClassTime, t2: ClassTime): boolean {
  if (t1.day.toLowerCase() !== t2.day.toLowerCase()) return false;
  return t1.start < t2.end && t2.start < t1.end;
}

type ConflictAdjacency = Map<string, Set<string>>;

function buildConflictAdjacency(
  courseCodes: string[],
  studentCourseGroups: string[][],
): ConflictAdjacency {
  const adjacency = new Map<string, Set<string>>();
  courseCodes.forEach((courseCode) => adjacency.set(courseCode, new Set()));

  for (const group of studentCourseGroups) {
    const uniqueCourses = [...new Set(group)].filter((courseCode) => adjacency.has(courseCode));
    for (let left = 0; left < uniqueCourses.length; left += 1) {
      for (let right = left + 1; right < uniqueCourses.length; right += 1) {
        const leftCourse = uniqueCourses[left];
        const rightCourse = uniqueCourses[right];
        adjacency.get(leftCourse)!.add(rightCourse);
        adjacency.get(rightCourse)!.add(leftCourse);
      }
    }
  }

  return adjacency;
}

function intersectVertices(
  vertices: Set<string>,
  neighbors: Set<string>,
): Set<string> {
  const intersection = new Set<string>();
  vertices.forEach((vertex) => {
    if (neighbors.has(vertex)) intersection.add(vertex);
  });
  return intersection;
}

function findMaximumCliqueSize(adjacency: ConflictAdjacency): number {
  let maximumSize = 0;

  const search = (
    currentSize: number,
    candidates: Set<string>,
    excluded: Set<string>,
  ): void => {
    if (currentSize + candidates.size <= maximumSize) return;

    if (candidates.size === 0 && excluded.size === 0) {
      maximumSize = Math.max(maximumSize, currentSize);
      return;
    }

    let pivot: string | undefined;
    let pivotCandidateNeighbors = -1;
    for (const vertex of [...candidates, ...excluded]) {
      const neighbors = adjacency.get(vertex) ?? new Set<string>();
      let candidateNeighbors = 0;
      candidates.forEach((candidate) => {
        if (neighbors.has(candidate)) candidateNeighbors += 1;
      });
      if (
        candidateNeighbors > pivotCandidateNeighbors ||
        (candidateNeighbors === pivotCandidateNeighbors &&
          (pivot === undefined || vertex < pivot))
      ) {
        pivot = vertex;
        pivotCandidateNeighbors = candidateNeighbors;
      }
    }

    const pivotNeighbors = pivot === undefined
      ? new Set<string>()
      : (adjacency.get(pivot) ?? new Set<string>());
    const branchVertices = [...candidates]
      .filter((vertex) => !pivotNeighbors.has(vertex))
      .sort();

    for (const vertex of branchVertices) {
      if (!candidates.has(vertex)) continue;
      const neighbors = adjacency.get(vertex) ?? new Set<string>();
      search(
        currentSize + 1,
        intersectVertices(candidates, neighbors),
        intersectVertices(excluded, neighbors),
      );
      candidates.delete(vertex);
      excluded.add(vertex);
    }
  };

  search(0, new Set(adjacency.keys()), new Set());
  return maximumSize;
}

function analyzeWithWelshPowell(
  adjacency: ConflictAdjacency,
): ColoringAnalysis {
  const sortedCourses = [...adjacency.keys()].sort((left, right) => {
    const degreeDifference = adjacency.get(right)!.size - adjacency.get(left)!.size;
    return degreeDifference !== 0 ? degreeDifference : left.localeCompare(right);
  });

  const colors: Record<string, number> = {};
  for (const course of sortedCourses) {
    const unavailableColors = new Set<number>();
    adjacency.get(course)!.forEach((neighbor) => {
      if (colors[neighbor] !== undefined) unavailableColors.add(colors[neighbor]);
    });

    let color = 0;
    while (unavailableColors.has(color)) color += 1;
    colors[course] = color;
  }

  const lowerBound = findMaximumCliqueSize(adjacency);
  const upperBound = new Set(Object.values(colors)).size;
  return {
    colors,
    algorithm: 'Welsh-Powell-TypeScript',
    lowerBound,
    upperBound,
    isOptimal: lowerBound === upperBound,
  };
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

// Generate the list of conflicts for a student
// PORTED FROM: GraphEngine.cpp — buildFromStudents
export function findStudentConflicts(courses: { courseCode: string; schedule: string }[]): Conflict[] {
  const conflicts: Conflict[] = [];
  const parsedSchedules = courses.map((c) => ({
    code: c.courseCode,
    times: parseClassTimes(c.schedule),
  }));

  for (let i = 0; i < parsedSchedules.length; i++) {
    for (let j = i + 1; j < parsedSchedules.length; j++) {
      const c1 = parsedSchedules[i];
      const c2 = parsedSchedules[j];
      for (const t1 of c1.times) {
        for (const t2 of c2.times) {
          if (hasOverlap(t1, t2)) {
            conflicts.push({
              courseCode1: c1.code,
              courseCode2: c2.code,
              time1: t1.raw,
              time2: t2.raw,
            });
          }
        }
      }
    }
  }
  return conflicts;
}

// Core State Builder
export function compileState(enrollments: Enrollment[]): AppState {
  const studentMap = new Map<string, { name: string; courses: Map<string, Enrollment> }>();
  const courseMap = new Map<string, { schedule: string; prerequisites: Set<string>; studentEnrollments: Map<string, Enrollment> }>();

  // Parse into memory structures
  for (const row of enrollments) {
    const studentId = row.StudentID ? row.StudentID.trim() : '';
    const name = row.Name ? row.Name.trim() : '';
    const courseCode = row.CourseCode ? row.CourseCode.trim().toUpperCase() : '';

    if (!courseCode) continue;

    // Track Student if studentId is not empty
    if (studentId !== '') {
      if (!studentMap.has(studentId)) {
        studentMap.set(studentId, { name: name || 'Unknown Student', courses: new Map() });
      }
      studentMap.get(studentId)!.courses.set(courseCode, row);
    }

    // Track Course metadata and student enrollments
    if (!courseMap.has(courseCode)) {
      courseMap.set(courseCode, {
        schedule: row.ClassTimeSchedule,
        prerequisites: new Set(
          row.PrerequisiteEdges
            ? row.PrerequisiteEdges.split(';').map((p) => p.trim()).filter(Boolean)
            : []
        ),
        studentEnrollments: new Map(),
      });
    } else {
      // Keep course schedule if not empty, sync prerequisites
      const c = courseMap.get(courseCode)!;
      if (row.ClassTimeSchedule && !c.schedule) {
        c.schedule = row.ClassTimeSchedule;
      }
      if (row.PrerequisiteEdges) {
        row.PrerequisiteEdges.split(';').map((p) => p.trim()).filter(Boolean).forEach((p) => c.prerequisites.add(p));
      }
    }
    
    if (studentId !== '') {
      courseMap.get(courseCode)!.studentEnrollments.set(studentId, row);
    }
  }

  // Load notes synchronously
  const notesPath = path.join(process.cwd(), 'student_notes.json');
  let notes: Record<string, string> = {};
  if (fsSync.existsSync(notesPath)) {
    try {
      const raw = fsSync.readFileSync(notesPath, 'utf-8');
      notes = JSON.parse(raw);
    } catch (e) {
      notes = {};
    }
  }

  // Compile final courses list
  const courses: Course[] = Array.from(courseMap.entries()).map(([code, data]) => {
    const studentsList = Array.from(data.studentEnrollments.entries()).map(([studentId, r]) => {
      const grade = parseGrade(r.Grade);
      return {
        studentId,
        name: r.Name,
        grade,
      };
    });
    const totalGrades = studentsList.reduce((sum, s) => sum + s.grade, 0);
    const averageGrade = studentsList.length > 0 ? parseFloat((totalGrades / studentsList.length).toFixed(2)) : 0;

    return {
      code,
      schedule: data.schedule || '',
      prerequisites: Array.from(data.prerequisites),
      students: studentsList,
      averageGrade,
    };
  });

  // Compile final students list
  const students: Student[] = Array.from(studentMap.entries()).map(([id, data]) => {
    const studentCourses = Array.from(data.courses.entries()).map(([courseCode, r]) => {
      // Look up prerequisites from courseMap to keep synced
      const cMeta = courseMap.get(courseCode);
      const prerequisites = cMeta ? Array.from(cMeta.prerequisites) : [];
      const grade = parseGrade(r.Grade);
      return {
        courseCode,
        grade,
        schedule: r.ClassTimeSchedule || cMeta?.schedule || '',
        prerequisites,
      };
    });

    const totalGrades = studentCourses.reduce((sum, c) => sum + c.grade, 0);
    const gpa = studentCourses.length > 0 ? parseFloat((totalGrades / studentCourses.length).toFixed(2)) : 0;

    // Detect class conflicts
    const conflicts = findStudentConflicts(studentCourses);

    // Activity Notes
    const activityNotes = notes[id] || '';

    return {
      id,
      name: data.name,
      courses: studentCourses,
      gpa,
      hasConflicts: conflicts.length > 0,
      conflicts,
      activityNotes,
    };
  });

  // Schedule conflicts summary
  const scheduleConflicts: ScheduleConflictSummary[] = students
    .filter((s) => s.hasConflicts)
    .map((s) => ({
      studentId: s.id,
      studentName: s.name,
      conflicts: s.conflicts,
    }));

  // Analyze prerequisite violations
  const prerequisiteViolations: PrerequisiteViolation[] = [];
  for (const s of students) {
    const studentCourseCodes = new Set(s.courses.map((c) => c.courseCode));
    for (const c of s.courses) {
      const missing: string[] = [];
      for (const prereq of c.prerequisites) {
        if (!studentCourseCodes.has(prereq)) {
          missing.push(prereq);
        }
      }
      if (missing.length > 0) {
        prerequisiteViolations.push({
          studentId: s.id,
          studentName: s.name,
          courseCode: c.courseCode,
          missingPrerequisites: missing,
        });
      }
    }
  }

  // Graph Coloring Exam Scheduling
  const courseCodes = courses.map((course) => course.code);
  const adjacency = buildConflictAdjacency(
    courseCodes,
    students.map((student) => student.courses.map((course) => course.courseCode)),
  );
  let coloringAnalysis: ColoringAnalysis;

  try {
    if (!isWasmUnavailable() && wasmEngine.solveDSATUR) {
      const jsStudents = students.map(s => ({
         id: s.id,
         name: s.name,
         courses: s.courses.map(c => ({ courseCode: c.courseCode, grade: c.grade }))
      }));
      const res = wasmEngine.solveDSATUR(jsStudents);
      if (!res || !res.colors) throw new Error('WASM coloring result is missing colors.');

      const colors: Record<string, number> = {};
      const expectedCourses = new Set(courseCodes);
      for (const [course, rawColor] of Object.entries(res.colors)) {
        const color = Number(rawColor);
        if (!expectedCourses.has(course) || !Number.isInteger(color) || color < 0) {
          throw new Error('WASM coloring result contains an invalid color.');
        }
        colors[course] = color;
      }
      if (Object.keys(colors).length !== courseCodes.length) {
        throw new Error('WASM coloring result does not cover every course.');
      }
      adjacency.forEach((neighbors, course) => {
        neighbors.forEach((neighbor) => {
          if (colors[course] === colors[neighbor]) {
            throw new Error('WASM coloring result assigns one color to adjacent courses.');
          }
        });
      });

      const lowerBound = findMaximumCliqueSize(adjacency);
      const upperBound = new Set(Object.values(colors)).size;
      const isOptimal = lowerBound === upperBound;
      if (
        (res.algorithm !== undefined && res.algorithm !== 'DSATUR-WASM') ||
        (res.lowerBound !== undefined && Number(res.lowerBound) !== lowerBound) ||
        (res.upperBound !== undefined && Number(res.upperBound) !== upperBound) ||
        (res.isOptimal !== undefined && res.isOptimal !== isOptimal)
      ) {
        throw new Error('WASM coloring metadata disagrees with the verified graph bounds.');
      }
      coloringAnalysis = {
        colors,
        algorithm: 'DSATUR-WASM',
        lowerBound,
        upperBound,
        isOptimal,
      };
    } else {
      throw new Error("WASM unavailable, use TS fallback");
    }
  } catch {
    coloringAnalysis = analyzeWithWelshPowell(adjacency);
  }
  const examSchedule = buildExamSchedule(coloringAnalysis.colors);

  // Compute other summaries
  const totalEnrollments = enrollments.length;
  const activeGPAs = students.map((s) => s.gpa).filter((g) => g > 0);
  const averageGPA = activeGPAs.length > 0 ? parseFloat((activeGPAs.reduce((sum, g) => sum + g, 0) / activeGPAs.length).toFixed(2)) : 0;

  return {
    students,
    courses,
    totalStudents: students.length,
    totalCourses: courses.length,
    totalEnrollments,
    averageGPA,
    scheduleConflicts,
    prerequisiteViolations,
    examSchedule,
    coloringAnalysis,
  };
}

// Atomic File Writer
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

// Apply Mutation Handler
export async function applyMutation(csvPath: string, action: string, payload: any): Promise<Enrollment[]> {
  const rawCsv = await fs.readFile(csvPath, 'utf8');
  const rows = parseCsv(rawCsv);

  const normalizedAction = action.trim().toLowerCase();

  if (normalizedAction === 'add_student') {
    const studentId = normalizeStudentId(payload.student_id || payload.studentId);
    if (rows.some((row) => row.StudentID === studentId)) {
      throw new CsvMutationError(`Student with ID ${studentId} already exists.`);
    }

    const name = String(payload.student_name || payload.studentName || payload.name || '').trim();
    if (!name) {
      throw new CsvMutationError('student_name is required.');
    }

    const coursesInput = payload.courses || payload.enrolled_courses || payload.enrolledCourses;
    if (!Array.isArray(coursesInput) || coursesInput.length === 0) {
      throw new CsvMutationError('At least one course enrollment is required to add a student.');
    }

    const additions: Enrollment[] = [];
    const addedCourseCodes = new Set<string>();

    for (const cInput of coursesInput) {
      const cPayload = typeof cInput === 'string' ? { course_id: cInput } : cInput;
      const courseId = normalizeCourseId(cPayload.course_id || cPayload.courseId || cPayload.course_code || cPayload.courseCode);
      const grade = normalizeGrade(cPayload.grade ?? cPayload.average_score ?? cPayload.averageScore ?? cPayload.average ?? 15);

      // Lookup existing course details automatically
      let schedule = '';
      let prereqs = '';
      const existingCourse = rows.find((r) => r.CourseCode === courseId);
      if (existingCourse) {
        schedule = existingCourse.ClassTimeSchedule;
        prereqs = existingCourse.PrerequisiteEdges;
      }

      // Check prerequisites of courseId strictly
      if (prereqs) {
        const prerequisites = prereqs.split(';').map((p) => p.trim()).filter(Boolean);
        const missing = prerequisites.filter((p) => !addedCourseCodes.has(p));
        if (missing.length > 0) {
          throw new CsvMutationError(
            `Cannot enroll: Student ${studentId} is missing required prerequisite course(s): ${missing.join(', ')}`
          );
        }
      }

      additions.push({
        StudentID: studentId,
        Name: name,
        CourseCode: courseId,
        Grade: grade,
        ClassTimeSchedule: schedule,
        PrerequisiteEdges: prereqs,
      });
      addedCourseCodes.add(courseId);
    }

    rows.push(...additions);
  } else if (normalizedAction === 'add_course') {
    const courseId = normalizeCourseId(payload.course_id || payload.courseId || payload.course_code || payload.courseCode);
    if (rows.some((row) => row.CourseCode === courseId)) {
      throw new CsvMutationError(`Course ${courseId} already exists.`);
    }

    const schedule = String(payload.class_time_schedule || payload.classTimeSchedule || payload.schedule || '').trim();
    const prereqs = String(payload.prerequisite_edges || payload.prerequisiteEdges || '').trim();

    // No student enrollment required! We just add a row with empty student information
    rows.push({
      StudentID: '',
      Name: '',
      CourseCode: courseId,
      Grade: '',
      ClassTimeSchedule: schedule,
      PrerequisiteEdges: prereqs,
    });
  } else if (normalizedAction === 'add_enrollment' || normalizedAction === 'enroll_student') {
    const studentId = normalizeStudentId(payload.student_id || payload.studentId);
    const courseId = normalizeCourseId(payload.course_id || payload.courseId || payload.course_code || payload.courseCode);

    // Check if duplicate enrollment
    const exists = rows.some((r) => r.StudentID === studentId && r.CourseCode === courseId);
    if (exists) {
      throw new CsvMutationError(`Student ${studentId} is already enrolled in ${courseId}.`);
    }

    // Lookup existing student name if not provided
    let name = String(payload.student_name || payload.studentName || payload.name || '').trim();
    if (!name) {
      const existing = rows.find((r) => r.StudentID === studentId);
      if (existing) {
        name = existing.Name;
      } else {
        throw new CsvMutationError(`Student with ID ${studentId} is new; student_name is required.`);
      }
    }

    // Lookup existing course schedule/prereqs automatically
    let schedule = '';
    let prereqs = '';
    const existingCourse = rows.find((r) => r.CourseCode === courseId);
    if (existingCourse) {
      schedule = existingCourse.ClassTimeSchedule;
      prereqs = existingCourse.PrerequisiteEdges;
    }

    // Check prerequisites strictly!
    if (prereqs) {
      const prerequisites = prereqs.split(';').map((p) => p.trim()).filter(Boolean);
      const studentCourses = rows
        .filter((r) => r.StudentID === studentId)
        .map((r) => r.CourseCode);
      const studentCourseSet = new Set(studentCourses);

      const missing = prerequisites.filter((p) => !studentCourseSet.has(p));
      if (missing.length > 0) {
        throw new CsvMutationError(
          `Cannot enroll: Student ${studentId} is missing required prerequisite course(s): ${missing.join(', ')}`
        );
      }
    }

    const grade = normalizeGrade(payload.grade ?? payload.average_score ?? payload.averageScore ?? payload.average ?? 15);

    rows.push({
      StudentID: studentId,
      Name: name,
      CourseCode: courseId,
      Grade: grade,
      ClassTimeSchedule: schedule,
      PrerequisiteEdges: prereqs,
    });
  } else if (normalizedAction === 'drop_enrollment' || normalizedAction === 'remove_enrollment' || normalizedAction === 'unenroll_student') {
    const studentId = normalizeStudentId(payload.student_id || payload.studentId);
    const courseId = normalizeCourseId(payload.course_id || payload.courseId || payload.course_code || payload.courseCode);

    const index = rows.findIndex((r) => r.StudentID === studentId && r.CourseCode === courseId);
    if (index === -1) {
      throw new CsvMutationError(`Enrollment for student ${studentId} in course ${courseId} not found.`);
    }

    const courseRow = rows[index];
    const schedule = courseRow.ClassTimeSchedule;
    const prereqs = courseRow.PrerequisiteEdges;

    rows.splice(index, 1);

    const hasOtherEnrollments = rows.some((r) => r.CourseCode === courseId && r.StudentID && r.StudentID.trim() !== '');
    if (!hasOtherEnrollments) {
      rows.push({
        StudentID: '',
        Name: '',
        CourseCode: courseId,
        Grade: '',
        ClassTimeSchedule: schedule,
        PrerequisiteEdges: prereqs,
      });
    }
  } else if (normalizedAction === 'cancel_course') {
    const courseId = normalizeCourseId(payload.course_id || payload.courseId || payload.course_code || payload.courseCode);
    const originalLength = rows.length;

    const remainingRows = rows.filter((r) => r.CourseCode !== courseId);
    if (remainingRows.length === originalLength) {
      throw new CsvMutationError(`Course ${courseId} does not exist.`);
    }
    rows.length = 0;
    rows.push(...remainingRows);
  } else if (normalizedAction === 'withdraw_student') {
    const studentId = normalizeStudentId(payload.student_id || payload.studentId);

    const studentEnrollments = rows.filter((r) => r.StudentID === studentId);
    if (studentEnrollments.length === 0) {
      throw new CsvMutationError(`Student with ID ${studentId} does not exist or has no enrollments.`);
    }

    const remainingRows = rows.filter((r) => r.StudentID !== studentId);
    rows.length = 0;
    rows.push(...remainingRows);

    for (const enrollment of studentEnrollments) {
      const hasOtherStudents = rows.some((r) => r.CourseCode === enrollment.CourseCode && r.StudentID && r.StudentID.trim() !== '');
      if (!hasOtherStudents) {
        rows.push({
          StudentID: '',
          Name: '',
          CourseCode: enrollment.CourseCode,
          Grade: '',
          ClassTimeSchedule: enrollment.ClassTimeSchedule,
          PrerequisiteEdges: enrollment.PrerequisiteEdges,
        });
      }
    }
  } else if (normalizedAction === 'update_course_time' || normalizedAction === 'change_time') {
    const courseId = normalizeCourseId(payload.course_id || payload.courseId || payload.course_code || payload.courseCode);
    const schedule = String(payload.class_time_schedule || payload.classTimeSchedule || payload.schedule || '').trim();

    let updatedCount = 0;
    for (const row of rows) {
      if (row.CourseCode === courseId) {
        row.ClassTimeSchedule = schedule;
        updatedCount++;
      }
    }

    if (updatedCount === 0) {
      throw new CsvMutationError(`Course ${courseId} does not exist.`);
    }
  } else if (normalizedAction === 'update_student_grades') {
    const studentId = normalizeStudentId(payload.student_id || payload.studentId);
    const courseId = normalizeCourseId(payload.course_id || payload.courseId || payload.course_code || payload.courseCode);
    const grade = normalizeGrade(
      payload.grade ?? payload.average_score ?? payload.averageScore ?? payload.average,
    );

    const row = rows.find((r) => r.StudentID === studentId && r.CourseCode === courseId);
    if (!row) {
      throw new CsvMutationError(`Enrollment for student ${studentId} in course ${courseId} not found.`);
    }

    row.Grade = grade;
  } else if (normalizedAction === 'update_student_notes') {
    const studentId = normalizeStudentId(payload.student_id || payload.studentId);
    const notesStr = String(payload.notes ?? '').trim();

    const notesPath = path.join(process.cwd(), 'student_notes.json');
    let notes: Record<string, string> = {};
    if (fsSync.existsSync(notesPath)) {
      try {
        const raw = fsSync.readFileSync(notesPath, 'utf-8');
        notes = JSON.parse(raw);
      } catch (e) {
        notes = {};
      }
    }

    notes[studentId] = notesStr;
    await fs.writeFile(notesPath, JSON.stringify(notes, null, 2), 'utf-8');
  } else if (normalizedAction === 'update_student_name') {
    const studentId = normalizeStudentId(payload.student_id || payload.studentId);
    const newName = String(payload.name || payload.studentName || '').trim();
    if (!newName) {
      throw new CsvMutationError('Student name cannot be empty.');
    }

    let updatedCount = 0;
    for (const row of rows) {
      if (row.StudentID === studentId) {
        row.Name = newName;
        updatedCount++;
      }
    }

    if (updatedCount === 0) {
      throw new CsvMutationError(`Student with ID ${studentId} does not exist.`);
    }
  } else if (normalizedAction === 'update_student_id') {
    const studentId = normalizeStudentId(payload.student_id || payload.studentId);
    const newStudentId = normalizeStudentId(payload.new_student_id || payload.newStudentId);
    if (!newStudentId) {
      throw new CsvMutationError('New Student ID cannot be empty.');
    }
    if (studentId === newStudentId) {
      return rows;
    }

    let updatedCount = 0;
    for (const row of rows) {
      if (row.StudentID === studentId) {
        row.StudentID = newStudentId;
        updatedCount++;
      }
    }

    if (updatedCount === 0) {
      throw new CsvMutationError(`Student with ID ${studentId} does not exist.`);
    }

    // Also update student_notes.json if it exists
    const notesPath = path.join(process.cwd(), 'student_notes.json');
    if (fsSync.existsSync(notesPath)) {
      try {
        const raw = fsSync.readFileSync(notesPath, 'utf-8');
        const notes = JSON.parse(raw);
        if (notes[studentId] !== undefined) {
          notes[newStudentId] = notes[studentId];
          delete notes[studentId];
          await fs.writeFile(notesPath, JSON.stringify(notes, null, 2), 'utf-8');
        }
      } catch (e) {
        // ignore
      }
    }
  } else if (normalizedAction === 'update_course_code') {
    const courseId = normalizeCourseId(payload.course_id || payload.courseId || payload.course_code || payload.courseCode);
    const newCourseId = normalizeCourseId(payload.new_course_id || payload.newCourseId || payload.new_course_code || payload.newCourseCode);
    if (!newCourseId) {
      throw new CsvMutationError('New Course ID cannot be empty.');
    }
    if (courseId === newCourseId) {
      return rows;
    }

    let updatedCount = 0;
    for (const row of rows) {
      // Update CourseCode in row
      if (row.CourseCode === courseId) {
        row.CourseCode = newCourseId;
        updatedCount++;
      }

      // Update in PrerequisiteEdges
      if (row.PrerequisiteEdges) {
        const parts = row.PrerequisiteEdges.split(',').map(p => p.trim());
        const updatedParts = parts.map(p => (p.toUpperCase() === courseId ? newCourseId : p));
        row.PrerequisiteEdges = updatedParts.filter(Boolean).join(',');
      }
    }

    if (updatedCount === 0) {
      // Let's see if there is an empty student enrollment for that course
      let foundEmpty = false;
      for (const row of rows) {
        if (!row.StudentID.trim() && row.CourseCode === courseId) {
          row.CourseCode = newCourseId;
          foundEmpty = true;
          updatedCount++;
        }
      }
      if (!foundEmpty) {
        throw new CsvMutationError(`Course ${courseId} does not exist.`);
      }
    }
  } else {
    throw new CsvMutationError(`Unsupported mutation action: "${normalizedAction}"`);
  }

  // Write atomically back to CSV
  const serialized = serializeCsv(rows);
  await atomicWrite(csvPath, serialized);

  return rows;
}

// Simulator for dropping an enrollment or course and returning CASCADE report
export function simulateCancellationImpact(enrollments: Enrollment[], payload: any) {
  const studentId = payload.student_id || payload.studentId ? String(payload.student_id || payload.studentId).trim() : null;
  const courseCode = payload.course_id || payload.courseId || payload.course_code || payload.courseCode
    ? String(payload.course_id || payload.courseId || payload.course_code || payload.courseCode).trim().toUpperCase()
    : null;

  if (!studentId && !courseCode) {
    throw new CsvMutationError('Either student_id or course_code must be provided for cancellation simulation.');
  }

  // 1. Compile original state
  const originalState = compileState(enrollments);

  // 2. Perform mock removal
  let filteredEnrollments: Enrollment[] = [];
  let description = '';

  if (studentId && courseCode) {
    filteredEnrollments = enrollments.filter(
      (r) => !(r.StudentID === studentId && r.CourseCode === courseCode)
    );
    description = `Simulated dropping Student ${studentId} from Course ${courseCode}.`;
  } else if (courseCode) {
    filteredEnrollments = enrollments.filter((r) => r.CourseCode !== courseCode);
    description = `Simulated canceling Course ${courseCode} entirely for all students.`;
  } else if (studentId) {
    filteredEnrollments = enrollments.filter((r) => r.StudentID !== studentId);
    description = `Simulated withdrawing Student ${studentId} from the university entirely.`;
  }

  // 3. Compile new simulated state
  const simulatedState = compileState(filteredEnrollments);

  // 4. Compare schedule conflicts
  const originalConflictIds = new Set(originalState.scheduleConflicts.map((s) => s.studentId));
  const newConflictIds = new Set(simulatedState.scheduleConflicts.map((s) => s.studentId));

  const resolvedConflicts: string[] = [];
  originalState.scheduleConflicts.forEach((s) => {
    if (!newConflictIds.has(s.studentId)) {
      resolvedConflicts.push(`${s.studentName} (${s.studentId})`);
    }
  });

  // 5. Compare prerequisite violations (the cascade!)
  // Find which students now have new prerequisite violations because their required course was canceled
  const originalViolationsKey = new Set(originalState.prerequisiteViolations.map((v) => `${v.studentId}:${v.courseCode}`));
  const newViolations = simulatedState.prerequisiteViolations.filter(
    (v) => !originalViolationsKey.has(`${v.studentId}:${v.courseCode}`)
  );

  const prerequisiteCascades = newViolations.map((v) => ({
    studentId: v.studentId,
    studentName: v.studentName,
    affectedCourse: v.courseCode,
    brokenPrerequisites: v.missingPrerequisites,
  }));

  // 6. Compare average GPA changes
  const gpaChange = parseFloat((simulatedState.averageGPA - originalState.averageGPA).toFixed(2));

  return {
    description,
    gpaBefore: originalState.averageGPA,
    gpaAfter: simulatedState.averageGPA,
    gpaChange,
    resolvedConflicts,
    prerequisiteCascades,
    activeConflictsCountBefore: originalState.scheduleConflicts.length,
    activeConflictsCountAfter: simulatedState.scheduleConflicts.length,
    prereqViolationsCountBefore: originalState.prerequisiteViolations.length,
    prereqViolationsCountAfter: simulatedState.prerequisiteViolations.length,
  };
}
