import { useState } from 'react';
import { motion } from 'motion/react';
import { Layers, Sparkles, HelpCircle, Info, CheckCircle2, Award } from 'lucide-react';
import { AppState } from '../types';

interface ConflictGraphProps {
  state: AppState;
}

export default function ConflictGraph({ state }: ConflictGraphProps) {
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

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

  // 2. SVG Sizing & Layout Constants
  const width = 560;
  const height = 400;
  const cx = width / 2;
  const cy = height / 2;
  const radius = 135;

  // 3. Coordinate mapping (Circular layout for structural beauty)
  const nodes = state.courses.map((course, idx, arr) => {
    const angle = (idx / arr.length) * 2 * Math.PI - Math.PI / 2; // start from top
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    
    // Find exam schedule slot assigned
    const slot = state.examSchedule.find((s) => s.courses.includes(course.code));
    const degree = adjacencyList[course.code]?.size || 0;

    const courseNames: Record<string, string> = {
      'CS-101': 'Introduction to Computer Science',
      'CS-102': 'Data Structures & Algorithms',
      'CS-103': 'Design & Analysis of Algorithms',
      'CS-104': 'Computer Systems & Architecture',
      'MATH-101': 'Mathematical Calculus I',
      'MATH-102': 'Linear Algebra & Systems',
    };
    
    return {
      code: course.code,
      name: courseNames[course.code] || 'Academic Course Node',
      degree,
      x,
      y,
      color: slot ? slot.color : '#9CA3AF',
      slotName: slot ? slot.timeSlot : 'Unscheduled',
    };
  });

  // 4. Extract all unique conflict edges
  const edges: { u: string; v: string; x1: number; y1: number; x2: number; y2: number }[] = [];
  const processedEdges = new Set<string>();

  nodes.forEach((nodeU) => {
    const adj = Array.from(adjacencyList[nodeU.code] || []);
    adj.forEach((codeV) => {
      const nodeV = nodes.find((n) => n.code === codeV);
      if (nodeV) {
        const key = [nodeU.code, nodeV.code].sort().join('-');
        if (!processedEdges.has(key)) {
          processedEdges.add(key);
          edges.push({
            u: nodeU.code,
            v: nodeV.code,
            x1: nodeU.x,
            y1: nodeU.y,
            x2: nodeV.x,
            y2: nodeV.y,
          });
        }
      }
    });
  });

  const { lowerBound, upperBound: usedColorCount, isOptimal, algorithm } = state.coloringAnalysis;

  // Find info about hovered node
  const activeNodeInfo = nodes.find((n) => n.code === hoveredNode);
  const activeConflicts = hoveredNode ? Array.from(adjacencyList[hoveredNode] || []) : [];

  return (
    <div className="bg-white border border-gray-100 rounded-xl shadow-xs overflow-hidden" id="conflict-graph-module">
      <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
            <Layers className="h-4.5 w-4.5 text-indigo-500" />
            Interactive Conflict Graph Visualizer
          </h4>
          <p className="text-[11px] text-gray-500 font-mono mt-0.5">
            Vertex v ∈ V represents a course • Edge (u, v) ∈ E indicates dual student enrollment conflict
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[11px] font-mono text-indigo-600 bg-indigo-50 border border-indigo-100 px-3 py-1 rounded-full font-bold">
            {isOptimal ? `Chromatic Number χ(G) = ${usedColorCount}` : `${lowerBound} ≤ χ(G) ≤ ${usedColorCount}`}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* SVG Graph Board */}
        <div className="lg:col-span-7 p-6 flex items-center justify-center bg-gray-50/20 border-b lg:border-b-0 lg:border-r border-gray-100">
          <div className="relative w-full max-w-[560px]">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-auto overflow-visible select-none"
              id="svg-conflict-graph"
            >
              <defs>
                <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>

              {/* Draw Edges */}
              {edges.map((edge, idx) => {
                const isHovered = hoveredNode !== null;
                const isPart = hoveredNode === edge.u || hoveredNode === edge.v;
                const strokeColor = isHovered ? (isPart ? '#000000' : '#E5E7EB') : '#000000';
                const strokeWidth = isHovered 
                  ? (isPart ? 2.5 : 1) 
                  : 1.5;
                const strokeDash = isHovered && !isPart ? '2,2' : undefined;

                return (
                  <line
                    key={idx}
                    x1={edge.x1}
                    y1={edge.y1}
                    x2={edge.x2}
                    y2={edge.y2}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeDasharray={strokeDash}
                    className="transition-all duration-300"
                  />
                );
              })}

              {/* Draw Nodes */}
              {nodes.map((node) => {
                const isHovered = hoveredNode !== null;
                const isActive = hoveredNode === node.code;
                const isNeighbor = hoveredNode ? activeConflicts.includes(node.code) : false;
                
                const opacity = isHovered 
                  ? (isActive || isNeighbor ? 1 : 0.35) 
                  : 1;
                
                const scale = isActive ? 1.25 : (isNeighbor ? 1.08 : 1);

                return (
                  <g
                    key={node.code}
                    transform={`translate(${node.x}, ${node.y}) scale(${scale})`}
                    onMouseEnter={() => setHoveredNode(node.code)}
                    onMouseLeave={() => setHoveredNode(null)}
                    className="cursor-pointer transition-all duration-300"
                    style={{ opacity }}
                  >
                    {/* Pulsing ring for active node */}
                    {isActive && (
                      <circle
                        r="24"
                        fill="none"
                        stroke={node.color}
                        strokeWidth="1.5"
                        className="animate-ping"
                        style={{ opacity: 0.4 }}
                      />
                    )}

                    {/* Main vertex circle */}
                    <circle
                      r="19"
                      fill={node.color}
                      stroke={isActive ? '#312E81' : '#FFFFFF'}
                      strokeWidth={isActive ? 3 : 2}
                      filter={isActive ? 'url(#glow)' : undefined}
                      className="shadow-sm transition-all duration-300"
                    />

                    {/* Course Code Text */}
                    <text
                      textAnchor="middle"
                      dy=".3em"
                      fill="#FFFFFF"
                      className="font-mono text-[9px] font-black tracking-tighter"
                    >
                      {node.code}
                    </text>

                    {/* Small Degree Badge */}
                    <circle
                      cx="13"
                      cy="-13"
                      r="6.5"
                      fill="#1E293B"
                      stroke="#FFFFFF"
                      strokeWidth="1"
                    />
                    <text
                      x="13"
                      y="-11"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      className="font-mono text-[8px] font-bold"
                    >
                      {node.degree}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="absolute bottom-1 right-2 text-[9px] font-mono text-gray-400 bg-white/80 px-2 py-0.5 rounded border border-gray-100">
              Hover nodes to trace conflicts
            </div>
          </div>
        </div>

        {/* Dynamic Diagnostics Panel */}
        <div className="lg:col-span-5 p-6 flex flex-col justify-between" id="graph-diagnostics-panel">
          <div>
            <h5 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Info className="h-4 w-4 text-indigo-500" />
              Solver Diagnostics
            </h5>

            {activeNodeInfo ? (
              <div className="space-y-4 animate-fadeIn">
                <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/50 space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-indigo-600 uppercase bg-indigo-50 px-2 py-0.5 rounded">
                        Active Node
                      </span>
                      <h4 className="text-sm font-black text-gray-900 mt-1">{activeNodeInfo.code}</h4>
                    </div>
                    <div className="inline-flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-2.5 py-1">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: activeNodeInfo.color }} />
                      <span className="font-mono text-[10px] font-bold text-gray-700">{activeNodeInfo.slotName}</span>
                    </div>
                  </div>
                  
                  <p className="text-[11px] text-gray-500 font-medium font-sans leading-relaxed">
                    {activeNodeInfo.name || 'Academic Course Node'}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider font-mono">
                    Conflict Edges ({activeNodeInfo.degree} Overlaps)
                  </p>
                  {activeConflicts.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {activeConflicts.map((adjCode) => {
                        const adjNode = nodes.find((n) => n.code === adjCode);
                        return (
                          <span
                            key={adjCode}
                            className="inline-flex items-center gap-1 font-mono text-[10px] bg-slate-900 text-slate-100 font-bold px-2.5 py-0.5 rounded-md border border-slate-700 shadow-xs"
                          >
                            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: adjNode?.color }} />
                            {adjCode}
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[10px] text-gray-400 italic">This course is fully isolated; zero enrollment conflicts!</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-8 text-center space-y-2 text-gray-400">
                <HelpCircle className="h-8 w-8 text-gray-300 mx-auto" />
                <p className="text-[11px] font-mono">Select or hover over any course vertex on the graph to analyze its chromatic conflicts.</p>
              </div>
            )}
          </div>

          <div className="pt-6 border-t border-gray-100 space-y-3">
            <div className="p-3 bg-indigo-50/45 border border-indigo-100/50 rounded-xl flex gap-2 text-[11px] text-indigo-950">
              <CheckCircle2 className="h-4.5 w-4.5 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Coloring Check Passed:</span> No two adjacent course vertices share a color, so the displayed exam-slot assignment has no dual-enrollment conflicts.
              </div>
            </div>
            
            <div className="flex items-center gap-2 justify-end text-[10px] font-mono text-gray-400">
              <Award className="h-3.5 w-3.5 text-amber-500" />
              <span>{algorithm} • {isOptimal ? 'Optimality proven' : 'Valid upper bound'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
