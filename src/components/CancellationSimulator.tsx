import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ShieldAlert, HelpCircle, UserX, Trash2, Play, RefreshCw, 
  ArrowRight, CheckCircle2, TrendingDown, AlertTriangle, HelpCircle as HelpIcon 
} from 'lucide-react';
import { AppState } from '../types';

interface CancellationSimulatorProps {
  state: AppState;
}

interface CascadeReport {
  description: string;
  gpaBefore: number;
  gpaAfter: number;
  gpaChange: number;
  resolvedConflicts: string[];
  prerequisiteCascades: {
    studentId: string;
    studentName: string;
    affectedCourse: string;
    brokenPrerequisites: string[];
  }[];
  activeConflictsCountBefore: number;
  activeConflictsCountAfter: number;
  prereqViolationsCountBefore: number;
  prereqViolationsCountAfter: number;
}

export default function CancellationSimulator({ state }: CancellationSimulatorProps) {
  const [cancelType, setCancelType] = useState<'student' | 'course' | 'enrollment'>('enrollment');
  const [studentId, setStudentId] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<CascadeReport | null>(null);
  const [error, setError] = useState('');

  const handleSimulate = async () => {
    setLoading(true);
    setError('');
    setReport(null);

    const payload: any = {};
    if (cancelType === 'student' || cancelType === 'enrollment') {
      payload.student_id = studentId;
    }
    if (cancelType === 'course' || cancelType === 'enrollment') {
      payload.course_id = courseCode;
    }

    try {
      const response = await fetch('/api/engine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'simulate_cancellation',
          payload,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Simulation failed.');
      }
      setReport(data);
    } catch (err: any) {
      setError(err.message || 'Error executing cascade simulation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="cancellation-simulator-root">
      
      {/* Left side: Configuration Panel */}
      <div className="lg:col-span-5 bg-white rounded-xl border border-gray-100 p-6 shadow-xs h-fit space-y-6" id="simulator-config">
        <div>
          <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm uppercase tracking-wider">
            <ShieldAlert className="h-5 w-5 text-indigo-500" />
            Cancellation Sandbox
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            
          </p>
        </div>

        {/* Cancel Type Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider">Analysis Category</label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'enrollment', label: 'Drop Enrollment', icon: Trash2 },
              { id: 'course', label: 'Cancel Course', icon: Trash2 },
              { id: 'student', label: 'Withdraw Student', icon: UserX },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    setCancelType(t.id as any);
                    setReport(null);
                    setError('');
                  }}
                  className={`p-3 rounded-xl border text-center flex flex-col items-center gap-1.5 cursor-pointer transition-all ${
                    cancelType === t.id
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                      : 'bg-gray-50/50 border-gray-100 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="text-[10px] font-bold leading-none">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Input selectors */}
        <div className="space-y-4">
          {(cancelType === 'student' || cancelType === 'enrollment') && (
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider">Target Student</label>
              <select
                value={studentId}
                onChange={(e) => {
                  setStudentId(e.target.value);
                  setReport(null);
                }}
                className="w-full px-3 py-2 text-xs rounded-lg border border-gray-100 bg-white focus:outline-none focus:border-indigo-400 font-mono"
              >
                <option value="">-- Select Student --</option>
                {state.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.id})
                  </option>
                ))}
              </select>
            </div>
          )}

          {(cancelType === 'course' || cancelType === 'enrollment') && (
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider">Target Course</label>
              <select
                value={courseCode}
                onChange={(e) => {
                  setCourseCode(e.target.value);
                  setReport(null);
                }}
                className="w-full px-3 py-2 text-xs rounded-lg border border-gray-100 bg-white focus:outline-none focus:border-indigo-400 font-mono uppercase"
              >
                <option value="">-- Select Course --</option>
                {state.courses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg font-mono">
            {error}
          </div>
        )}

        <button
          onClick={handleSimulate}
          disabled={
            loading ||
            ((cancelType === 'student' || cancelType === 'enrollment') && !studentId) ||
            ((cancelType === 'course' || cancelType === 'enrollment') && !courseCode)
          }
          className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs border border-indigo-500 shadow-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          id="btn-trigger-simulation"
        >
          {loading ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          Compute Impact Cascades
        </button>
      </div>

      {/* Right side: Simulation Results Report */}
      <div className="lg:col-span-7 bg-white rounded-xl border border-gray-100 p-6 shadow-xs flex flex-col justify-between" id="simulator-results">
        <AnimatePresence mode="wait">
          {report ? (
            <motion.div
              key="report"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-6"
              id="impact-report-body"
            >
              {/* Header banner */}
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-900">
                <h4 className="text-xs font-bold uppercase tracking-wider">Simulation Complete</h4>
                <p className="text-xs font-mono mt-1 text-indigo-700">{report.description}</p>
              </div>

              {/* High level metrics changes */}
              <div className="grid grid-cols-3 gap-4">
                <div className="p-3 rounded-xl border border-gray-100 bg-gray-50/50">
                  <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">Average GPA Shift</span>
                  <span className="text-sm font-bold font-mono text-gray-900 mt-1 flex items-center gap-1">
                    {report.gpaBefore} <ArrowRight className="h-3.5 w-3.5 text-gray-400" /> {report.gpaAfter}
                  </span>
                  <span className={`text-[10px] font-semibold font-mono mt-1 block ${
                    report.gpaChange > 0 ? 'text-emerald-600' : report.gpaChange < 0 ? 'text-red-600' : 'text-gray-400'
                  }`}>
                    {report.gpaChange > 0 ? `+${report.gpaChange}` : report.gpaChange}
                  </span>
                </div>

                <div className="p-3 rounded-xl border border-gray-100 bg-gray-50/50">
                  <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">Schedule Conflicts</span>
                  <span className="text-sm font-bold font-mono text-gray-900 mt-1 flex items-center gap-1">
                    {report.activeConflictsCountBefore} <ArrowRight className="h-3.5 w-3.5 text-gray-400" /> {report.activeConflictsCountAfter}
                  </span>
                  {report.resolvedConflicts.length > 0 && (
                    <span className="text-[9px] text-emerald-600 font-bold mt-1 block uppercase">
                      {report.resolvedConflicts.length} Solved!
                    </span>
                  )}
                </div>

                <div className="p-3 rounded-xl border border-gray-100 bg-gray-50/50">
                  <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">Prereq Violations</span>
                  <span className="text-sm font-bold font-mono text-gray-900 mt-1 flex items-center gap-1">
                    {report.prereqViolationsCountBefore} <ArrowRight className="h-3.5 w-3.5 text-gray-400" /> {report.prereqViolationsCountAfter}
                  </span>
                  <span className={`text-[9px] font-bold mt-1 block uppercase ${
                    report.prerequisiteCascades.length > 0 ? 'text-rose-600 animate-pulse' : 'text-emerald-600'
                  }`}>
                    {report.prerequisiteCascades.length > 0 ? `+${report.prerequisiteCascades.length} Cascading Failure` : 'No Cascading failures'}
                  </span>
                </div>
              </div>

              {/* Cascade Prerequisite Violations detailed report */}
              {report.prerequisiteCascades.length > 0 && (
                <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-red-900 space-y-3" id="broken-chains-container">
                  <h4 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1">
                    <AlertTriangle className="h-4 w-4 text-red-500 animate-bounce" />
                    Cascading Prerequisite Violations (Broken Chains)
                  </h4>
                  <div className="max-h-[180px] overflow-y-auto space-y-2 pr-1 font-mono text-[11px]" id="cascade-scroll-list">
                    {report.prerequisiteCascades.map((cascade, idx) => (
                      <div key={idx} className="p-2.5 rounded-lg border border-red-200/50 bg-white text-red-950">
                        <p className="font-bold">Student: {cascade.studentName} ({cascade.studentId})</p>
                        <p className="mt-1">
                          Enrolled in <span className="font-black text-indigo-600">{cascade.affectedCourse}</span>, but missing prerequisite: <span className="font-bold text-red-600">{cascade.brokenPrerequisites.join(', ')}</span>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Resolved Conflicts report */}
              {report.resolvedConflicts.length > 0 && (
                <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 space-y-2" id="resolved-conflicts-container">
                  <h4 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    Resolved Schedule Conflicts
                  </h4>
                  <ul className="text-[11px] font-mono list-disc list-inside text-emerald-950 space-y-0.5">
                    {report.resolvedConflicts.map((student, idx) => (
                      <li key={idx}>{student}</li>
                    ))}
                  </ul>
                </div>
              )}

              {report.prerequisiteCascades.length === 0 && report.resolvedConflicts.length === 0 && (
                <div className="text-center py-8 text-gray-400 text-xs italic font-mono">
                  Simulation complete. Zero cascading prerequisite breakages or schedule conflict resolutions occurred.
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="placeholder"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-20 text-gray-400 flex flex-col items-center justify-center space-y-3 flex-1"
              id="impact-report-placeholder"
            >
              <HelpIcon className="h-10 w-10 text-gray-300" />
              <div className="max-w-xs text-center">
                <p className="font-bold text-gray-700 text-xs uppercase tracking-wider">Awaiting Sandbox Execution</p>
                <p className="text-[11px] mt-1 leading-normal text-gray-500">
                  Select simulation variables on the left configuration panel and trigger the topological cascade solver to visualize outcomes.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

    </div>
  );
}
