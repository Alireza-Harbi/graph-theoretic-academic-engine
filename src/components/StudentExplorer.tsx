import { useState, FormEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, Plus, BookOpen, GraduationCap, AlertCircle, 
  ChevronRight, Calendar, Sparkles, Check, CheckCircle2, UserPlus,
  FileText, Edit3
} from 'lucide-react';
import { AppState, Student, StudentCourse } from '../types';
import WeeklyCalendar from './WeeklyCalendar';
import PrerequisiteGraph from './PrerequisiteGraph';

interface StudentExplorerProps {
  state: AppState;
  onMutation: (action: string, payload: any) => Promise<void>;
  loading: boolean;
}

export default function StudentExplorer({ state, onMutation, loading }: StudentExplorerProps) {
  const [selectedId, setSelectedId] = useState<string>(state.students[0]?.id || '');
  const [search, setSearch] = useState('');
  
  // Modals / Form States
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [showEnrollCourse, setShowEnrollCourse] = useState(false);
  const [formError, setFormError] = useState('');

  // Form Fields - New Student
  const [newStudentId, setNewStudentId] = useState('');
  const [newStudentName, setNewStudentName] = useState('');
  const [initialCourse, setInitialCourse] = useState('');
  const [initialGrade, setInitialGrade] = useState('15');

  // Form Fields - Enroll Course
  const [enrollCourseCode, setEnrollCourseCode] = useState('');
  const [enrollGrade, setEnrollGrade] = useState('15');

  const selectedStudent = state.students.find((s) => s.id === selectedId) || state.students[0];

  // Grade & Name & Notes Editing States
  const [editingName, setEditingName] = useState(false);
  const [newNameStr, setNewNameStr] = useState('');
  const [editingStudentId, setEditingStudentId] = useState(false);
  const [newStudentIdStr, setNewStudentIdStr] = useState('');
  const [editingCourseCode, setEditingCourseCode] = useState<string | null>(null);
  const [editMidterm, setEditMidterm] = useState('0');
  const [editFinal, setEditFinal] = useState('0');

  // Synchronize notes and editing states when student changes
  const [lastSelectedStudentId, setLastSelectedStudentId] = useState('');
  const [notesText, setNotesText] = useState('');
  const [isSavingNotes, setIsSavingNotes] = useState(false);

  if (selectedStudent && selectedStudent.id !== lastSelectedStudentId) {
    setLastSelectedStudentId(selectedStudent.id);
    setNotesText(selectedStudent.activityNotes || '');
    setEditingName(false);
    setEditingStudentId(false);
    setEditingCourseCode(null);
  }

  const handleSaveNotes = async (studentId: string, text: string) => {
    setIsSavingNotes(true);
    try {
      await onMutation('update_student_notes', {
        student_id: studentId,
        notes: text,
      });
    } catch (err: any) {
      alert(err.message || 'Failed to save notes');
    } finally {
      setIsSavingNotes(false);
    }
  };

  // Filtered Students list
  const filteredStudents = state.students.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.id.includes(search)
  );

  // Available unique course codes from global courses
  const allCourseCodes = state.courses.map((c) => c.code);

  const handleAddStudentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!newStudentId || !newStudentName || !initialCourse) {
      setFormError('Student ID, Name, and initial Course enrollment are required.');
      return;
    }

    const payload = {
      student_id: newStudentId,
      student_name: newStudentName,
      courses: [
        {
          course_id: initialCourse,
          grade: parseFloat(initialGrade),
        }
      ]
    };

    try {
      await onMutation('add_student', payload);
      setSelectedId(newStudentId);
      setShowAddStudent(false);
      // Reset
      setNewStudentId('');
      setNewStudentName('');
      setInitialCourse('');
      setInitialGrade('15');
    } catch (err: any) {
      setFormError(err.message || 'Failed to add student');
    }
  };

  const handleEnrollCourseSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!selectedStudent) return;
    if (!enrollCourseCode) {
      setFormError('Please select a course to enroll.');
      return;
    }

    // Strict prerequisite verification on client-side
    const matchedCourse = state.courses.find(
      (c) => c.code.trim().toUpperCase() === enrollCourseCode.trim().toUpperCase()
    );
    if (matchedCourse && matchedCourse.prerequisites && matchedCourse.prerequisites.length > 0) {
      const enrolledCodes = selectedStudent.courses.map((c) => c.courseCode.trim().toUpperCase());
      const enrolledSet = new Set(enrolledCodes);
      const missing = matchedCourse.prerequisites.filter((p) => !enrolledSet.has(p.trim().toUpperCase()));

      if (missing.length > 0) {
        setFormError(
          `Prerequisite Violation: Student is missing required prerequisite course(s): ${missing.join(', ')}. Enrollment is forbidden.`
        );
        return;
      }
    }

    const payload = {
      student_id: selectedStudent.id,
      course_id: enrollCourseCode,
      grade: parseFloat(enrollGrade),
    };

    try {
      await onMutation('enroll_student', payload);
      setShowEnrollCourse(false);
      // Reset
      setEnrollCourseCode('');
      setEnrollGrade('15');
    } catch (err: any) {
      setFormError(err.message || 'Failed to enroll student');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="student-explorer-root">
      
      {/* 1. Left Side: Students List */}
      <div className="lg:col-span-4 flex flex-col bg-white rounded-xl border border-gray-100 p-4 shadow-xs" id="students-sidebar">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm uppercase tracking-wider">
            <GraduationCap className="h-5 w-5 text-gray-500" />
            Students Directory
          </h3>
          <button
            onClick={() => {
              setFormError('');
              setShowAddStudent(true);
            }}
            className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 border border-indigo-100 transition-colors cursor-pointer flex items-center gap-1 text-xs font-semibold"
            id="btn-add-student"
          >
            <UserPlus className="h-4 w-4" />
            Add Student
          </button>
        </div>

        {/* Search */}
        <div className="relative mb-3">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search name or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-gray-100 focus:outline-none focus:border-indigo-400 font-mono"
            id="student-search-input"
          />
        </div>

        {/* Students list */}
        <div className="flex-1 overflow-y-auto max-h-[480px] space-y-1.5 pr-1" id="students-scroll-list">
          {filteredStudents.length === 0 ? (
            <p className="text-xs text-gray-400 italic text-center py-8">No students found</p>
          ) : (
            filteredStudents.map((s) => {
              const isSelected = selectedStudent?.id === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => setSelectedId(s.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between group cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                      : 'bg-gray-50/50 border-gray-100 text-gray-700 hover:bg-gray-50'
                  }`}
                  id={`student-btn-${s.id}`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg font-mono text-xs font-bold shrink-0 ${
                      isSelected ? 'bg-indigo-700 text-white' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {s.id}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold truncate max-w-[140px]">{s.name}</h4>
                      <p className={`text-[10px] font-mono mt-0.5 ${isSelected ? 'text-indigo-200' : 'text-gray-400'}`}>
                        {s.courses.length} courses • GPA {s.gpa}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {s.hasConflicts && (
                      <span className={`h-2 w-2 rounded-full bg-amber-400 animate-ping shrink-0`} title="Conflict detected" />
                    )}
                    <ChevronRight className={`h-4 w-4 transition-transform group-hover:translate-x-0.5 ${
                      isSelected ? 'text-white' : 'text-gray-300'
                    }`} />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* 2. Right Side: Student details */}
      <div className="lg:col-span-8 space-y-6" id="student-details-main">
        {selectedStudent ? (
          <motion.div
            key={selectedStudent.id}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-6"
          >
            {/* Header Banner */}
            <div className="bg-gradient-to-r from-gray-900 via-indigo-950 to-gray-900 rounded-xl p-6 text-white shadow-xs relative overflow-hidden" id="student-banner">
              <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center font-mono text-xl font-black">
                    {selectedStudent.name.charAt(0)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      {editingName ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!newNameStr.trim()) return;
                            try {
                              await onMutation('update_student_name', {
                                student_id: selectedStudent.id,
                                name: newNameStr,
                              });
                              setEditingName(false);
                            } catch (err: any) {
                              alert(err.message || 'Failed to update student name');
                            }
                          }}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={newNameStr}
                            onChange={(e) => setNewNameStr(e.target.value)}
                            className="bg-white/10 border border-white/20 text-white rounded px-2 py-0.5 text-xs font-bold focus:outline-none focus:border-indigo-400"
                            autoFocus
                          />
                          <button
                            type="submit"
                            className="p-1 rounded bg-emerald-500 hover:bg-emerald-600 text-white cursor-pointer"
                            title="Save Name"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingName(false)}
                            className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold cursor-pointer"
                            title="Cancel"
                          >
                            X
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center gap-2">
                          <h2 className="text-lg font-bold tracking-tight">{selectedStudent.name}</h2>
                          <button
                            onClick={() => {
                              setNewNameStr(selectedStudent.name);
                              setEditingName(true);
                            }}
                            className="p-1 rounded hover:bg-white/10 text-indigo-200 hover:text-white transition-colors cursor-pointer"
                            title="Edit Name"
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                      {editingStudentId ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!newStudentIdStr.trim()) return;
                            try {
                              await onMutation('update_student_id', {
                                student_id: selectedStudent.id,
                                new_student_id: newStudentIdStr.trim(),
                              });
                              setEditingStudentId(false);
                            } catch (err: any) {
                              alert(err.message || 'Failed to update student ID');
                            }
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <span className="text-[10px] font-mono text-white/70">ID:</span>
                          <input
                            type="text"
                            value={newStudentIdStr}
                            onChange={(e) => setNewStudentIdStr(e.target.value)}
                            className="bg-white/10 border border-white/20 text-white rounded px-1.5 py-0.5 text-[10px] font-mono w-24 focus:outline-none focus:border-indigo-400"
                            autoFocus
                          />
                          <button
                            type="submit"
                            className="p-0.5 rounded bg-emerald-500 hover:bg-emerald-600 text-white cursor-pointer"
                            title="Save ID"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingStudentId(false)}
                            className="px-1 rounded bg-white/10 hover:bg-white/20 text-white text-[9px] font-bold cursor-pointer"
                            title="Cancel"
                          >
                            X
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono bg-white/15 px-2 py-0.5 rounded-full uppercase">
                            ID: {selectedStudent.id}
                          </span>
                          <button
                            onClick={() => {
                              setNewStudentIdStr(selectedStudent.id);
                              setEditingStudentId(true);
                            }}
                            className="p-1 rounded hover:bg-white/10 text-indigo-200 hover:text-white transition-colors cursor-pointer"
                            title="Edit Student ID"
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-indigo-200 mt-1 flex items-center gap-1.5 font-mono">
                      <GraduationCap className="h-3.5 w-3.5" />
                      Cumulative GPA: {selectedStudent.gpa} / 20
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setFormError('');
                    setShowEnrollCourse(true);
                  }}
                  className="px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white font-semibold text-xs border border-indigo-400 transition-colors shadow-sm shrink-0 flex items-center gap-1.5 cursor-pointer"
                  id="btn-enroll-course"
                >
                  <Plus className="h-4 w-4" />
                  Enroll in New Course
                </button>
              </div>
            </div>

            {/* Conflicts Warnings */}
            {selectedStudent.hasConflicts && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3" id="conflicts-warning-box">
                <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold">Schedule Overlap Alert</h4>
                  <ul className="text-[11px] mt-1 space-y-1 list-disc list-inside text-amber-800 font-mono">
                    {selectedStudent.conflicts.map((c, idx) => (
                      <li key={idx}>
                        <strong>{c.courseCode1}</strong> and <strong>{c.courseCode2}</strong> overlap on {c.time1.split(' ')[0]} ({c.time1.split(' ')[1]} vs {c.time2.split(' ')[1]})
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Class lists */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4" id="student-courses-grid">
              {selectedStudent.courses.map((c) => (
                <div key={c.courseCode} className="bg-white border border-gray-100 rounded-xl p-4 flex flex-col justify-between hover:shadow-xs transition-shadow">
                  <div>
                    <div className="flex justify-between items-start">
                      <h4 className="text-xs font-bold font-mono text-gray-900">{c.courseCode}</h4>
                      <span className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded-full ${
                        c.grade >= 15 ? 'bg-emerald-50 text-emerald-700' : c.grade >= 10 ? 'bg-blue-50 text-blue-700' : 'bg-rose-50 text-rose-700'
                      }`} title="Course Average">
                        Avg: {c.grade} / 20
                      </span>
                    </div>

                    <div className="mt-3 space-y-1 bg-gray-50/70 rounded-lg p-2.5 border border-gray-50/50">
                      <div className="flex justify-between text-[10px]">
                        <span className="text-gray-500 font-semibold">Midterm Exam:</span>
                        <span className="font-mono font-bold text-gray-800">{c.midterm ?? 0} / 20</span>
                      </div>
                      <div className="flex justify-between text-[10px]">
                        <span className="text-gray-500 font-semibold">Final Exam:</span>
                        <span className="font-mono font-bold text-gray-800">{c.finalGrade ?? 0} / 20</span>
                      </div>
                    </div>

                    <p className="text-[10px] text-gray-400 mt-2 font-mono flex items-center gap-1">
                      <Calendar className="h-3 w-3 shrink-0" />
                      {c.schedule || 'TBA'}
                    </p>
                  </div>
                  
                  {editingCourseCode === c.courseCode ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const mid = parseFloat(editMidterm) || 0;
                        const fin = parseFloat(editFinal) || 0;
                        if (mid < 0 || mid > 20 || fin < 0 || fin > 20) {
                          alert('Scores must be between 0 and 20.');
                          return;
                        }
                        try {
                          await onMutation('update_student_grades', {
                            student_id: selectedStudent.id,
                            course_id: c.courseCode,
                            midterm: mid,
                            finalGrade: fin,
                          });
                          setEditingCourseCode(null);
                        } catch (err: any) {
                          alert(err.message || 'Failed to update grades');
                        }
                      }}
                      className="mt-3 pt-3 border-t border-gray-100 space-y-2"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[8px] font-bold text-gray-400 uppercase">Midterm</label>
                          <input
                            type="number"
                            min="0"
                            max="20"
                            step="0.1"
                            value={editMidterm}
                            onChange={(e) => setEditMidterm(e.target.value)}
                            className="w-full px-2 py-1 text-[10px] border border-gray-200 rounded focus:outline-none focus:border-indigo-400 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[8px] font-bold text-gray-400 uppercase">Final</label>
                          <input
                            type="number"
                            min="0"
                            max="20"
                            step="0.1"
                            value={editFinal}
                            onChange={(e) => setEditFinal(e.target.value)}
                            className="w-full px-2 py-1 text-[10px] border border-gray-200 rounded focus:outline-none focus:border-indigo-400 font-mono"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingCourseCode(null)}
                          className="px-2 py-0.5 text-[9px] font-bold text-gray-500 hover:bg-gray-100 rounded cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-2 py-0.5 text-[9px] font-bold text-white bg-indigo-500 hover:bg-indigo-600 rounded cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setEditMidterm(String(c.midterm ?? 0));
                            setEditFinal(String(c.finalGrade ?? 0));
                            setEditingCourseCode(c.courseCode);
                          }}
                          className="text-[10px] text-indigo-600 hover:text-indigo-700 font-bold hover:underline cursor-pointer"
                        >
                          Edit Scores
                        </button>
                        <button
                          onClick={async () => {
                            if (confirm(`Are you sure you want to drop course ${c.courseCode} for student ${selectedStudent.name}?`)) {
                              try {
                                await onMutation('drop_enrollment', {
                                  student_id: selectedStudent.id,
                                  course_id: c.courseCode,
                                });
                              } catch (err: any) {
                                alert(err.message || 'Failed to drop course');
                              }
                            }
                          }}
                          className="text-[10px] text-red-600 hover:text-red-700 font-bold hover:underline cursor-pointer"
                        >
                          Drop
                        </button>
                      </div>
                      <span className="text-[8px] font-mono text-gray-400 truncate max-w-[100px]">
                        {c.prerequisites.length > 0 ? `Req: ${c.prerequisites.join(',')}` : 'No reqs'}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Professor's Private Activity Notes Card */}
            <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-xs" id="professor-notes-card">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-100">
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-indigo-500" />
                  Confidential Activity Journal (Private Notes)
                </h4>
                {isSavingNotes && <span className="text-[10px] text-indigo-600 animate-pulse font-mono">Auto-saving...</span>}
              </div>
              <textarea
                value={notesText}
                onChange={(e) => {
                  setNotesText(e.target.value);
                }}
                placeholder="Write notes about student's participation, discrete math proof contributions, questions asked in class, or general status... Note is saved per student profile."
                className="w-full h-24 p-3 text-xs bg-gray-50 rounded-lg border border-gray-100 focus:outline-none focus:border-indigo-400 font-sans resize-none placeholder-gray-400"
              />
              <div className="flex items-center justify-between mt-2">
                <span className="text-[10px] text-gray-400 italic">
                  Changes are auto-saved locally in the workspace notes.
                </span>
                <button
                  onClick={() => handleSaveNotes(selectedStudent.id, notesText)}
                  className="px-3 py-1 rounded bg-indigo-500 hover:bg-indigo-600 text-white text-[10px] font-semibold cursor-pointer shadow-xs transition-colors"
                >
                  Save Notes
                </button>
              </div>
            </div>

            {/* Calendar & Prerequisite Visualizations */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6" id="visualizations-container">
              <WeeklyCalendar 
                courses={selectedStudent.courses} 
                conflicts={selectedStudent.conflicts} 
              />
              <PrerequisiteGraph
                studentName={selectedStudent.name}
                studentCourses={selectedStudent.courses}
                allCoursesList={state.courses}
              />
            </div>

          </motion.div>
        ) : (
          <div className="text-center py-16 bg-white rounded-xl border border-gray-100">
            <p className="text-gray-400 text-sm">Select a student from the directory to begin</p>
          </div>
        )}
      </div>

      {/* 3. Modal: Add New Student */}
      <AnimatePresence>
        {showAddStudent && (
          <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex items-center justify-center z-50 p-4" id="modal-add-student">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl border border-gray-100 max-w-md w-full shadow-lg overflow-hidden flex flex-col"
            >
              <div className="bg-gray-900 p-4 text-white flex justify-between items-center">
                <h3 className="font-bold text-sm uppercase tracking-wider flex items-center gap-2">
                  <UserPlus className="h-4 w-4" />
                  Add New Student Profile
                </h3>
                <button 
                  onClick={() => setShowAddStudent(false)}
                  className="text-gray-400 hover:text-white transition-colors cursor-pointer text-lg font-bold"
                >
                  &times;
                </button>
              </div>

              <form onSubmit={handleAddStudentSubmit} className="p-6 space-y-4 flex-1 overflow-y-auto">
                {formError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span className="font-mono">{formError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Student ID (5-7 Digits)</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 1234567"
                    value={newStudentId}
                    onChange={(e) => setNewStudentId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-gray-100 focus:outline-none focus:border-indigo-400 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Marie Curie"
                    value={newStudentName}
                    onChange={(e) => setNewStudentName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-gray-100 focus:outline-none focus:border-indigo-400"
                  />
                </div>

                <div className="p-4 bg-gray-50 border border-gray-100 rounded-xl space-y-3">
                  <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1">
                    <BookOpen className="h-3.5 w-3.5 text-gray-500" />
                    Initial Course Enrollment
                  </h4>

                  <div>
                    <label className="block text-[10px] font-semibold text-gray-500 mb-1">Course Code</label>
                    <input
                       type="text"
                      required
                      placeholder="e.g. CS-101"
                      value={initialCourse}
                      onChange={(e) => setInitialCourse(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-gray-100 focus:outline-none focus:border-indigo-400 font-mono uppercase"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-gray-500 mb-1">Grade (0-20)</label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      step="0.1"
                      required
                      value={initialGrade}
                      onChange={(e) => setInitialGrade(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-gray-100 focus:outline-none focus:border-indigo-400 font-mono"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-100 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddStudent(false)}
                    className="px-4 py-2 rounded-lg border border-gray-100 text-gray-500 hover:bg-gray-50 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs border border-indigo-500 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {loading ? 'Creating...' : 'Create Student'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 4. Modal: Enroll in New Course */}
      <AnimatePresence>
        {showEnrollCourse && (
          <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex items-center justify-center z-50 p-4" id="modal-enroll-course">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl border border-gray-100 max-w-md w-full shadow-lg overflow-hidden flex flex-col"
            >
              <div className="bg-gray-900 p-4 text-white flex justify-between items-center">
                <h3 className="font-bold text-sm uppercase tracking-wider flex items-center gap-2">
                  <Plus className="h-4 w-4" />
                  Enroll {selectedStudent?.name} in Course
                </h3>
                <button 
                  onClick={() => setShowEnrollCourse(false)}
                  className="text-gray-400 hover:text-white transition-colors cursor-pointer text-lg font-bold"
                >
                  &times;
                </button>
              </div>
              <form onSubmit={handleEnrollCourseSubmit} className="p-6 space-y-4 flex-1">
                {formError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span className="font-mono">{formError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Select or Enter Course Code</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. MATH-205"
                    value={enrollCourseCode}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEnrollCourseCode(val);
                    }}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-gray-100 focus:outline-none focus:border-indigo-400 font-mono uppercase"
                  />
                  <div className="flex flex-wrap gap-1 mt-2">
                    {state.courses.map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => {
                          setEnrollCourseCode(c.code);
                        }}
                        className={`text-[9px] font-mono px-2 py-0.5 rounded-full border cursor-pointer ${
                          enrollCourseCode === c.code 
                            ? 'bg-indigo-600 border-indigo-600 text-white' 
                            : 'bg-gray-50 border-gray-100 text-gray-500 hover:bg-gray-100'
                        }`}
                      >
                        {c.code}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Grade (0-20)</label>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    step="0.1"
                    required
                    value={enrollGrade}
                    onChange={(e) => setEnrollGrade(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-gray-100 focus:outline-none focus:border-indigo-400 font-mono"
                  />
                </div>

                <div className="pt-4 border-t border-gray-100 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEnrollCourse(false)}
                    className="px-4 py-2 rounded-lg border border-gray-100 text-gray-500 hover:bg-gray-50 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs border border-indigo-500 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {loading ? 'Enrolling...' : 'Enroll Student'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
