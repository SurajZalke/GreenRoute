import { useState } from 'react';
import { CheckCircle2, AlertTriangle, Clock, Camera } from 'lucide-react';
import {
  CAMPUS_BLOCKS,
  COLLECTION_STATUSES,
  VEHICLE_PRESETS,
  WASTE_TYPES,
  type CollectionRecord,
  type CollectionStatus,
  type WasteType,
} from '../types';
import { createCollectionRecord } from '../services/firestoreService';

interface RecordCollectionViewProps {
  uid: string;
  userName: string;
  records: CollectionRecord[];
}

export function RecordCollectionView({ uid, userName, records }: RecordCollectionViewProps) {
  const now = new Date();
  const [recordedDate, setRecordedDate] = useState(now.toISOString().slice(0, 10));
  const [recordedTime, setRecordedTime] = useState(now.toTimeString().slice(0, 5));
  const [locationBlock, setLocationBlock] = useState(CAMPUS_BLOCKS[0].name);
  const [wasteType, setWasteType] = useState<WasteType>('Wet');
  const [status, setStatus] = useState<CollectionStatus>('Collected');
  const [vehicleNumber, setVehicleNumber] = useState(VEHICLE_PRESETS[0]);
  const [weightKg, setWeightKg] = useState('45');
  const [remarks, setRemarks] = useState('');
  const [photoName, setPhotoName] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await createCollectionRecord({
        uid,
        userName,
        recordedDate,
        recordedTime,
        locationBlock,
        wasteType,
        status,
        vehicleNumber,
        weightKg: Number(weightKg) || 0,
        remarks,
        photoName,
      });
      setRemarks('');
      setPhotoName('');
      setFeedback(`Collection logged for ${locationBlock} (${status}).`);
    } finally {
      setSaving(false);
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayRecords = records.filter((r) => r.recordedDate === todayStr);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Fast Form with Dropdowns */}
      <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Record Daily Collection
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-6">
          Fast block-level pickup logging with auto-filled timestamp and dropdown presets.
        </p>

        {feedback && (
          <div className="mb-5 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Date
              </label>
              <input
                type="date"
                required
                value={recordedDate}
                onChange={(e) => setRecordedDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Time
              </label>
              <input
                type="time"
                required
                value={recordedTime}
                onChange={(e) => setRecordedTime(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Location or Block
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
                Collection Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CollectionStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {COLLECTION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Vehicle Number (optional)
              </label>
              <select
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
              >
                <option value="">Not assigned</option>
                {VEHICLE_PRESETS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Est. Weight (kg)
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Remarks (optional)
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Bin condition, segregation quality, or gate access notes"
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Photo Reference (optional)
            </label>
            <label className="flex items-center gap-2 px-3 py-2 text-xs text-slate-600 dark:text-slate-400 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer hover:border-teal-700 dark:hover:border-teal-500">
              <Camera className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <span className="truncate">
                {photoName || 'Attach bin inspection photo filename'}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setPhotoName(file.name.slice(0, 120));
                }}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors disabled:opacity-60"
          >
            {saving ? 'Saving Record...' : 'Save Collection Record'}
          </button>
        </form>
      </div>

      {/* Today's Collection Log */}
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Today&apos;s Recorded Pickups
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {todayStr} · {todayRecords.length} entries logged today
            </p>
          </div>
        </div>

        {todayRecords.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
            <Clock className="w-6 h-6 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No pickups logged for today yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Use the form on the left to record today&apos;s first block collection.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4">Time</th>
                  <th className="py-2.5 pr-4">Block</th>
                  <th className="py-2.5 pr-4">Waste</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4 text-right">Weight</th>
                  <th className="py-2.5">Vehicle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {todayRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                    <td className="py-3 pr-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      {rec.recordedTime}
                    </td>
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                      {rec.locationBlock}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">
                      {rec.wasteType}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          rec.status === 'Collected'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : rec.status === 'Partial'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {rec.status === 'Collected' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        {rec.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                      {rec.weightKg} kg
                    </td>
                    <td className="py-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                      {rec.vehicleNumber || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
