import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, ChevronDown, ChevronUp, Info, Layers, CheckCircle2 } from 'lucide-react';
import { AppState } from '../types';

interface ChromaticProofProps {
  state: AppState;
}

export default function ChromaticProof({ state }: ChromaticProofProps) {
  const [isOpen, setIsOpen] = useState(false);

  // 1. Compute dynamic graph properties from state
  const adjacencyList: Record<string, Set<string>> = {};
  state.courses.forEach((c) => {
    adjacencyList[c.code] = new Set<string>();
  });

  // Dual-enrollment creates an edge (conflict)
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

  // Calculate degrees for a deterministic display order
  const courseDetails = state.courses.map((c) => {
    const adj = Array.from(adjacencyList[c.code] || []);
    const degree = adj.length;
    
    // Find slot assigned to this course
    const slot = state.examSchedule.find((s) => s.courses.includes(c.code));
    
    return {
      code: c.code,
      degree,
      conflictsWith: adj,
      slotName: slot ? slot.timeSlot : 'Unscheduled',
      color: slot ? slot.color : '#9CA3AF',
    };
  });

  // Sort the table by degree descending; this does not claim solver order.
  const sortedDetails = [...courseDetails].sort((a, b) => b.degree - a.degree);

  const {
    algorithm,
    lowerBound,
    upperBound: usedColorCount,
    isOptimal,
  } = state.coloringAnalysis;

  return (
    <div className="bg-white border border-gray-100 rounded-xl shadow-xs overflow-hidden" id="chromatic-proof-wrapper">
      {/* Header Button (Accordion Trigger) */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full text-left p-5 flex items-center justify-between hover:bg-gray-50/60 transition-colors cursor-pointer"
        id="chromatic-accordion-trigger"
      >
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-purple-50 text-purple-600 border border-purple-100 shrink-0">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
              Coloring Bounds & Schedule Verification
            </h4>
            <p className="text-[11px] text-gray-500 font-mono mt-0.5">
              {isOptimal ? (
                <>Proven: χ(G) = <span className="font-bold text-purple-700">{usedColorCount}</span></>
              ) : (
                <>Bound: <span className="font-bold text-purple-700">{lowerBound} ≤ χ(G) ≤ {usedColorCount}</span></>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-purple-600 bg-purple-50/70 border border-purple-100/60 px-2.5 py-0.5 rounded-full font-bold">
            {isOpen ? 'Collapse Proof' : 'Expand Mathematical Calculation'}
          </span>
          {isOpen ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
        </div>
      </button>

      {/* Accordion Content */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="border-t border-gray-100"
          >
            <div className="p-6 space-y-6 text-xs text-gray-600 leading-relaxed" id="chromatic-accordion-body">
              
              {/* Proof Formula Box */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 bg-gray-50/50 rounded-xl p-5 border border-gray-50">
                <div className="md:col-span-4 flex flex-col justify-center border-b md:border-b-0 md:border-r border-gray-100 pb-4 md:pb-0 md:pr-6">
                  <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">Graph Theory formulation</span>
                  <h5 className="text-sm font-bold text-gray-900 mt-1 font-mono">Exam Scheduling Model</h5>
                  <p className="text-[11px] text-gray-500 mt-2 font-mono leading-relaxed">
                    {"V = Academic Courses"}<br />
                    {"E = { (u, v) | ∃ student enrolled in both u and v }"}<br />
                    {"χ(G) = Chromatic Number of Conflict Graph"}
                  </p>
                </div>
                
                <div className="md:col-span-8 space-y-2">
                  <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider flex items-center gap-1">
                    <Layers className="h-3.5 w-3.5" />
                    How is this calculated? ({algorithm})
                  </span>
                  <p className="text-[11px] text-gray-600 leading-relaxed">
                    Finding a minimum coloring is <strong>NP-hard</strong>. The current algorithm constructs a valid coloring, while a maximum clique supplies a proven lower bound:
                  </p>
                  <ol className="list-decimal list-inside text-[11px] text-gray-500 space-y-1 font-mono pl-1">
                    <li>Compute conflict degrees deg(v) for each course (number of overlapping course selections).</li>
                    <li>{algorithm === 'DSATUR-WASM' ? 'Select courses by saturation degree, then break ties deterministically.' : 'Sort courses by descending conflict degree, then break ties deterministically.'}</li>
                    <li>Greedily assign the lowest available non-conflicting time-slot (color index) to each course.</li>
                    <li>Compare the clique lower bound with the number of colors used.</li>
                  </ol>
                </div>
              </div>

              {/* Dynamic Adjacency & Degree Table */}
              <div>
                <h5 className="text-xs font-bold text-gray-900 mb-3 uppercase tracking-wider flex items-center gap-1.5">
                  <Info className="h-4 w-4 text-indigo-500" />
                  Degree-Sorted Conflict & Coloring Table
                </h5>
                <div className="overflow-x-auto border border-gray-100 rounded-xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50/80 border-b border-gray-100 font-mono text-[10px] text-gray-500 uppercase">
                        <th className="py-2.5 px-4 font-bold">Display Order</th>
                        <th className="py-2.5 px-4 font-bold">Course Code</th>
                        <th className="py-2.5 px-4 font-bold text-center">Degree deg(v)</th>
                        <th className="py-2.5 px-4 font-bold">Conflict Adjacency List</th>
                        <th className="py-2.5 px-4 font-bold text-right">Assigned Exam Slot (Color)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 font-mono text-[11px]">
                      {sortedDetails.map((c, idx) => (
                        <tr key={c.code} className="hover:bg-gray-50/45 transition-colors">
                          <td className="py-3 px-4 font-bold text-gray-400">#{idx + 1}</td>
                          <td className="py-3 px-4 font-black text-gray-900">{c.code}</td>
                          <td className="py-3 px-4 text-center">
                            <span className={`inline-block px-2 py-0.5 rounded-full font-bold text-xs ${
                              c.degree > 2 ? 'bg-amber-50 text-amber-700' : c.degree > 0 ? 'bg-blue-50 text-blue-700' : 'bg-gray-50 text-gray-500'
                            }`}>
                              {c.degree}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-gray-500 max-w-[280px] truncate">
                            {c.conflictsWith.length > 0 ? (
                              <span className="text-[10px]" title={c.conflictsWith.join(', ')}>
                                {c.conflictsWith.join(', ')}
                              </span>
                            ) : (
                              <span className="text-[10px] text-gray-400 italic">Ø (No Overlaps)</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5 justify-end">
                              <span
                                className="h-2 w-2 rounded-full shrink-0 animate-pulse"
                                style={{ backgroundColor: c.color }}
                              />
                              <span className="font-bold text-gray-700 text-[10px]">
                                {c.slotName}
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Theorem Proof Conclusion */}
              <div className="p-4 rounded-xl bg-purple-50/45 border border-purple-100/55 flex gap-3">
                <CheckCircle2 className="h-5 w-5 text-purple-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h6 className="font-bold text-purple-900 text-xs">Validity & Optimality Status</h6>
                  {isOptimal ? (
                    <p className="text-[11px] text-purple-800 leading-relaxed">
                      The coloring is conflict-free and uses <strong>{usedColorCount} slots</strong>. The maximum clique also has size <strong>{lowerBound}</strong>, so the lower and upper bounds are equal. Therefore <strong>χ(G) = {usedColorCount}</strong>, and optimality is proven for this conflict graph.
                    </p>
                  ) : (
                    <p className="text-[11px] text-purple-800 leading-relaxed">
                      The coloring is conflict-free and shows that <strong>{usedColorCount} slots are sufficient</strong>. The maximum clique proves that at least <strong>{lowerBound} slots</strong> are necessary. Therefore <strong>{lowerBound} ≤ χ(G) ≤ {usedColorCount}</strong>; the exact minimum has not been proven.
                    </p>
                  )}
                </div>
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
