import { useState } from 'react';
import type { CollectionRecord } from '../types';

interface CollectionChartProps {
  records: CollectionRecord[];
}

export function CollectionChart({ records }: CollectionChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const days: {
    dateStr: string;
    label: string;
    collected: number;
    partial: number;
    missed: number;
    weightKg: number;
  }[] = [];
  const today = new Date();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' });
    const dayRecs = records.filter((r) => r.recordedDate === dateStr);
    days.push({
      dateStr,
      label,
      collected: dayRecs.filter((r) => r.status === 'Collected').length,
      partial: dayRecs.filter((r) => r.status === 'Partial').length,
      missed: dayRecs.filter((r) => r.status === 'Not Collected').length,
      weightKg: dayRecs.reduce((sum, r) => sum + (r.weightKg || 0), 0),
    });
  }

  const maxDayTotal = Math.max(
    4,
    ...days.map((d) => d.collected + d.partial + d.missed)
  );

  const activeDay = hoveredIdx !== null ? days[hoveredIdx] : days[days.length - 1];

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Last 7 Days Collection Activity
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {activeDay.label}: {activeDay.collected} collected · {activeDay.partial} partial ·{' '}
            {activeDay.missed} missed · {activeDay.weightKg.toLocaleString()} kg
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
            Collected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
            Partial
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-500" />
            Missed
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-3 items-end h-44 pt-4 border-b border-slate-100 dark:border-slate-800 pb-2">
        {days.map((day, idx) => {
          const total = day.collected + day.partial + day.missed;
          const hCollected = (day.collected / maxDayTotal) * 100;
          const hPartial = (day.partial / maxDayTotal) * 100;
          const hMissed = (day.missed / maxDayTotal) * 100;
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={day.dateStr}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="flex flex-col items-center h-full justify-end group cursor-pointer"
            >
              <div
                className={`text-[11px] font-mono tabular-nums mb-1.5 transition-colors ${
                  isHovered
                    ? 'text-teal-700 dark:text-teal-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {total}
              </div>
              <div
                className={`w-full max-w-[38px] flex flex-col-reverse rounded-t-md overflow-hidden transition-transform duration-150 ${
                  isHovered
                    ? 'bg-slate-200 dark:bg-slate-700/80 -translate-y-0.5 ring-1 ring-teal-500/50'
                    : 'bg-slate-100 dark:bg-slate-800'
                }`}
                style={{ height: '120px' }}
                title={`${day.label}: ${day.collected} collected, ${day.partial} partial, ${day.missed} missed (${day.weightKg} kg)`}
              >
                {day.collected > 0 && (
                  <div
                    className="w-full bg-emerald-500 animate-bar-rise"
                    style={{ height: `${hCollected}%`, animationDelay: `${idx * 45}ms` }}
                  />
                )}
                {day.partial > 0 && (
                  <div
                    className="w-full bg-amber-500 animate-bar-rise"
                    style={{ height: `${hPartial}%`, animationDelay: `${idx * 45 + 30}ms` }}
                  />
                )}
                {day.missed > 0 && (
                  <div
                    className="w-full bg-red-500 animate-bar-rise"
                    style={{ height: `${hMissed}%`, animationDelay: `${idx * 45 + 60}ms` }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-7 gap-3 pt-2">
        {days.map((day, idx) => (
          <div
            key={day.dateStr}
            className={`text-center text-[11px] truncate transition-colors ${
              hoveredIdx === idx
                ? 'text-teal-700 dark:text-teal-400 font-medium'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {day.label}
          </div>
        ))}
      </div>
    </div>
  );
}
