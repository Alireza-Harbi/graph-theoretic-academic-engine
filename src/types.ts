export interface Enrollment {
  StudentID: string;
  Name: string;
  CourseCode: string;
  Grade: string;
  ClassTimeSchedule: string;
  PrerequisiteEdges: string;
}

export interface ClassTime {
  day: string; // 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'
  start: number; // minutes from midnight, e.g., 540 for 09:00
  end: number; // minutes from midnight, e.g., 660 for 11:00
  raw: string;
}

export interface Conflict {
  courseCode1: string;
  courseCode2: string;
  time1: string;
  time2: string;
}

export interface StudentCourse {
  courseCode: string;
  grade: number; // canonical overall grade from 0 to 20
  schedule: string;
  prerequisites: string[];
}

export interface Student {
  id: string;
  name: string;
  courses: StudentCourse[];
  gpa: number;
  hasConflicts: boolean;
  conflicts: Conflict[];
  activityNotes: string;
}

export interface CourseStudent {
  studentId: string;
  name: string;
  grade: number; // canonical overall grade from 0 to 20
}

export interface Course {
  code: string;
  schedule: string;
  prerequisites: string[];
  students: CourseStudent[];
  averageGrade: number;
  meetings: { day: number; start: number; end: number; raw: string }[];
}

export interface ExamSlot {
  slotIndex: number;
  timeSlot: string; // e.g., "Slot 1: Mon 09:00", "Slot 2: Tue 09:00" etc.
  courses: string[];
  color: string; // Hex or CSS color
}

export type ColoringAlgorithm = 'DSATUR-C++';

export interface ColoringAnalysis {
  colors: Record<string, number>;
  algorithm: ColoringAlgorithm;
  clique: string[];
  lowerBound: number;
  upperBound: number;
  isOptimal: boolean;
}

export interface PrerequisiteViolation {
  studentId: string;
  studentName: string;
  courseCode: string;
  missingPrerequisites: string[];
}

export interface ScheduleConflictSummary {
  studentId: string;
  studentName: string;
  conflicts: Conflict[];
}

export interface AppState {
  minimumRooms: number;
  curriculum: { order: string[]; longestPath: number; cycleCourse: string; unknown: string[] };
  students: Student[];
  courses: Course[];
  totalStudents: number;
  totalCourses: number;
  totalEnrollments: number;
  averageGPA: number;
  scheduleConflicts: ScheduleConflictSummary[];
  prerequisiteViolations: PrerequisiteViolation[];
  examSchedule: ExamSlot[];
  coloringAnalysis: ColoringAnalysis;
}

export type Mutation = (action: string, payload: Record<string, unknown>) => Promise<void>;
export interface EditorProps { state: AppState; onMutation: Mutation; loading: boolean }
