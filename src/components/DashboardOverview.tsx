import { motion } from 'motion/react';
import { Users, BookOpen, GraduationCap, AlertTriangle, ShieldAlert, Sparkles } from 'lucide-react';
import { AppState } from '../types';

interface DashboardOverviewProps {
  state: AppState;
  onSelectTab: (tab: string) => void;
}

export default function DashboardOverview({ state, onSelectTab }: DashboardOverviewProps) {
  const cards = [
    {
      id: 'students',
      title: 'Total Students',
      value: state.totalStudents,
      subtitle: 'Enrolled individuals',
      icon: Users,
      color: 'bg-blue-50 text-blue-600 border-blue-100',
      tab: 'students',
    },
    {
      id: 'courses',
      title: 'Total Courses',
      value: state.totalCourses,
      subtitle: 'Academic offerings',
      icon: BookOpen,
      color: 'bg-indigo-50 text-indigo-600 border-indigo-100',
      tab: 'courses',
    },
    {
      id: 'chromatic',
      title: state.coloringAnalysis.isOptimal ? 'Chromatic Number' : 'Coloring Upper Bound',
      value: state.coloringAnalysis.upperBound,
      subtitle: state.coloringAnalysis.isOptimal
        ? 'Minimum exam slots proven'
        : `${state.coloringAnalysis.lowerBound}–${state.coloringAnalysis.upperBound} slots bound χ(G)`,
      icon: Sparkles,
      color: 'bg-purple-50 text-purple-600 border-purple-100',
      tab: 'courses',
    },
    {
      id: 'gpa',
      title: 'Cumulative GPA',
      value: `${state.averageGPA} / 20`,
      subtitle: 'Institutional average',
      icon: GraduationCap,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100',
      tab: 'students',
    },
    {
      id: 'conflicts',
      title: 'Schedule Conflicts',
      value: state.scheduleConflicts.length,
      subtitle: 'Overlapping classes',
      icon: AlertTriangle,
      color: state.scheduleConflicts.length > 0 
        ? 'bg-amber-50 text-amber-600 border-amber-200 animate-pulse' 
        : 'bg-gray-50 text-gray-500 border-gray-100',
      tab: 'students',
    },
    {
      id: 'violations',
      title: 'Prerequisite Failures',
      value: state.prerequisiteViolations.length,
      subtitle: 'Missing requirements',
      icon: ShieldAlert,
      color: state.prerequisiteViolations.length > 0
        ? 'bg-red-50 text-red-600 border-red-200'
        : 'bg-gray-50 text-gray-500 border-gray-100',
      tab: 'students',
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4" id="dashboard-overview-container">
      {cards.map((card, i) => {
        const Icon = card.icon;
        return (
          <motion.div
            key={card.id}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: i * 0.05 }}
            onClick={() => onSelectTab(card.tab)}
            className={`p-5 rounded-xl border bg-white shadow-xs cursor-pointer hover:shadow-md transition-all flex flex-col justify-between ${card.color}`}
            id={`stat-card-${card.id}`}
          >
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">{card.title}</p>
                <h3 className="text-2xl font-bold tracking-tight text-gray-900 mt-1">{card.value}</h3>
              </div>
              <div className="p-2 rounded-lg bg-white/80 border border-inherit">
                <Icon className="h-5 w-5" />
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-4 font-mono">{card.subtitle}</p>
          </motion.div>
        );
      })}
    </div>
  );
}
