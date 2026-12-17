import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  Database,
  MapPin,
  Navigation,
  Truck,
} from 'lucide-react';
import {
  formatRoleLabel,
  type CollectionRecord,
  type DriverLocation,
  type EventWasteAlert,
  type MissedPickupReport,
  type NotificationDispatch,
  type UserProfile,
  type WorkspaceTab,
} from '../types';
import { CollectionChart } from './CollectionChart';
import { AnimatedNumber } from './AnimatedNumber';
import {
  seedSampleCampusData,
  updateEventAlertStatus,
  updateMissedPickupStatus,
} from '../services/firestoreService';

interface DashboardViewProps {
  profile: UserProfile;
  isBootstrapAdmin: boolean;
  records: CollectionRecord[];
  eventAlerts: EventWasteAlert[];
  missedPickups: MissedPickupReport[];
  drivers: DriverLocation[];
  notifications: NotificationDispatch[];
  onNavigate: (tab: WorkspaceTab) => void;
}

export function DashboardView({
  profile,
  isBootstrapAdmin,
  records,
  eventAlerts,
  missedPickups,
  drivers,
  notifications,
  onNavigate,
}: DashboardViewProps) {
  const [seeding, setSeeding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayRecords = records.filter((r) => r.recordedDate === todayStr);
  const todayCollected = todayRecords.filter((r) => r.status === 'Collected').length;
  const todayPartial = todayRecords.filter((r) => r.status === 'Partial').length;
  const todayMissed = todayRecords.filter((r) => r.status === 'Not Collected').length;

  const todaySummaryLabel =
    todayRecords.length === 0
      ? 'Pending'
      : todayMissed > 0
      ? 'Attention Needed'
      : todayPartial > 0
      ? 'Partially Collected'
      : 'Collected';

  const openEvents = eventAlerts.filter((e) => e.status !== 'Completed');
  const openMissed = missedPickups.filter((m) => m.status !== 'Resolved');
  const primaryDriver = drivers[0] || null;
  const canActAsStaff =
    isBootstrapAdmin || profile.role === 'worker' || profile.role === 'municipality';

  const isEmpty =
    records.length === 0 &&
    eventAlerts.length === 0 &&
    missedPickups.length === 0 &&
    drivers.length === 0;

  return (
    <div className="space-y-6">
      {/* Empty Workspace Helper */}
      {isEmpty && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Welcome to GreenRoute Campus Portal
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Load sample campus collection logs, active driver routes, and an upcoming event alert to explore all dashboards right away, or start recording directly.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={async () => {
              setSeeding(true);
              try {
                await seedSampleCampusData(profile.uid, profile.displayName, canActAsStaff);
              } finally {
                setSeeding(false);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
          >
            <Database className="w-4 h-4" />
            {seeding ? 'Loading Sample Data...' : 'Load Sample Campus Data'}
          </button>
        </div>
      )}

      {/* Role Context Hero & Quick Actions */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{formatRoleLabel(profile.role)} Dashboard</span>
            <span aria-hidden="true">·</span>
            <span>{profile.blockOrZone}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{todayStr}</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {profile.role === 'worker'
              ? 'Active Route & Assigned Pickups'
              : profile.role === 'municipality'
              ? 'Municipal Sanitation Command'
              : 'Campus Waste Operations Overview'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('record')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
          >
            <ClipboardCheck className="w-4 h-4" />
            Record Collection
          </button>
          <button
            type="button"
            onClick={() => onNavigate('events')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            <CalendarPlus className="w-4 h-4" />
            Raise Event Alert
          </button>
          <button
            type="button"
            onClick={() => onNavigate('missed')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/60 transition-colors whitespace-nowrap"
          >
            <AlertTriangle className="w-4 h-4" />
            Report Missed Pickup
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          className="interactive-card animate-fade-up bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
          style={{ animationDelay: '0ms' }}
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Today&apos;s Collection Status
          </div>
          <div
            className={`font-display text-xl font-bold mt-1.5 ${
              todaySummaryLabel === 'Collected'
                ? 'text-emerald-700 dark:text-emerald-400'
                : todaySummaryLabel === 'Attention Needed'
                ? 'text-red-700 dark:text-red-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {todaySummaryLabel}
          </div>
          <div className="mt-2.5 w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex gap-0.5">
            {todayRecords.length === 0 ? (
              <div className="w-full h-full bg-slate-200 dark:bg-slate-800" />
            ) : (
              <>
                {todayCollected > 0 && (
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${(todayCollected / todayRecords.length) * 100}%` }}
                  />
                )}
                {todayPartial > 0 && (
                  <div
                    className="h-full bg-amber-500"
                    style={{ width: `${(todayPartial / todayRecords.length) * 100}%` }}
                  />
                )}
                {todayMissed > 0 && (
                  <div
                    className="h-full bg-red-500"
                    style={{ width: `${(todayMissed / todayRecords.length) * 100}%` }}
                  />
                )}
              </>
            )}
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-2 tabular-nums">
            {todayCollected} collected · {todayPartial} partial · {todayMissed} missed
          </div>
        </div>

        <div
          className="interactive-card animate-fade-up bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
          style={{ animationDelay: '60ms' }}
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">Pending Event Alerts</div>
          <div className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 mt-1.5 tabular-nums">
            <AnimatedNumber value={openEvents.length} />
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-2 truncate">
            {openEvents[0]
              ? `Next: ${openEvents[0].eventName} (${openEvents[0].status})`
              : 'No upcoming extra pickups'}
          </div>
        </div>

        <div
          className="interactive-card animate-fade-up bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
          style={{ animationDelay: '120ms' }}
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">Open Missed Pickups</div>
          <div
            className={`font-display text-xl font-bold mt-1.5 tabular-nums ${
              openMissed.length > 0
                ? 'text-red-700 dark:text-red-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            <AnimatedNumber value={openMissed.length} />
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-2 truncate">
            {openMissed[0]
              ? `Latest: ${openMissed[0].locationBlock} (${openMissed[0].urgency})`
              : 'All blocks cleared'}
          </div>
        </div>

        <div
          className="interactive-card animate-fade-up bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5"
          style={{ animationDelay: '180ms' }}
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">Live Fleet Tracker</div>
          <div className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 mt-1.5 tabular-nums">
            <AnimatedNumber value={drivers.length} suffix=" Active" />
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-2 truncate">
            {primaryDriver
              ? `${primaryDriver.vehicleNumber} at ${primaryDriver.currentStop} (${primaryDriver.etaMinutes}m)`
              : 'No live vehicles broadcasting'}
          </div>
        </div>
      </div>

      {/* Role-Specific Priority Operations Panel */}
      {profile.role === 'worker' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Driver Dispatch &amp; Route Queue
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Update your live vehicle coordinates or resolve missed and extra event pickups.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tracking')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
            >
              <Navigation className="w-3.5 h-3.5" />
              Open Live GPS Broadcast
            </button>
          </div>

          {openMissed.length === 0 && openEvents.length === 0 ? (
            <div className="py-6 text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg text-center">
              No pending missed pickups or extra event dispatches right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {openMissed.slice(0, 4).map((rep) => (
                <div
                  key={rep.id}
                  className="p-4 rounded-lg border border-red-200 dark:border-red-900 bg-red-50/30 dark:bg-red-950/30 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Missed: {rep.locationBlock} ({rep.wasteType})
                    </span>
                    <span className="text-red-700 dark:text-red-400 font-medium">
                      {rep.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{rep.description}</p>
                  <button
                    type="button"
                    disabled={busyId === rep.id}
                    onClick={async () => {
                      setBusyId(rep.id);
                      try {
                        await updateMissedPickupStatus(
                          rep.id,
                          profile.uid,
                          rep.locationBlock,
                          'Resolved',
                          primaryDriver?.vehicleNumber || 'MH-12-WM-104',
                          'Cleared by field crew.'
                        );
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 rounded-md hover:bg-emerald-100"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Mark Cleared
                  </button>
                </div>
              ))}
              {openEvents.slice(0, 4).map((ev) => (
                <div
                  key={ev.id}
                  className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Event: {ev.eventName} · {ev.locationBlock}
                    </span>
                    <span className="text-teal-700 dark:text-teal-400 font-medium">
                      {ev.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Est: {ev.expectedWasteAmount} · Pickup by {ev.requestedPickupBy}
                  </p>
                  <button
                    type="button"
                    disabled={busyId === ev.id}
                    onClick={async () => {
                      setBusyId(ev.id);
                      try {
                        await updateEventAlertStatus(
                          ev.id,
                          profile.uid,
                          ev.eventName,
                          'Completed',
                          profile.displayName,
                          'Extra event pickup completed.'
                        );
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-900 rounded-md hover:bg-teal-100"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    Complete Extra Pickup
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Split: 7-Day Chart + Upcoming Events & Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 space-y-6">
          <CollectionChart records={records} />

          {/* Live Driver Summary Strip */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between gap-4 mb-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Real-Time Driver Locations
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('tracking')}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                Open Live Map
              </button>
            </div>
            {drivers.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No active vehicles broadcasting right now.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {drivers.map((drv) => (
                  <div
                    key={drv.id}
                    className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {drv.vehicleNumber}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        At {drv.currentStop} → {drv.nextStop}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                        {drv.etaMinutes}m ETA
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {drv.loadPercent}% load
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Upcoming Events + Recent Alerts */}
        <div className="xl:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Upcoming Events &amp; Alert Status
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('events')}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                Manage All
              </button>
            </div>

            {eventAlerts.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                No upcoming event waste alerts logged yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {eventAlerts.slice(0, 4).map((ev) => (
                  <div key={ev.id} className="py-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {ev.eventName}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          ev.status === 'Completed'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : ev.status === 'Dispatched'
                            ? 'text-teal-700 dark:text-teal-400'
                            : ev.status === 'Acknowledged'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {ev.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {ev.eventType} · {ev.locationBlock} · {ev.expectedWasteAmount}
                    </div>
                    {canActAsStaff && ev.status === 'Sent' && (
                      <button
                        type="button"
                        disabled={busyId === ev.id}
                        onClick={async () => {
                          setBusyId(ev.id);
                          try {
                            await updateEventAlertStatus(
                              ev.id,
                              profile.uid,
                              ev.eventName,
                              'Acknowledged',
                              ev.assignedDriverName,
                              'Acknowledged from dashboard.'
                            );
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="mt-1 px-2.5 py-1 text-[11px] font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900 rounded-md hover:bg-amber-100"
                      >
                        Acknowledge Alert
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Recent Push, Email &amp; SMS Alerts
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('alerts')}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                Send Reminder
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                No notifications sent yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {notifications.slice(0, 4).map((n) => (
                  <div key={n.id} className="py-2.5 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {n.title}
                      </span>
                      <span className="text-[11px] text-teal-700 dark:text-teal-400 font-medium">
                        {n.channel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {n.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
