import { useState, FormEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BookOpen, Calendar, Users, AlertTriangle, Play, HelpCircle, 
  Sparkles, Check, RefreshCw, Layers, Edit2, CheckCircle2, Award
} from 'lucide-react';
import { AppState, Course } from '../types';

interface CourseManagerProps {
  state: AppState;
  onMutation: (action: string, payload: any) => Promise<void>;
  loading: boolean;
}

export default function CourseManager({ state, onMutation, loading }: CourseManagerProps) {
  const [selectedCourseCode, setSelectedCourseCode] = useState<string>(state.courses[0]?.code || '');
  const [editingSchedule, setEditingSchedule] = useState(false);
  const [newScheduleStr, setNewScheduleStr] = useState('');
  const [updateError, setUpdateError] = useState('');

  // Course Add states
  const [showAddCourse, setShowAddCourse] = useState(false);
  const [addCourseCode, setAddCourseCode] = useState('');
  const [addSchedule, setAddSchedule] = useState('Sat 09:00-11:00');
  const [addPrereqs, setAddPrereqs] = useState('');
  const [addCourseError, setAddCourseError] = useState('');

  const selectedCourse = state.courses.find((c) => c.code === selectedCourseCode) || state.courses[0];

  const [editingCourseCodeState, setEditingCourseCodeState] = useState(false);
  const [newCourseCodeStr, setNewCourseCodeStr] = useState('');
  const [lastSelectedCourseCode, setLastSelectedCourseCode] = useState('');

  if (selectedCourse && selectedCourse.code !== lastSelectedCourseCode) {
    setLastSelectedCourseCode(selectedCourse.code);
    setEditingCourseCodeState(false);
    setEditingSchedule(false);
  }

  const handleUpdateScheduleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setUpdateError('');
    if (!selectedCourse) return;

    try {
      await onMutation('update_course_time', {
        course_id: selectedCourse.code,
        class_time_schedule: newScheduleStr,
      });
      setEditingSchedule(false);
    } catch (err: any) {
      setUpdateError(err.message || 'Failed to update schedule');
    }
  };

  const handleAddCourseSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAddCourseError('');

    if (!addCourseCode) {
      setAddCourseError('Course Code is required.');
      return;
    }

    const payload = {
      course_id: addCourseCode,
      class_time_schedule: addSchedule,
      prerequisite_edges: addPrereqs,
    };

    try {
      await onMutation('add_course', payload);
      setSelectedCourseCode(addCourseCode);
      setShowAddCourse(false);
      // Reset
      setAddCourseCode('');
      setAddSchedule('Sat 09:00-11:00');
      setAddPrereqs('');
    } catch (err: any) {
      setAddCourseError(err.message || 'Failed to add course');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="course-manager-root">
      
      {/* 1. Left Side: Courses List */}
      <div className="lg:col-span-4 flex flex-col bg-white rounded-xl border border-gray-100 p-4 shadow-xs" id="courses-sidebar">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm uppercase tracking-wider">
            <BookOpen className="h-5 w-5 text-gray-500" />
            Courses Index
          </h3>
          <button
            onClick={() => {
              setAddCourseError('');
              setShowAddCourse(true);
            }}
            className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 border border-indigo-100 transition-colors cursor-pointer flex items-center gap-1 text-xs font-semibold"
            id="btn-add-course"
          >
            <PlusIcon className="h-4 w-4" />
            Add Course
          </button>
        </div>

        <div className="flex-1 overflow-y-auto max-h-[480px] space-y-1.5 pr-1" id="courses-scroll-list">
          {state.courses.length === 0 ? (
            <p className="text-xs text-gray-400 italic text-center py-8">No courses found</p>
          ) : (
            state.courses.map((c) => {
              const isSelected = selectedCourse?.code === c.code;
              return (
                <button
                  key={c.code}
                  onClick={() => {
                    setSelectedCourseCode(c.code);
                    setNewScheduleStr(c.schedule);
                    setEditingSchedule(false);
                    setUpdateError('');
                  }}
                  className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between group cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                      : 'bg-gray-50/50 border-gray-100 text-gray-700 hover:bg-gray-50'
                  }`}
                  id={`course-btn-${c.code}`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg font-mono text-xs font-bold shrink-0 ${
                      isSelected ? 'bg-indigo-700 text-white' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {c.code}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold truncate max-w-[140px]">{c.code}</h4>
                      <p className={`text-[10px] font-mono mt-0.5 ${isSelected ? 'text-indigo-200' : 'text-gray-400'}`}>
                        {c.students.length} students enrolled
                      </p>
                    </div>
                  </div>
                  <ChevronRightIcon className={`h-4 w-4 transition-transform group-hover:translate-x-0.5 ${
                    isSelected ? 'text-white' : 'text-gray-300'
                  }`} />
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* 2. Middle: Course Details & Class Updating */}
      <div className="lg:col-span-8 space-y-6" id="course-details-main">
        {selectedCourse ? (
          <motion.div
            key={selectedCourse.code}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-6"
          >
            {/* Header Banner */}
            <div className="bg-gradient-to-r from-gray-900 via-indigo-950 to-gray-900 rounded-xl p-6 text-white shadow-xs" id="course-banner">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center font-mono text-lg font-black">
                    {selectedCourse.code.slice(0, 2)}
                  </div>
                  <div>
                    {editingCourseCodeState ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!newCourseCodeStr.trim()) return;
                          try {
                            await onMutation('update_course_code', {
                              course_id: selectedCourse.code,
                              new_course_id: newCourseCodeStr.trim().toUpperCase(),
                            });
                            setSelectedCourseCode(newCourseCodeStr.trim().toUpperCase());
                            setEditingCourseCodeState(false);
                          } catch (err: any) {
                            alert(err.message || 'Failed to update course ID');
                          }
                        }}
                        className="flex items-center gap-2 animate-fadeIn"
                      >
                        <input
                          type="text"
                          value={newCourseCodeStr}
                          onChange={(e) => setNewCourseCodeStr(e.target.value)}
                          className="bg-white/10 border border-white/20 text-white rounded px-2 py-0.5 text-sm font-bold focus:outline-none focus:border-indigo-400 font-mono uppercase"
                          autoFocus
                        />
                        <button
                          type="submit"
                          className="p-1 rounded bg-emerald-500 hover:bg-emerald-600 text-white cursor-pointer"
                          title="Save Course Code"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCourseCodeState(false)}
                          className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold cursor-pointer"
                          title="Cancel"
                        >
                          X
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold tracking-tight">{selectedCourse.code}</h2>
                        <button
                          onClick={() => {
                            setNewCourseCodeStr(selectedCourse.code);
                            setEditingCourseCodeState(true);
                          }}
                          className="p-1 rounded hover:bg-white/10 text-indigo-200 hover:text-white transition-colors cursor-pointer"
                          title="Edit Course ID"
                        >
                          <Edit2 className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                    <p className="text-xs text-indigo-200 mt-1 flex items-center gap-1.5 font-mono">
                      <Calendar className="h-3.5 w-3.5" />
                      Class Schedule: {selectedCourse.schedule || 'TBA'}
                    </p>
                  </div>
                </div>

                {!editingSchedule ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        setNewScheduleStr(selectedCourse.schedule);
                        setEditingSchedule(true);
                        setUpdateError('');
                      }}
                      className="px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white font-semibold text-xs border border-indigo-400 transition-colors shadow-sm shrink-0 flex items-center gap-1.5 cursor-pointer"
                      id="btn-edit-schedule"
                    >
                      <Edit2 className="h-4 w-4" />
                      Modify Class Time
                    </button>
                    <button
                      onClick={async () => {
                        if (confirm(`Are you sure you want to cancel the course ${selectedCourse.code}? This will unenroll all students.`)) {
                          try {
                            await onMutation('cancel_course', { course_id: selectedCourse.code });
                            // Safely switch to first course or empty string
                            setSelectedCourseCode(state.courses.find((c) => c.code !== selectedCourse.code)?.code || '');
                          } catch (err: any) {
                            alert(err.message || 'Failed to cancel course');
                          }
                        }
                      }}
                      className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs border border-rose-500 transition-colors shadow-sm shrink-0 flex items-center gap-1.5 cursor-pointer"
                      id="btn-cancel-course"
                    >
                      Cancel Course
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleUpdateScheduleSubmit} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newScheduleStr}
                      onChange={(e) => setNewScheduleStr(e.target.value)}
                      placeholder="Sat 09:00-11:00"
                      className="px-3 py-1.5 text-xs rounded-lg border border-white/20 bg-white/10 text-white font-mono placeholder-white/40 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                      id="input-edit-schedule"
                    />
                    <button
                      type="submit"
                      disabled={loading}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-xs transition-colors cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingSchedule(false)}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  </form>
                )}
              </div>

              {updateError && (
                <div className="mt-3 p-2 bg-red-500/20 border border-red-500/30 text-red-200 text-xs rounded-lg flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span className="font-mono">{updateError}</span>
                </div>
              )}
            </div>

            {/* Course Metrics Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" id="course-metrics-row">
              <div className="p-4 bg-white border border-gray-100 rounded-xl shadow-xs">
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">Class Average</span>
                <span className="text-xl font-bold font-mono text-gray-900 mt-1 block">{selectedCourse.averageGrade} / 20</span>
                <span className="text-[9px] text-emerald-600 mt-2 flex items-center gap-0.5">
                  <Award className="h-3 w-3" /> Standard performance
                </span>
              </div>
              <div className="p-4 bg-white border border-gray-100 rounded-xl shadow-xs">
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">Total Enrollment</span>
                <span className="text-xl font-bold font-mono text-gray-900 mt-1 block">{selectedCourse.students.length} students</span>
                <span className="text-[9px] text-gray-400 mt-2 block font-mono">Capacity: Unlimited</span>
              </div>
              <div className="p-4 bg-white border border-gray-100 rounded-xl shadow-xs">
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">Academic Level</span>
                <span className="text-xs font-bold font-mono text-gray-900 mt-1 block uppercase truncate">
                  {selectedCourse.prerequisites.length > 0 
                    ? `Requires: ${selectedCourse.prerequisites.join(', ')}` 
                    : 'Introductory (No Reqs)'}
                </span>
                <span className="text-[9px] text-indigo-500 mt-2 flex items-center gap-0.5">
                  <Layers className="h-3 w-3" /> Stratification depth {selectedCourse.prerequisites.length}
                </span>
              </div>
            </div>

            {/* Enrolled Students Table */}
            <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-xs" id="course-students-table">
              <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-1.5 mb-4">
                <Users className="h-4 w-4 text-gray-500" />
                Enrolled Class Roster
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-gray-100 text-gray-400 font-bold uppercase tracking-wider">
                      <th className="py-2.5 font-mono">ID</th>
                      <th className="py-2.5">Name</th>
                      <th className="py-2.5 text-right font-mono">Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedCourse.students.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-xs text-gray-400 italic">
                          No students are currently enrolled in this course.
                        </td>
                      </tr>
                    ) : (
                      selectedCourse.students.map((s) => (
                        <tr key={s.studentId} className="border-b border-gray-50 last:border-b-0 hover:bg-gray-50/50">
                          <td className="py-2.5 font-mono font-medium text-gray-500">{s.studentId}</td>
                          <td className="py-2.5 font-bold text-gray-800">{s.name}</td>
                          <td className="py-2.5 text-right font-mono font-bold text-indigo-600">{s.grade} / 20</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Graph Coloring Exam Schedule Display */}
            <div className="bg-white border border-gray-100 rounded-xl p-6 shadow-xs space-y-6" id="exam-scheduling-card">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-gray-100 pb-4">
                <div>
                  <h3 className="font-bold text-sm text-gray-900 flex items-center gap-2">
                    <Sparkles className="h-4.5 w-4.5 text-indigo-500 animate-pulse" />
                    {state.coloringAnalysis.isOptimal ? 'Proven Optimal Exam Schedule' : 'Conflict-Free Exam Schedule'}
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    
                  </p>
                </div>
                <div className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded-lg border border-indigo-100 text-xs font-bold font-mono">
                  {state.coloringAnalysis.isOptimal
                    ? `Chromatic Number: ${state.coloringAnalysis.upperBound}`
                    : `Bounds: ${state.coloringAnalysis.lowerBound} ≤ χ(G) ≤ ${state.coloringAnalysis.upperBound}`}
                </div>
              </div>

              {/* Explanatory banner */}
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-150 text-xs text-gray-600 flex gap-3">
                <HelpCircle className="h-5 w-5 text-gray-400 shrink-0 mt-0.5" />
                <div>
                  
                </div>
              </div>

              {/* Slots layout */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="exam-slots-grid">
                {state.examSchedule.map((slot) => (
                  <div key={slot.slotIndex} className="p-4 rounded-xl border border-gray-150 bg-white shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-xs font-bold font-mono uppercase tracking-wider text-gray-400">Exam Slot {slot.slotIndex + 1}</span>
                        <div className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: slot.color }} />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {slot.courses.map((c) => (
                          <span key={c} className="px-3 py-1 bg-gray-50 border border-gray-200 text-xs font-mono font-bold text-gray-700 rounded-lg">
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-gray-50 flex items-center justify-between text-[10px] text-gray-500 font-mono">
                      <span>Schedule:</span>
                      <span className="font-semibold text-gray-800">{slot.timeSlot.split(': ')[1]}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </motion.div>
        ) : (
          <div className="text-center py-16 bg-white rounded-xl border border-gray-100">
            <p className="text-gray-400 text-sm">Select a course to view academic details</p>
          </div>
        )}
      </div>

      {/* 3. Modal: Add New Course */}
      <AnimatePresence>
        {showAddCourse && (
          <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex items-center justify-center z-50 p-4" id="modal-add-course">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-xl border border-gray-100 max-w-md w-full shadow-lg overflow-hidden flex flex-col"
            >
              <div className="bg-gray-900 p-4 text-white flex justify-between items-center">
                <h3 className="font-bold text-sm uppercase tracking-wider flex items-center gap-2">
                  <PlusIcon className="h-4 w-4" />
                  Add New Academic Course
                </h3>
                <button 
                  onClick={() => setShowAddCourse(false)}
                  className="text-gray-400 hover:text-white transition-colors cursor-pointer text-lg font-bold"
                >
                  &times;
                </button>
              </div>

               <form onSubmit={handleAddCourseSubmit} className="p-6 space-y-4 flex-1 overflow-y-auto">
                {addCourseError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span className="font-mono">{addCourseError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Course Code</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ECON-101"
                    value={addCourseCode}
                    onChange={(e) => setAddCourseCode(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-gray-100 focus:outline-none focus:border-indigo-400 font-mono uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Class Schedule</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sat 14:00-16:00"
                    value={addSchedule}
                    onChange={(e) => setAddSchedule(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-gray-100 focus:outline-none focus:border-indigo-400 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Prerequisite Edges (Optional, semicolon separated)</label>
                  <input
                    type="text"
                    placeholder="e.g. CS-101"
                    value={addPrereqs}
                    onChange={(e) => setAddPrereqs(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-gray-100 focus:outline-none focus:border-indigo-400 font-mono uppercase"
                  />
                </div>

                <div className="pt-4 border-t border-gray-100 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddCourse(false)}
                    className="px-4 py-2 rounded-lg border border-gray-100 text-gray-500 hover:bg-gray-50 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs border border-indigo-500 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {loading ? 'Creating...' : 'Create Course'}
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

// Simple custom inline icons to avoid extra import bloat
function PlusIcon(props: any) {
  return (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
    </svg>
  );
}

function ChevronRightIcon(props: any) {
  return (
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
    </svg>
  );
}
