import { useState, useEffect } from 'react';
import ChromaticTab from "./components/ChromaticTab";
import { motion, AnimatePresence } from 'motion/react';
import { AppState } from './types';
import DashboardOverview from './components/DashboardOverview';
import ChromaticProof from './components/ChromaticProof';
import StudentExplorer from './components/StudentExplorer';
import CourseManager from './components/CourseManager';
import CancellationSimulator from './components/CancellationSimulator';
import ConflictGraph from './components/ConflictGraph';

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [state, setState] = useState<AppState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchState = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/engine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'get_state' }),
      });
      
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${response.status}`);
      }
      
      const data = await response.json();
      setState(data);
      setError('');
    } catch (err: any) {
      setError(err.message || 'Failed to fetch engine state');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchState();
  }, []);

  const handleMutation = async (action: string, payload: any) => {
    try {
      setLoading(true);
      const response = await fetch('/api/engine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, payload }),
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Mutation failed: ${response.status}`);
      }
      const newState = await response.json();
      setState(newState);
      setError('');
    } catch (err: any) {
      setError(err.message || 'Mutation failed');
    } finally {
      setLoading(false);
    }
  };

  const getTitle = () => {
    switch (activeTab) {
      case 'overview': return 'Dashboard';
      case 'students': return 'Student Directory';
      case 'courses': return 'Course Manager';
      case 'simulator': return 'Impact Analysis';
      case 'chromatic': return 'Chromatic Solver';
      default: return 'Dashboard';
    }
  };

  const getLabel = () => {
    switch (activeTab) {
      case 'overview': return '[ Module 01 ]';
      case 'students': return '[ Module 02 ]';
      case 'courses': return '[ Module 03 ]';
      case 'simulator': return '[ Module 04 ]';
      case 'chromatic': return '[ Module 05 ]';
      default: return '[ Module 01 ]';
    }
  };

  return (
    <>
        <nav className="top-bar">
            <div className="brand-text">Chromatic University</div>
            <div className="nav-links">
                <button className={activeTab === 'overview' ? 'active' : ''} onClick={() => setActiveTab('overview')}>Dashboard</button>
                <button className={activeTab === 'students' ? 'active' : ''} onClick={() => setActiveTab('students')}>Students</button>
                <button className={activeTab === 'courses' ? 'active' : ''} onClick={() => setActiveTab('courses')}>Courses</button>
                <button className={activeTab === 'simulator' ? 'active' : ''} onClick={() => setActiveTab('simulator')}>Impact Analysis</button>
                <button className={activeTab === 'chromatic' ? 'active' : ''} onClick={() => setActiveTab('chromatic')}>Chromatic Solver</button>
            </div>
        </nav>

        <div className={activeTab === 'chromatic' || activeTab === 'overview' ? 'app-container' : 'app-container-full'}>
            <main>
                <span className="label">{getLabel()}</span>
                <h1>{getTitle()}</h1>
                
                {error && (
                    <div className="highlight-box" style={{ borderColor: '#FF4444', backgroundColor: '#FFF0F0', color: '#FF4444' }}>
                        <span className="label" style={{ color: '#FF4444' }}>ADMINISTRATIVE ERROR DETECTED</span>
                        <p className="body-text" style={{ color: '#FF4444' }}>{error}</p>
                        <button onClick={() => setError('')} style={{ background: 'none', border: 'none', color: '#FF4444', cursor: 'pointer', fontFamily: 'var(--font-mono)', marginTop: '1rem', fontSize: '0.6rem' }}>[ DISMISS ]</button>
                    </div>
                )}

                {loading && !state && (
                    <div style={{ padding: '32px', textAlign: 'center' }}>
                        <span className="label">INITIALIZING ENGINE // PLEASE WAIT...</span>
                    </div>
                )}

                {state && (
                    <div className="content-area">
                        {activeTab === 'overview' && (
                            <>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '2rem', marginBottom: '3rem' }}>
                                    <div>
                                        <span className="label">Total Students</span>
                                        <div style={{ fontFamily: 'var(--font-display)', fontSize: '3rem', lineHeight: 1 }}>{state.totalStudents}</div>
                                    </div>
                                    <div>
                                        <span className="label">Schedule Conflicts</span>
                                        <div style={{ fontFamily: 'var(--font-display)', fontSize: '3rem', lineHeight: 1, color: state.scheduleConflicts.length > 0 ? '#FF4444' : 'inherit' }}>{state.scheduleConflicts.length}</div>
                                    </div>
                                    <div>
                                        <span className="label">Prereq Violations</span>
                                        <div style={{ fontFamily: 'var(--font-display)', fontSize: '3rem', lineHeight: 1, color: state.prerequisiteViolations.length > 0 ? '#FF4444' : 'inherit' }}>{state.prerequisiteViolations.length}</div>
                                    </div>
                                </div>
                                
                                <div className="table-container">
                                    <h3 style={{ fontStyle: 'italic' }}>Recent Conflict Logs</h3>
                                    {state.scheduleConflicts.length === 0 ? (
                                        <p className="body-text">All student course schedules are perfectly aligned with zero conflicts.</p>
                                    ) : (
                                        <table>
                                            <thead>
                                                <tr>
                                                    <th>Order</th>
                                                    <th>Student ID</th>
                                                    <th>Name</th>
                                                    <th>Conflicts</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {state.scheduleConflicts.map((sc, i) => (
                                                    <tr key={i}>
                                                        <td>#{String(i + 1).padStart(2, '0')}</td>
                                                        <td style={{fontFamily: 'var(--font-mono)'}}>{sc.studentId}</td>
                                                        <td style={{fontFamily: 'var(--font-sans)'}}>{sc.studentName}</td>
                                                        <td style={{color: '#FF4444'}}>{sc.conflicts.length} Overlapping slots</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                                
                                <div className="table-container" style={{ marginTop: '2rem' }}>
                                    <h3 style={{ fontStyle: 'italic', color: 'var(--color-accent)' }}>Prerequisite Violations</h3>
                                    {state.prerequisiteViolations.length === 0 ? (
                                        <p className="body-text">All course prerequisites are strictly met.</p>
                                    ) : (
                                        <table>
                                            <thead>
                                                <tr>
                                                    <th>Student ID</th>
                                                    <th>Name</th>
                                                    <th>Enrolled Course</th>
                                                    <th>Missing Prerequisites</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {state.prerequisiteViolations.map((pv, i) => (
                                                    <tr key={i}>
                                                        <td style={{fontFamily: 'var(--font-mono)'}}>{pv.studentId}</td>
                                                        <td style={{fontFamily: 'var(--font-sans)'}}>{pv.studentName}</td>
                                                        <td style={{fontFamily: 'var(--font-mono)'}}>{pv.courseCode}</td>
                                                        <td style={{color: '#EF4444'}}>Missing: {pv.missingPrerequisites.join(', ')}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            </>
                        )}
                        {activeTab === 'students' && (
                            <StudentExplorer state={state} onMutation={handleMutation} loading={loading} />
                        )}
                        {activeTab === 'courses' && (
                            <CourseManager state={state} onMutation={handleMutation} loading={loading} />
                        )}
                        {activeTab === 'simulator' && (
                            <CancellationSimulator state={state} />
                        )}
                        {activeTab === 'chromatic' && (
                            <>
                                
                                <ChromaticTab state={state} />
                            </>
                        )}
                    </div>
                )}
            </main>

            {(activeTab === 'chromatic' || activeTab === 'overview') && (
                <aside className="sidebar">
                    {activeTab === 'chromatic' && state && (
                        <>
                            <div className="diagnostic-card">
                                <span className="label">Diagnostics</span>
                                <h3>Valid Coloring Verified</h3>
                                <p className="body-text">No two adjacent course vertices share the same color, so the displayed schedule has no dual-enrollment conflicts.</p>
                                <div className="highlight-box">
                                    <p className="body-text" style={{ color: 'var(--ink)' }}>
                                        {state.coloringAnalysis.isOptimal ? (
                                            <>Optimality proven: <strong>χ(G) = {state.coloringAnalysis.upperBound}</strong>.</>
                                        ) : (
                                            <>Current bound: <strong>{state.coloringAnalysis.lowerBound} ≤ χ(G) ≤ {state.coloringAnalysis.upperBound}</strong>.</>
                                        )}
                                    </p>
                                </div>
                            </div>
                            <div className="diagnostic-card">
                                <span className="label">Mathematical Proof</span>
                                <h3>Graph Theory Formulation</h3>
                                <p className="body-text">
                                    By scheduling exams under this graph-theoretic coloring scheme, no student is ever scheduled for overlapping exams. 
                                    If a conflict existed, those courses would share an edge, forcing the solver to assign them different slots.
                                </p>
                            </div>
                        </>
                    )}
                    {activeTab === 'overview' && state && (
                        <>
                            
                            <div className="diagnostic-card">
                                <span className="label">Quick Actions</span>
                                <h3>Common Tasks</h3>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
                                    <button onClick={() => setActiveTab('students')} style={{ padding: '0.75rem 1rem', background: 'var(--color-bg)', border: '1px solid var(--color-border)', textAlign: 'left', cursor: 'pointer', fontFamily: 'var(--font-mono)', fontSize: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span>Manage Students</span>
                                        <span>→</span>
                                    </button>
                                    <button onClick={() => setActiveTab('courses')} style={{ padding: '0.75rem 1rem', background: 'var(--color-bg)', border: '1px solid var(--color-border)', textAlign: 'left', cursor: 'pointer', fontFamily: 'var(--font-mono)', fontSize: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span>Manage Courses</span>
                                        <span>→</span>
                                    </button>
                                    <button onClick={() => setActiveTab('simulator')} style={{ padding: '0.75rem 1rem', background: 'var(--color-bg)', border: '1px solid var(--color-border)', textAlign: 'left', cursor: 'pointer', fontFamily: 'var(--font-mono)', fontSize: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span>Impact Analysis</span>
                                        <span>→</span>
                                    </button>
                                </div>
                            </div></>)}
                </aside>
            )}
        </div>

        
    </>
  );
}
