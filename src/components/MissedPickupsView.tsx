import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Truck } from 'lucide-react';
import {
  CAMPUS_BLOCKS,
  VEHICLE_PRESETS,
  WASTE_TYPES,
  type MissedPickupReport,
  type MissedStatus,
  type MissedUrgency,
  type UserRole,
  type WasteType,
} from '../types';
import {
  createMissedPickupReport,
  updateMissedPickupStatus,
} from '../services/firestoreService';

interface MissedPickupsViewProps {
  uid: string;
  userName: string;
  userRole: UserRole;
  isAdmin: boolean;
  reports: MissedPickupReport[];
}

export function MissedPickupsView({
  uid,
  userName,
  userRole,
  isAdmin,
  reports,
}: MissedPickupsViewProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [locationBlock, setLocationBlock] = useState(CAMPUS_BLOCKS[0].name);
  const [wasteType, setWasteType] = useState<WasteType>('Wet');
  const [scheduledDate, setScheduledDate] = useState(today);
  const [urgency, setUrgency] = useState<MissedUrgency>('High');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const [vehicleInputs, setVehicleInputs] = useState<Record<string, string>>({});
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

  const canResolve = isAdmin || userRole === 'municipality' || userRole === 'worker';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      await createMissedPickupReport({
        uid,
        reporterName: userName,
        locationBlock,
        wasteType,
        scheduledDate,
        urgency,
        description,
      });
      setDescription('');
      setBanner(`Missed pickup reported for ${locationBlock}. Drivers and Municipality notified.`);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (report: MissedPickupReport, status: MissedStatus) => {
    setSaving(true);
    try {
      await updateMissedPickupStatus(
        report.id,
        uid,
        report.locationBlock,
        status,
        vehicleInputs[report.id] || report.assignedVehicle || VEHICLE_PRESETS[0],
        noteInputs[report.id] ?? report.resolutionNote
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-1">
          <AlertTriangle className="w-5 h-5 text-red-700 dark:text-red-400" />
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Report Missed Pickup
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
          Flag an uncollected bin or skipped route. Instant push, email &amp; SMS alerts go to active drivers.
        </p>

        {banner && (
          <div className="mb-5 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{banner}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Location / Block
            </label>
            <select
              value={locationBlock}
              onChange={(e) => setLocationBlock(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {CAMPUS_BLOCKS.map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name} ({b.zone})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Waste Type
              </label>
              <select
                value={wasteType}
                onChange={(e) => setWasteType(e.target.value as WasteType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {WASTE_TYPES.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Urgency
              </label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as MissedUrgency)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="Normal">Normal</option>
                <option value="High">High</option>
                <option value="Critical">Critical (Overflowing)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Scheduled Pickup Date
            </label>
            <input
              type="date"
              required
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Details &amp; Bin Location
            </label>
            <textarea
              required
              rows={3}
              minLength={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Rear service gate bins missed during 08:30 shift; wet waste overflowing."
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full px-4 py-2.5 text-sm font-medium text-white bg-red-700 dark:bg-red-600 rounded-lg hover:bg-red-800 dark:hover:bg-red-500 transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {saving ? 'Submitting Report...' : 'Submit Missed Pickup Report'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
          Missed Pickup Queue ({reports.length})
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-5">
          Open missed pickups are prioritized for immediate vehicle re-routing.
        </p>

        {reports.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Zero missed pickups reported
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              All campus blocks are currently on schedule.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className={`p-4 rounded-xl border space-y-2.5 ${
                  rep.status === 'Reported'
                    ? 'border-red-200 dark:border-red-900/70 bg-red-50/30 dark:bg-red-950/20'
                    : rep.status === 'Dispatched'
                    ? 'border-amber-200 dark:border-amber-900/70 bg-amber-50/30 dark:bg-amber-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                      {rep.locationBlock}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{rep.wasteType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{rep.scheduledDate}</span>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      rep.status === 'Resolved'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : rep.status === 'Dispatched'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {rep.status} ({rep.urgency})
                  </span>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {rep.description}
                </p>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Reported by {rep.reporterName}
                  {rep.assignedVehicle ? ` · Vehicle: ${rep.assignedVehicle}` : ''}
                </div>

                {rep.resolutionNote && (
                  <div className="text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    Resolution Note: {rep.resolutionNote}
                  </div>
                )}

                {canResolve && rep.status !== 'Resolved' && (
                  <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-800 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={vehicleInputs[rep.id] ?? (rep.assignedVehicle || VEHICLE_PRESETS[0])}
                        onChange={(e) =>
                          setVehicleInputs((p) => ({ ...p, [rep.id]: e.target.value }))
                        }
                        className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono"
                      >
                        {VEHICLE_PRESETS.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Dispatch / resolution note"
                        value={noteInputs[rep.id] ?? rep.resolutionNote}
                        onChange={(e) =>
                          setNoteInputs((p) => ({ ...p, [rep.id]: e.target.value }))
                        }
                        className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {rep.status === 'Reported' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleUpdate(rep, 'Dispatched')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-amber-700 dark:bg-amber-600 rounded-lg hover:bg-amber-800 dark:hover:bg-amber-500 transition-colors whitespace-nowrap"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          Dispatch Driver
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleUpdate(rep, 'Resolved')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Mark Resolved
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
