import { ClassTime, Conflict } from '../types';
export interface ClassTime {
  day: string;
  start: number;
  end: number;
  raw: string;
}

export function parseClassTimes(scheduleStr: string): ClassTime[] {
  if (!scheduleStr || !scheduleStr.trim()) return [];
  const parts = scheduleStr.split(';').map((s) => s.trim()).filter(Boolean);
  const result: ClassTime[] = [];
  for (const part of parts) {
    const match = part.match(/^([A-Za-z]{3})\s+(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/);
    if (match) {
      const [, day, sH, sM, eH, eM] = match;
      const start = parseInt(sH, 10) * 60 + parseInt(sM, 10);
      const end = parseInt(eH, 10) * 60 + parseInt(eM, 10);
      result.push({ day, start, end, raw: part });
    }
  }
  return result;
}
import { AlertCircle, Clock } from 'lucide-react';

interface WeeklyCalendarProps {
  courses: { courseCode: string; schedule: string }[];
  conflicts: Conflict[];
}

export default function WeeklyCalendar({ courses, conflicts = [] }: WeeklyCalendarProps) {
  const days = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
  const hours = Array.from({ length: 11 }, (_, i) => i + 8); // 8:00 to 18:00

  // Standardize minutes limits
  const startLimit = 8 * 60; // 08:00 = 480
  const endLimit = 18 * 60; // 18:00 = 1080
  const totalMinutes = endLimit - startLimit;

  // Flatten courses into individual class times
  const classesByDay: Record<string, { code: string; time: ClassTime; hasConflict: boolean }[]> = {
    Sat: [], Sun: [], Mon: [], Tue: [], Wed: [], Thu: [],
  };

  courses.forEach((c) => {
    const times = parseClassTimes(c.schedule);
    times.forEach((t) => {
      const dayKey = t.day.substring(0, 3); // Standardize to 3 chars
      if (classesByDay[dayKey]) {
        // Check if this specific course has a conflict
        const isConflicting = conflicts.some(
          (conf) => conf.courseCode1 === c.courseCode || conf.courseCode2 === c.courseCode
        );
        classesByDay[dayKey].push({
          code: c.courseCode,
          time: t,
          hasConflict: isConflicting,
        });
      }
    });
  });

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-6 shadow-xs flex flex-col h-full" id="weekly-calendar-card">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
          <Clock className="h-4 w-4 text-gray-500" />
          Weekly Class Schedule
        </h4>
        {conflicts.length > 0 && (
          <span className="text-xs bg-red-50 text-red-600 border border-red-100 px-2 py-0.5 rounded-full flex items-center gap-1 font-medium">
            <AlertCircle className="h-3 w-3" />
            {conflicts.length} Overlaps Detected
          </span>
        )}
      </div>

      <div className="flex flex-col flex-1 overflow-x-auto min-w-full" id="calendar-grid-container">
        {/* Header row */}
        <div 
          className="grid border-b border-gray-100 pb-2 text-center text-xs font-semibold text-gray-400 min-w-[700px]"
          style={{ gridTemplateColumns: '60px repeat(6, 1fr)' }}
        >
          <div>Time</div>
          {days.map((day) => (
            <div key={day}>{day}</div>
          ))}
        </div>

        {/* Content Area */}
        <div 
          className="relative grid h-[400px] border-b border-gray-100 bg-gray-50/30 min-w-[700px]"
          style={{ gridTemplateColumns: '60px repeat(6, 1fr)' }}
        >
          {/* Time markings and horizontal lines */}
          <div className="col-span-1 border-r border-gray-100 flex flex-col justify-between py-2 text-[10px] font-mono text-gray-400 select-none">
            {hours.map((hour) => (
              <div key={hour} className="h-8 flex items-start justify-center pr-2">
                {String(hour).padStart(2, '0')}:00
              </div>
            ))}
          </div>

          {/* Grid Columns for each day */}
          {days.map((day) => {
            const list = classesByDay[day] || [];
            return (
              <div key={day} className="relative border-r border-gray-100 last:border-r-0 h-full">
                {/* Horizontal guide grids */}
                {hours.map((_, i) => (
                  <div key={i} className="absolute left-0 right-0 border-t border-gray-100/60" style={{ top: `${(i / (hours.length - 1)) * 100}%` }} />
                ))}

                {/* Class Blocks */}
                {list.map((item, idx) => {
                  const startPct = ((item.time.start - startLimit) / totalMinutes) * 100;
                  const durationPct = ((item.time.end - item.time.start) / totalMinutes) * 100;

                  // Clean positioning safety check
                  const top = Math.max(0, Math.min(100, startPct));
                  const height = Math.max(5, Math.min(100 - top, durationPct));

                  return (
                    <div
                      key={`${item.code}-${idx}`}
                      style={{
                        top: `${top}%`,
                        height: `${height}%`,
                      }}
                      className={`absolute left-1 right-1 p-2 rounded-lg border text-left flex flex-col justify-between overflow-hidden group shadow-xs hover:shadow-md hover:z-20 transition-all ${
                        item.hasConflict
                          ? 'bg-red-50 text-red-800 border-red-200 hover:bg-red-100'
                          : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                      }`}
                      id={`calendar-block-${item.code}-${idx}`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold font-mono">{item.code}</span>
                          {item.hasConflict && <AlertCircle className="h-3 w-3 text-red-500 shrink-0" />}
                        </div>
                        <p className="text-[10px] font-medium leading-none mt-1 opacity-90 group-hover:block line-clamp-2">
                          {item.time.raw.split(' ')[1] || ''}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
