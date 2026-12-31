import { useMemo, useState } from 'react';
import { buildConflictAdjacency, shortestConflictPath } from '../graph/conflicts';
import type { AppState } from '../types';
import './ChromaticTab.css';

function describePath(length: number) {
  if (length === 0) return 'Separate components. No chain connects these courses.';
  if (length === 1) return 'Same course. The distance is zero.';
  if (length === 2) return 'Direct conflict. A shared student needs two different exam slots.';
  return 'Indirect connection. These endpoints share no students and may use the same slot.';
}

export default function ChromaticTab({ state }: { state: AppState }) {
  const graph = useMemo(() => buildConflictAdjacency(
    state.courses.map(c => c.code),
    state.students.map(s => s.courses.map(c => c.courseCode)),
  ), [state.courses, state.students]);

  const codes = [...graph.keys()].sort();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const source = graph.has(from) ? from : codes[0];
  const target = graph.has(to) ? to : '';
  const path = target ? shortestConflictPath(graph, source, target) : [];
  const onPath = new Set(path);

  const { lowerBound, upperBound, isOptimal, algorithm } = state.coloringAnalysis;
  if (!codes.length) return <p className="body-text">Add courses to see exam conflicts.</p>;

  const slotByCourse = new Map(state.examSchedule.flatMap(slot =>
    slot.courses.map(code => [code, slot] as const),
  ));
  const radius = Math.max(126, 16 * codes.length);
  const center = radius + 54;
  const nodes = codes.map((code, index) => {
    const angle = index * 2 * Math.PI / codes.length - Math.PI / 2;
    const slot = slotByCourse.get(code);
    return {
      code,
      x: center + radius * Math.cos(angle),
      y: center + radius * Math.sin(angle),
      neighbors: [...graph.get(code)!].sort(),
      color: slot?.color ?? '#71717a',
      slotName: slot?.timeSlot.split(':')[0] ?? 'Unassigned',
    };
  });
  // Bend chords inward so they stay away from labels on the rim.
  function edgeCurve(a: { x: number; y: number }, b: { x: number; y: number }) {
    const x = (a.x + b.x + center) / 3;
    const y = (a.y + b.y + center) / 3;
    return `M ${a.x} ${a.y} Q ${x} ${y} ${b.x} ${b.y}`;
  }

  const byCode = new Map(nodes.map(n => [n.code, n]));
  const byDegree = [...nodes].sort((a, b) => b.neighbors.length - a.neighbors.length);
  const options = codes.map(code => <option key={code} value={code}>{code}</option>);

  return (
    <section className="solver">
      <div className="solver-panel">
        <div className="solver-header">
          <h3>Exam conflicts</h3>
          <span>{isOptimal ? `χ(G) = ${upperBound}` : `${lowerBound} ≤ χ(G) ≤ ${upperBound}`} · {algorithm}</span>
        </div>
        <div className="solver-selectors">
          <label>From
            <select value={source} onChange={e => setFrom(e.target.value)}>{options}</select>
          </label>
          <label>To
            <select value={target} onChange={e => setTo(e.target.value)}>
              <option value="">All courses</option>
              {options}
            </select>
          </label>
        </div>
        <div className="solver-result" aria-live="polite">
          {target ? (
            <>
              <strong>{path.length ? path.join(' → ') : 'No path'}</strong>
              {path.length > 1 && <span> · {path.length - 1} {path.length === 2 ? 'edge' : 'edges'}</span>}
              <p>{describePath(path.length)}</p>
            </>
          ) : <p>Each line links two courses with a shared student. Pick a destination to trace a shortest path.</p>}
        </div>
        <div className="solver-plot">
          <svg id="svg-conflict-graph" role="img" aria-label="Exam conflict graph. The table lists each course and its neighbors."
               viewBox={`0 0 ${2 * center} ${2 * center}`} style={{ minWidth: Math.min(2 * center, codes.length * 34) }}>
            {nodes.map(u => u.neighbors.filter(code => u.code < code).map(code => {
              const v = byCode.get(code)!;
              return <path key={code} d={edgeCurve(u, v)} fill="none"
                           stroke={target ? '#dfdeeb' : '#90909f'} strokeWidth="1.3" />;
            }))}
            {path.slice(1).map((code, i) => (
              <path key={code} d={edgeCurve(byCode.get(path[i])!, byCode.get(code)!)}
                    className="path-edge" fill="none" stroke="var(--color-accent)" strokeWidth="3.5" />
            ))}
            {nodes.map(node => {
              const active = onPath.has(node.code) || (target && (source === node.code || target === node.code));
              return (
                <g key={node.code} transform={`translate(${node.x} ${node.y})`}>
                  <title>{node.code} · {node.slotName}</title>
                  <rect x="-40" y="-19" width="80" height="38" rx="7" fill={active ? '#eeebff' : 'white'}
                        stroke={active ? 'var(--color-accent)' : '#ceceda'} strokeWidth={active ? 2 : 1} />
                  <text y="-3" textAnchor="middle" fontSize="11" fontWeight="600">{node.code}</text>
                  <circle cx="-20" cy="9" r="3.5" fill={node.color} />
                  <text x="5" y="12" textAnchor="middle" fontSize="9" fill="#52525b">{node.slotName}</text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
      <section className="panel proof">
        <h2>Why these slots?</h2>
        <p>Each pair in this group shares a student, so the group needs {lowerBound} separate slots.</p>
        <p className="mono">{state.coloringAnalysis.clique.join(' · ')}</p>
        <p>The verified coloring uses {upperBound} slots for all {codes.length} courses.
          {isOptimal ? ' The bounds agree. This is the minimum.' : ' A smaller schedule may still exist.'}</p>
        <h3>Courses by degree</h3>
        <div className="solver-table">
          <table>
            <thead><tr><th>Course</th><th>Degree</th><th>Conflicts with</th><th>Exam slot</th></tr></thead>
            <tbody>
              {byDegree.map(node => (
                <tr key={node.code}>
                  <td>{node.code}</td>
                  <td>{node.neighbors.length}</td>
                  <td>{node.neighbors.join(', ') || 'None'}</td>
                  <td>{node.slotName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}
