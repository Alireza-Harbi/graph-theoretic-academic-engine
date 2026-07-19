import { StudentCourse } from '../types';
import { Network, HelpCircle, CheckCircle, AlertTriangle } from 'lucide-react';

interface PrerequisiteGraphProps {
  studentName: string;
  studentCourses: StudentCourse[];
  allCoursesList: { code: string; prerequisites: string[] }[];
}

export default function PrerequisiteGraph({ studentName, studentCourses, allCoursesList }: PrerequisiteGraphProps) {
  // 1. Identify all nodes in the student's graph context
  const enrolledCodes = new Set(studentCourses.map((c) => c.courseCode));
  
  // Collect all nodes to display: enrolled courses and their immediate prerequisites
  const nodeSet = new Set<string>();
  studentCourses.forEach((c) => {
    nodeSet.add(c.courseCode);
    c.prerequisites.forEach((p) => nodeSet.add(p));
  });

  const nodes = Array.from(nodeSet);

  // Map out prerequisites for nodes present in this view
  const prerequisitesMap = new Map<string, string[]>();
  nodes.forEach((code) => {
    const matched = allCoursesList.find((c) => c.code === code);
    if (matched) {
      prerequisitesMap.set(code, matched.prerequisites.filter((p) => nodeSet.has(p)));
    } else {
      prerequisitesMap.set(code, []);
    }
  });

  // 2. Layer Assignment (Topological Stratification)
  const layers: Record<string, number> = {};
  
  // Basic depth-first stratification
  function getLayer(code: string, visited = new Set<string>()): number {
    if (layers[code] !== undefined) return layers[code];
    if (visited.has(code)) return 0; // Break cycles gracefully

    const prereqs = prerequisitesMap.get(code) || [];
    if (prereqs.length === 0) {
      layers[code] = 0;
      return 0;
    }

    visited.add(code);
    let maxParentLayer = -1;
    for (const p of prereqs) {
      maxParentLayer = Math.max(maxParentLayer, getLayer(p, visited));
    }
    visited.delete(code);

    layers[code] = maxParentLayer + 1;
    return layers[code];
  }

  nodes.forEach((code) => getLayer(code));

  // Group nodes by layer
  const nodesByLayer: Record<number, string[]> = {};
  nodes.forEach((code) => {
    const layer = layers[code] || 0;
    if (!nodesByLayer[layer]) {
      nodesByLayer[layer] = [];
    }
    nodesByLayer[layer].push(code);
  });

  // Calculate layout coordinates
  const width = 600;
  const height = 300;
  const nodeWidth = 110;
  const nodeHeight = 50;

  const totalLayers = Object.keys(nodesByLayer).length;
  const layerDistance = totalLayers > 1 ? (width - 160) / (totalLayers - 1) : 0;

  const nodeCoordinates: Record<string, { x: number; y: number }> = {};

  Object.entries(nodesByLayer).forEach(([layerStr, codes]) => {
    const layer = parseInt(layerStr, 10);
    const x = totalLayers > 1 ? 80 + layer * layerDistance : width / 2;

    const count = codes.length;
    codes.forEach((code, index) => {
      // Space out vertically
      const y = count > 1 
        ? 50 + index * ((height - 100) / (count - 1)) 
        : height / 2;
      nodeCoordinates[code] = { x, y };
    });
  });

  // 3. Build edges list
  const edges: { from: string; to: string; isBroken: boolean }[] = [];
  nodes.forEach((code) => {
    const prereqs = prerequisitesMap.get(code) || [];
    prereqs.forEach((p) => {
      // If student takes 'code', they must have enrolled in 'p'.
      // If not, it's a broken prerequisite link!
      const isBroken = enrolledCodes.has(code) && !enrolledCodes.has(p);
      edges.push({ from: p, to: code, isBroken });
    });
  });

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-6 shadow-xs flex flex-col h-full" id="prerequisite-graph-card">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
          <Network className="h-4 w-4 text-gray-500" />
          Prerequisite Dependency Graph
        </h4>
        <div className="flex gap-4 text-[10px] font-medium text-gray-500">
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 block" /> Enrolled
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 block" /> Missing Requirement
          </div>
        </div>
      </div>

      <div className="border border-gray-100 rounded-lg p-2 bg-gray-50/50 flex-1 flex justify-center items-center overflow-auto">
        {nodes.length === 0 ? (
          <p className="text-xs text-gray-400 font-mono italic">No courses selected to show dependency structure</p>
        ) : (
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-[600px] h-auto select-none" id="dag-svg-canvas">
            {/* Define markers for arrowheads */}
            <defs>
              <marker id="arrow-success" viewBox="0 0 10 10" refX="15" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#10B981" />
              </marker>
              <marker id="arrow-broken" viewBox="0 0 10 10" refX="15" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#EF4444" />
              </marker>
            </defs>

            {/* Draw edge connection lines */}
            {edges.map((edge, idx) => {
              const start = nodeCoordinates[edge.from];
              const end = nodeCoordinates[edge.to];
              if (!start || !end) return null;

              // Draw curves
              const dx = end.x - start.x;
              const controlX1 = start.x + dx * 0.4;
              const controlX2 = start.x + dx * 0.6;

              return (
                <path
                  key={`edge-${idx}`}
                  d={`M ${start.x} ${start.y} C ${controlX1} ${start.y}, ${controlX2} ${end.y}, ${end.x} ${end.y}`}
                  fill="none"
                  stroke={edge.isBroken ? '#EF4444' : '#10B981'}
                  strokeWidth={edge.isBroken ? 2 : 1.5}
                  strokeDasharray={edge.isBroken ? '4,4' : undefined}
                  markerEnd={edge.isBroken ? 'url(#arrow-broken)' : 'url(#arrow-success)'}
                  className="transition-all duration-300"
                />
              );
            })}

            {/* Draw nodes */}
            {nodes.map((code) => {
              const coord = nodeCoordinates[code];
              if (!coord) return null;

              const isEnrolled = enrolledCodes.has(code);
              // Broken if enrolled in some course but missing this prerequisite
              const isMissingPrereq = !isEnrolled && edges.some((e) => e.from === code && e.isBroken);

              let bgColor = 'fill-white';
              let strokeColor = 'stroke-gray-200';
              let textColor = 'fill-gray-700';

              if (isEnrolled) {
                bgColor = 'fill-emerald-50';
                strokeColor = 'stroke-emerald-500';
                textColor = 'fill-emerald-950';
              } else if (isMissingPrereq) {
                bgColor = 'fill-red-50';
                strokeColor = 'stroke-red-500';
                textColor = 'fill-red-950';
              }

              return (
                <g key={code} transform={`translate(${coord.x},${coord.y})`} className="cursor-pointer" id={`node-group-${code}`}>
                  {/* Outer shadow / highlight box */}
                  <rect
                    x={-nodeWidth / 2}
                    y={-nodeHeight / 2}
                    width={nodeWidth}
                    height={nodeHeight}
                    rx="8"
                    className={`${bgColor} ${strokeColor} transition-colors duration-300`}
                    strokeWidth="1.5"
                  />
                  {/* Course Code Text */}
                  <text
                    textAnchor="middle"
                    className={`${textColor} font-mono font-bold text-xs select-none`}
                    y="-2"
                  >
                    {code}
                  </text>
                  {/* Status Indicator Text */}
                  <text
                    textAnchor="middle"
                    className="fill-gray-400 text-[8px] font-sans font-medium uppercase tracking-wider select-none"
                    y="12"
                  >
                    {isEnrolled ? 'Enrolled' : isMissingPrereq ? 'Missing Prereq' : 'Prerequisite'}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}
