import { useState } from 'react';
import {
  Download,
  Printer,
  AlertTriangle,
  CheckCircle2,
  Search,
  Scale,
  Truck,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import {
  CAMPUS_BLOCKS,
  COLLECTION_STATUSES,
  WASTE_TYPES,
  type CollectionRecord,
  type DriverLocation,
  type EventWasteAlert,
  type MissedPickupReport,
  type WasteType,
} from '../types';
import { AnimatedNumber } from './AnimatedNumber';

interface HistoryReportsViewProps {
  records: CollectionRecord[];
  eventAlerts: EventWasteAlert[];
  missedPickups: MissedPickupReport[];
  drivers?: DriverLocation[];
}

type ExportDataset = 'collections' | 'events' | 'missed';

const WASTE_COLOR_MAP: Record<WasteType, { bar: string; dot: string; text: string }> = {
  Wet: {
    bar: 'bg-emerald-500',
    dot: 'bg-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-400',
  },
  Dry: {
    bar: 'bg-sky-500',
    dot: 'bg-sky-500',
    text: 'text-sky-700 dark:text-sky-400',
  },
  Plastic: {
    bar: 'bg-amber-500',
    dot: 'bg-amber-500',
    text: 'text-amber-700 dark:text-amber-400',
  },
  'E-waste': {
    bar: 'bg-teal-500',
    dot: 'bg-teal-500',
    text: 'text-teal-700 dark:text-teal-400',
  },
  Mixed: {
    bar: 'bg-slate-500',
    dot: 'bg-slate-500',
    text: 'text-slate-700 dark:text-slate-300',
  },
};

export function HistoryReportsView({
  records,
  eventAlerts,
  missedPickups,
  drivers = [],
}: HistoryReportsViewProps) {
  const [dateFilter, setDateFilter] = useState('');
  const [blockFilter, setBlockFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [wasteFilter, setWasteFilter] = useState<'all' | WasteType>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [exportDataset, setExportDataset] = useState<ExportDataset>('collections');

  const filtered = records.filter((rec) => {
    if (dateFilter && rec.recordedDate !== dateFilter) return false;
    if (blockFilter !== 'all' && rec.locationBlock !== blockFilter) return false;
    if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
    if (wasteFilter !== 'all' && rec.wasteType !== wasteFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const hay =
        `${rec.locationBlock} ${rec.wasteType} ${rec.vehicleNumber} ${rec.remarks} ${rec.createdByName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const missedCount = filtered.filter((r) => r.status === 'Not Collected').length;
  const collectedCount = filtered.filter((r) => r.status === 'Collected').length;
  const partialCount = filtered.filter((r) => r.status === 'Partial').length;
  const totalKg = filtered.reduce((acc, r) => acc + (r.weightKg || 0), 0);

  // Active Pickups across pending/dispatched Event Alerts and unresolved Missed Pickups
  const openEventPickups = eventAlerts.filter((e) => e.status !== 'Completed').length;
  const openMissedPickups = missedPickups.filter((m) => m.status !== 'Resolved').length;
  const activePickups = openEventPickups + openMissedPickups;
  const activeFleetCount = drivers.filter(
    (d) => d.routeStatus === 'Active' || d.routeStatus === 'At Stop'
  ).length;

  // Resolution Rate across missed pickups & event alerts (falls back to collection compliance if none)
  const resolvedMissed = missedPickups.filter((m) => m.status === 'Resolved').length;
  const completedEvents = eventAlerts.filter((e) => e.status === 'Completed').length;
  const totalDispatches = missedPickups.length + eventAlerts.length;
  const resolvedDispatches = resolvedMissed + completedEvents;
  const resolutionRate =
    totalDispatches > 0
      ? Math.round((resolvedDispatches / totalDispatches) * 100)
      : records.length > 0
      ? Math.round(
          ((records.length - records.filter((r) => r.status === 'Not Collected').length) /
            records.length) *
            100
        )
      : 100;

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (resolutionRate / 100) * ringCircumference;

  // Waste composition breakdown from currently filtered logs
  const wasteBreakdown = WASTE_TYPES.map((type) => {
    const kg = filtered
      .filter((r) => r.wasteType === type)
      .reduce((sum, r) => sum + (r.weightKg || 0), 0);
    const pct = totalKg > 0 ? Math.round((kg / totalKg) * 100) : 0;
    return { type, kg, pct };
  });

  const hasActiveFilters =
    Boolean(dateFilter) ||
    blockFilter !== 'all' ||
    statusFilter !== 'all' ||
    wasteFilter !== 'all' ||
    Boolean(searchTerm.trim());

  const escapeCsv = (val: string | number) => {
    const s = String(val ?? '').replace(/"/g, '""');
    return `"${s}"`;
  };

  const handleExportCsv = () => {
    let headers: string[] = [];
    let rows: string[] = [];
    let filenamePrefix = 'greenroute-collection-logs';

    if (exportDataset === 'collections') {
      headers = [
        'Date',
        'Time',
        'Location/Block',
        'Waste Type',
        'Status',
        'Vehicle Number',
        'Weight (kg)',
        'Recorded By',
        'Remarks',
      ];
      rows = filtered.map((r) =>
        [
          r.recordedDate,
          r.recordedTime,
          r.locationBlock,
          r.wasteType,
          r.status,
          r.vehicleNumber || 'Unassigned',
          r.weightKg,
          r.createdByName,
          r.remarks,
        ]
          .map(escapeCsv)
          .join(',')
      );
      filenamePrefix = 'greenroute-collection-logs';
    } else if (exportDataset === 'events') {
      headers = [
        'Event Name',
        'Type',
        'Event Date',
        'Location/Block',
        'Estimated Waste',
        'Waste Types',
        'Contact Person',
        'Pickup Requested By',
        'Status',
        'Assigned Driver',
        'Municipality Notes',
      ];
      rows = eventAlerts.map((e) =>
        [
          e.eventName,
          e.eventType,
          e.eventDate,
          e.locationBlock,
          e.expectedWasteAmount,
          e.wasteTypes.join(' / '),
          e.contactPerson,
          e.requestedPickupBy,
          e.status,
          e.assignedDriverName || 'Unassigned',
          e.municipalityNotes,
        ]
          .map(escapeCsv)
          .join(',')
      );
      filenamePrefix = 'greenroute-event-alerts';
    } else {
      headers = [
        'Scheduled Date',
        'Location/Block',
        'Waste Type',
        'Urgency',
        'Status',
        'Reporter',
        'Assigned Vehicle',
        'Description',
        'Resolution Note',
      ];
      rows = missedPickups.map((m) =>
        [
          m.scheduledDate,
          m.locationBlock,
          m.wasteType,
          m.urgency,
          m.status,
          m.reporterName,
          m.assignedVehicle || 'Unassigned',
          m.description,
          m.resolutionNote,
        ]
          .map(escapeCsv)
          .join(',')
      );
      filenamePrefix = 'greenroute-missed-pickups';
    }

    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportDisabled =
    (exportDataset === 'collections' && filtered.length === 0) ||
    (exportDataset === 'events' && eventAlerts.length === 0) ||
    (exportDataset === 'missed' && missedPickups.length === 0);

  return (
    <div className="space-y-6">
      {/* Top 3-Column Summary KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* KPI 1: Total Waste Collected */}
        <div
          className="interactive-card animate-fade-up bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4"
          style={{ animationDelay: '0ms' }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Scale className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>Total Waste Collected</span>
            </div>
            <div className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1.5 tabular-nums">
              <AnimatedNumber value={totalKg} suffix=" kg" />
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 tabular-nums">
              {collectedCount} full · {partialCount} partial · {filtered.length} logs
            </div>
          </div>

          {/* Mini Animated Vertical Volume Bars */}
          <div
            className="flex items-end gap-1.5 h-14 shrink-0 px-1"
            aria-hidden="true"
            title="Waste weight distribution across streams"
          >
            {wasteBreakdown.map((item, idx) => {
              const barHeight = totalKg > 0 ? Math.max(14, Math.round((item.kg / totalKg) * 100)) : 18;
              return (
                <div
                  key={item.type}
                  className="w-2 h-full flex items-end bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden"
                >
                  <div
                    className={`w-full rounded-sm animate-bar-rise ${WASTE_COLOR_MAP[item.type].bar}`}
                    style={{
                      height: `${barHeight}%`,
                      animationDelay: `${idx * 60}ms`,
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* KPI 2: Active Pickups */}
        <div
          className="interactive-card animate-fade-up bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4"
          style={{ animationDelay: '70ms' }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Truck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Active Pickups</span>
            </div>
            <div className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1.5 tabular-nums">
              <AnimatedNumber value={activePickups} />
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 tabular-nums">
              {openEventPickups} event requests · {openMissedPickups} missed
              {activeFleetCount > 0 ? ` · ${activeFleetCount} trucks` : ''}
            </div>
          </div>

          {/* Animated Route Vector Graphic */}
          <svg
            viewBox="0 0 72 48"
            className="w-16 h-12 shrink-0 text-slate-300 dark:text-slate-700"
            aria-hidden="true"
          >
            <path
              d="M6 38 C 20 38, 22 12, 38 14 C 52 16, 52 34, 66 10"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M6 38 C 20 38, 22 12, 38 14 C 52 16, 52 34, 66 10"
              fill="none"
              stroke="#14b8a6"
              strokeWidth="2"
              strokeDasharray="4 4"
              strokeLinecap="round"
              className="animate-route-flow"
            />
            <circle cx="6" cy="38" r="3" fill="#0f766e" />
            <circle cx="38" cy="14" r="3" fill="#f59e0b" />
            <circle cx="66" cy="10" r="3.5" fill="#10b981" />
          </svg>
        </div>

        {/* KPI 3: Resolution Rate */}
        <div
          className="interactive-card animate-fade-up bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4"
          style={{ animationDelay: '140ms' }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Resolution Rate</span>
            </div>
            <div
              className={`font-display text-2xl font-bold mt-1.5 tabular-nums ${
                resolutionRate >= 80
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : resolutionRate >= 50
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-red-700 dark:text-red-400'
              }`}
            >
              <AnimatedNumber value={resolutionRate} suffix="%" />
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 tabular-nums">
              {totalDispatches > 0
                ? `${resolvedDispatches} of ${totalDispatches} dispatches resolved`
                : `${records.length} logs audited`}
            </div>
          </div>

          {/* Animated SVG Progress Ring */}
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90" aria-hidden="true">
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                className="text-slate-100 dark:text-slate-800"
              />
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke={
                  resolutionRate >= 80
                    ? '#10b981'
                    : resolutionRate >= 50
                    ? '#f59e0b'
                    : '#ef4444'
                }
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="animate-ring-draw"
                style={
                  {
                    '--ring-circumference': `${ringCircumference}`,
                    '--ring-offset': `${ringOffset}`,
                  } as React.CSSProperties
                }
              />
            </svg>
            <span className="absolute text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              {resolutionRate}%
            </span>
          </div>
        </div>
      </div>

      {/* Main Audit Card */}
      <div
        className="animate-fade-up bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        style={{ animationDelay: '180ms' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Collection History &amp; Reports
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {filtered.length} matching records · {totalKg.toLocaleString()} kg logged ·{' '}
              <span
                className={
                  missedCount > 0 ? 'text-red-700 dark:text-red-400 font-medium' : ''
                }
              >
                {missedCount} missed pickups
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 print:hidden">
            <select
              value={exportDataset}
              onChange={(e) => setExportDataset(e.target.value as ExportDataset)}
              aria-label="Select audit CSV dataset"
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200"
            >
              <option value="collections">Collection Logs ({filtered.length})</option>
              <option value="events">Event Waste Alerts ({eventAlerts.length})</option>
              <option value="missed">Missed Pickup Reports ({missedPickups.length})</option>
            </select>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exportDisabled}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
          </div>
        </div>

        {/* Interactive Waste Stream Visual Bar */}
        <div className="mb-6 pb-5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Waste Stream Composition (select a stream to filter)
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setDateFilter('');
                  setBlockFilter('all');
                  setStatusFilter('all');
                  setWasteFilter('all');
                  setSearchTerm('');
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Filters
              </button>
            )}
          </div>

          <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex gap-0.5 mb-3">
            {totalKg === 0 ? (
              <div className="w-full h-full bg-slate-200 dark:bg-slate-800" />
            ) : (
              wasteBreakdown
                .filter((item) => item.kg > 0)
                .map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() =>
                      setWasteFilter((prev) => (prev === item.type ? 'all' : item.type))
                    }
                    style={{ width: `${Math.max(4, item.pct)}%` }}
                    title={`${item.type}: ${item.kg} kg (${item.pct}%)`}
                    className={`h-full transition-opacity ${WASTE_COLOR_MAP[item.type].bar} ${
                      wasteFilter !== 'all' && wasteFilter !== item.type
                        ? 'opacity-30'
                        : 'opacity-100'
                    }`}
                  />
                ))
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {wasteBreakdown.map((item) => {
              const selected = wasteFilter === item.type;
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() =>
                    setWasteFilter((prev) => (prev === item.type ? 'all' : item.type))
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap tabular-nums ${
                    selected
                      ? 'bg-slate-900 dark:bg-slate-800 text-white border-teal-500'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-xs ${WASTE_COLOR_MAP[item.type].dot}`} />
                  <span className="font-medium">{item.type}</span>
                  <span className="text-slate-500 dark:text-slate-400 font-mono">
                    {item.kg}kg ({item.pct}%)
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6 print:hidden">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search remarks, vehicle..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
            aria-label="Filter by date"
          />
          <select
            value={blockFilter}
            onChange={(e) => setBlockFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            aria-label="Filter by block"
          >
            <option value="all">All Campus Blocks</option>
            {CAMPUS_BLOCKS.map((b) => (
              <option key={b.name} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            aria-label="Filter by status"
          >
            <option value="all">All Statuses</option>
            {COLLECTION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {/* Records Table with Missed Pickups Highlighted */}
        {filtered.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-500 dark:text-slate-400">
            No collection records match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4">Date &amp; Time</th>
                  <th className="py-2.5 pr-4">Block</th>
                  <th className="py-2.5 pr-4">Waste Type</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4 text-right">Weight</th>
                  <th className="py-2.5 pr-4">Vehicle</th>
                  <th className="py-2.5">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filtered.map((rec) => {
                  const isMissed = rec.status === 'Not Collected';
                  return (
                    <tr
                      key={rec.id}
                      className={`transition-colors ${
                        isMissed
                          ? 'bg-red-50/70 dark:bg-red-950/30 hover:bg-red-50 dark:hover:bg-red-950/45'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="py-3 pr-4 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {rec.recordedDate} · {rec.recordedTime}
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {rec.locationBlock}
                      </td>
                      <td className="py-3 pr-4 text-slate-700 dark:text-slate-300">
                        {rec.wasteType}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${
                            isMissed
                              ? 'text-red-700 dark:text-red-400'
                              : rec.status === 'Partial'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {isMissed ? (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          {isMissed ? 'Missed (Not Collected)' : rec.status}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {rec.weightKg} kg
                      </td>
                      <td className="py-3 pr-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {rec.vehicleNumber || '—'}
                      </td>
                      <td
                        className="py-3 text-slate-600 dark:text-slate-400 max-w-xs truncate"
                        title={rec.remarks}
                      >
                        {rec.remarks || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
