import { AppState } from '../types';

interface ChromaticTabProps {
  state: AppState;
}

export default function ChromaticTab({ state }: ChromaticTabProps) {
  // 1. Build Adjacency List for conflict graph
  const adjacencyList: Record<string, Set<string>> = {};
  state.courses.forEach((c) => {
    adjacencyList[c.code] = new Set<string>();
  });

  state.students.forEach((student) => {
    const sCourses = student.courses.map((c) => c.courseCode);
    for (let i = 0; i < sCourses.length; i++) {
      for (let j = i + 1; j < sCourses.length; j++) {
        const u = sCourses[i];
        const v = sCourses[j];
        if (adjacencyList[u] && adjacencyList[v]) {
          adjacencyList[u].add(v);
          adjacencyList[v].add(u);
        }
      }
    }
  });

  // Calculate coordinates in circle
  const numNodes = state.courses.length;
  const radius = 100;
  const cx = 280;
  const cy = 150;
  
  const nodes = state.courses.map((course, idx) => {
    const angle = (Math.PI * 2 * idx) / (numNodes || 1) - Math.PI / 2;
    // Find assigned slot color
    let slotColor = '#3B82F6';
    let slotName = 'Unassigned';
    state.examSchedule.forEach(slot => {
        if (slot.courses.includes(course.code)) {
            slotColor = slot.color;
            slotName = slot.timeSlot.split(':')[0]; // Just the slot name "Slot A"
        }
    });

    return {
      code: course.code,
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
      degree: adjacencyList[course.code].size,
      color: slotColor,
      slotName: slotName,
      conflictsWith: Array.from(adjacencyList[course.code]),
    };
  });

  // Build edges
  const edges: { u: string; v: string; x1: number; y1: number; x2: number; y2: number }[] = [];
  const seenEdges = new Set<string>();
  nodes.forEach((uNode) => {
    const adj = adjacencyList[uNode.code];
    adj.forEach((vCode) => {
      const edgeKey1 = `${uNode.code}-${vCode}`;
      const edgeKey2 = `${vCode}-${uNode.code}`;
      if (!seenEdges.has(edgeKey1) && !seenEdges.has(edgeKey2)) {
        seenEdges.add(edgeKey1);
        const vNode = nodes.find((n) => n.code === vCode);
        if (vNode) {
          edges.push({
            u: uNode.code,
            v: vCode,
            x1: uNode.x,
            y1: uNode.y,
            x2: vNode.x,
            y2: vNode.y,
          });
        }
      }
    });
  });

  const sortedNodes = [...nodes].sort((a, b) => b.degree - a.degree);
  const { lowerBound, upperBound: usedColorCount, isOptimal, algorithm } = state.coloringAnalysis;

  return (
    <>
        <div className="viz-block">
            <div className="chromatic-circle">
                <span style={{ fontSize: '0.5rem' }}>{isOptimal ? 'χ(G)' : 'colors'}</span>
                <span style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--color-accent)' }}>{usedColorCount}</span>
            </div>
            <svg id="svg-conflict-graph" viewBox="0 0 560 300" style={{ width: '100%', height: '300px' }}>
                {edges.map((edge, idx) => (
                    <line key={idx} x1={edge.x1} y1={edge.y1} x2={edge.x2} y2={edge.y2} stroke="#000000" strokeWidth="1" />
                ))}
                
                {nodes.map(node => (
                    <g key={node.code}>
                        <circle cx={node.x} cy={node.y} r="30" fill="white" stroke={node.color} strokeWidth="1.5" />
                        <text x={node.x} y={node.y + 5} textAnchor="middle" fontFamily="var(--font-mono)" fontSize="10" fill="var(--color-ink)">{node.code}</text>
                    </g>
                ))}
            </svg>
            <div className="label" style={{ textAlign: 'center', marginBottom: 0 }}>
              {isOptimal ? `Proven χ(G) = ${usedColorCount}` : `Bounds: ${lowerBound} ≤ χ(G) ≤ ${usedColorCount}`} • {algorithm}
            </div>
        </div>

        <div className="table-container">
            <h3 style={{ fontStyle: 'italic' }}>WP Degree Matrix</h3>
            <table>
                <thead>
                    <tr>
                        <th>Order</th>
                        <th>Code</th>
                        <th>Deg</th>
                        <th>Adjacency</th>
                        <th>Assigned Slot</th>
                    </tr>
                </thead>
                <tbody>
                    {sortedNodes.map((n, i) => (
                        <tr key={n.code}>
                            <td>#{String(i + 1).padStart(2, '0')}</td>
                            <td>{n.code}</td>
                            <td>{n.degree}</td>
                            <td style={n.conflictsWith.length === 0 ? { fontStyle: 'italic', color: '#ccc' } : {}}>
                                {n.conflictsWith.length > 0 ? n.conflictsWith.join(', ') : 'Ø (No Overlaps)'}
                            </td>
                            <td style={{ color: n.color, fontWeight: 700 }}>{n.slotName}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    </>
  );
}
