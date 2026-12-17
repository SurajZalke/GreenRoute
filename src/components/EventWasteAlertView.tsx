import { useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  Phone,
  Send,
  Truck,
  UserCheck,
  Clock,
} from 'lucide-react';
import {
  CAMPUS_BLOCKS,
  EVENT_TYPES,
  WASTE_TYPES,
  type EventAlertStatus,
  type EventType,
  type EventWasteAlert,
  type UserRole,
  type WasteType,
} from '../types';
import {
  createEventWasteAlert,
  getEventAlertPhone,
  updateEventAlertStatus,
} from '../services/firestoreService';

interface EventWasteAlertViewProps {
  uid: string;
  userName: string;
  userRole: UserRole;
  isAdmin: boolean;
  alerts: EventWasteAlert[];
}

export function EventWasteAlertView({
  uid,
  userName,
  userRole,
  isAdmin,
  alerts,
}: EventWasteAlertViewProps) {
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [eventName, setEventName] = useState('');
  const [eventType, setEventType] = useState<EventType>('Fest');
  const [eventDate, setEventDate] = useState(tomorrow);
  const [expectedWasteAmount, setExpectedWasteAmount] = useState('120 kg (10 extra bins)');
  const [wasteTypes, setWasteTypes] = useState<WasteType[]>(['Wet', 'Dry', 'Plastic']);
  const [locationBlock, setLocationBlock] = useState('Auditorium');
  const [contactPerson, setContactPerson] = useState(userName);
  const [contactPhone, setContactPhone] = useState('');
  const [requestedPickupBy, setRequestedPickupBy] = useState(`${tomorrow} 19:00`);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const [revealedPhones, setRevealedPhones] = useState<Record<string, string>>({});
  const [driverInputs, setDriverInputs] = useState<Record<string, string>>({});
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

  const canManageAlerts = isAdmin || userRole === 'municipality' || userRole === 'worker';

  const toggleWasteType = (wt: WasteType) => {
    setWasteTypes((prev) =>
      prev.includes(wt) ? prev.filter((item) => item !== wt) : [...prev, wt].slice(0, 5)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      await createEventWasteAlert({
        uid,
        eventName,
        eventType,
        eventDate,
        expectedWasteAmount,
        wasteTypes: wasteTypes.length > 0 ? wasteTypes : ['Mixed'],
        locationBlock,
        contactPerson,
        contactPhone,
        requestedPickupBy,
      });
      setEventName('');
      setContactPhone('');
      setBanner('Extra pickup alert sent to Municipality and Drivers via Push, Email & SMS feed.');
    } finally {
      setSaving(false);
    }
  };

  const handleRevealPhone = async (alertId: string) => {
    const phone = await getEventAlertPhone(alertId);
    setRevealedPhones((prev) => ({ ...prev, [alertId]: phone || 'Unavailable' }));
  };

  const handleStatusAction = async (
    alert: EventWasteAlert,
    nextStatus: EventAlertStatus
  ) => {
    setSaving(true);
    try {
      await updateEventAlertStatus(
        alert.id,
        uid,
        alert.eventName,
        nextStatus,
        driverInputs[alert.id] ?? alert.assignedDriverName,
        noteInputs[alert.id] ?? alert.municipalityNotes
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Raise Event Extra Pickup Form */}
      <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-1">
          <CalendarPlus className="w-5 h-5 text-teal-700 dark:text-teal-400" />
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Schedule Extra Event Pickup
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
          Notify the municipality in advance for fests, seminars, sports days, or large campus gatherings.
        </p>

        {banner && (
          <div className="mb-5 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{banner}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Event Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                placeholder="e.g. Spring Tech Fest"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Event Type
              </label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as EventType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Event Date(s)
              </label>
              <input
                type="text"
                required
                maxLength={40}
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                placeholder="YYYY-MM-DD or range"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
              />
            </div>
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
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Expected Extra Waste (kg or extra bins)
            </label>
            <input
              type="text"
              required
              maxLength={60}
              value={expectedWasteAmount}
              onChange={(e) => setExpectedWasteAmount(e.target.value)}
              placeholder="e.g. 150 kg or 12 extra bins"
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Waste Types Expected
            </label>
            <div className="flex flex-wrap gap-2">
              {WASTE_TYPES.map((wt) => {
                const checked = wasteTypes.includes(wt);
                return (
                  <button
                    key={wt}
                    type="button"
                    onClick={() => toggleWasteType(wt)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      checked
                        ? 'bg-teal-700 text-white border-teal-700 dark:bg-teal-600 dark:border-teal-600'
                        : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500'
                    }`}
                  >
                    {wt}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Contact Person
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Contact Phone (for SMS/Dispatch)
              </label>
              <input
                type="tel"
                required
                minLength={4}
                maxLength={25}
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+91 98XXX XXXXX"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Extra Pickup Requested By (Date &amp; Time)
            </label>
            <input
              type="text"
              required
              maxLength={50}
              value={requestedPickupBy}
              onChange={(e) => setRequestedPickupBy(e.target.value)}
              placeholder="e.g. 2026-12-19 20:30"
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            {saving ? 'Sending Alert...' : 'Send Event Alert to Municipality'}
          </button>
        </form>
      </div>

      {/* Event Alerts Status Queue */}
      <div className="lg:col-span-7 space-y-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            Scheduled Event Waste Alerts ({alerts.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-5">
            Track status progression from Sent to Acknowledged, Dispatched, and Completed.
          </p>

          {alerts.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
              <Clock className="w-6 h-6 text-slate-400 dark:text-slate-500 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No event alerts scheduled
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Submit an event alert on the left to request extra municipal bins and pickup.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {alerts.map((alert) => {
                const canViewPhone = canManageAlerts || alert.createdBy === uid;
                return (
                  <div
                    key={alert.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/50 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span>{alert.eventType}</span>
                          <span aria-hidden="true">·</span>
                          <span>{alert.locationBlock}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{alert.eventDate}</span>
                        </div>
                        <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                          {alert.eventName}
                        </h4>
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${
                          alert.status === 'Completed'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : alert.status === 'Dispatched'
                            ? 'text-teal-700 dark:text-teal-400'
                            : alert.status === 'Acknowledged'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        Status: {alert.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <div>
                        Expected Waste:{' '}
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {alert.expectedWasteAmount}
                        </span>
                      </div>
                      <div>
                        Pickup By:{' '}
                        <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {alert.requestedPickupBy}
                        </span>
                      </div>
                      <div>
                        Types:{' '}
                        <span className="text-slate-900 dark:text-slate-100">
                          {alert.wasteTypes.join(', ')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span>
                          Lead:{' '}
                          <span className="text-slate-900 dark:text-slate-100">
                            {alert.contactPerson}
                          </span>
                        </span>
                        {canViewPhone && (
                          revealedPhones[alert.id] ? (
                            <span className="font-mono text-teal-800 dark:text-teal-300">
                              {revealedPhones[alert.id]}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRevealPhone(alert.id)}
                              className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 hover:underline font-medium whitespace-nowrap"
                            >
                              <Phone className="w-3 h-3" />
                              Phone
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {alert.assignedDriverName && (
                      <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                        <span>Assigned Driver: {alert.assignedDriverName}</span>
                      </div>
                    )}
                    {alert.municipalityNotes && (
                      <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                        Municipal Note: {alert.municipalityNotes}
                      </div>
                    )}

                    {canManageAlerts && alert.status !== 'Completed' && (
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="Assign driver or vehicle"
                            value={driverInputs[alert.id] ?? alert.assignedDriverName}
                            onChange={(e) =>
                              setDriverInputs((p) => ({ ...p, [alert.id]: e.target.value }))
                            }
                            className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                          />
                          <input
                            type="text"
                            placeholder="Municipality dispatch note"
                            value={noteInputs[alert.id] ?? alert.municipalityNotes}
                            onChange={(e) =>
                              setNoteInputs((p) => ({ ...p, [alert.id]: e.target.value }))
                            }
                            className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                          />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {alert.status === 'Sent' && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleStatusAction(alert, 'Acknowledged')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors whitespace-nowrap"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              Acknowledge
                            </button>
                          )}
                          {(alert.status === 'Sent' || alert.status === 'Acknowledged') && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleStatusAction(alert, 'Dispatched')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              Dispatch Pickup
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleStatusAction(alert, 'Completed')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Mark Completed
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
