import { useState } from 'react';
import {
  Navigation,
  Truck,
  PauseCircle,
  CheckCircle2,
  MapPin,
  Clock,
  LocateFixed,
} from 'lucide-react';
import {
  CAMPUS_BLOCKS,
  VEHICLE_PRESETS,
  type DriverLocation,
  type RouteStatus,
  type UserRole,
} from '../types';
import { upsertDriverLocation } from '../services/firestoreService';

interface CampusRouteMapProps {
  drivers: DriverLocation[];
  userRole: UserRole;
  isAdmin: boolean;
  uid: string;
  userName: string;
}

export function CampusRouteMap({
  drivers,
  userRole,
  isAdmin,
  uid,
  userName,
}: CampusRouteMapProps) {
  const canControlFleet = isAdmin || userRole === 'worker' || userRole === 'municipality';
  const [selectedDriverId, setSelectedDriverId] = useState<string>(drivers[0]?.id || '');
  const [newVehicle, setNewVehicle] = useState(VEHICLE_PRESETS[0]);
  const [saving, setSaving] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const activeDriver =
    drivers.find((d) => d.id === selectedDriverId) || drivers[0] || null;
  const canEditSelectedDriver =
    isAdmin ||
    userRole === 'municipality' ||
    (userRole === 'worker' && activeDriver?.driverUid === uid);

  const handleMoveToStop = async (stopIndex: number) => {
    if (!canEditSelectedDriver || !activeDriver) return;
    const targetStop = CAMPUS_BLOCKS[stopIndex];
    const nextStop = CAMPUS_BLOCKS[(stopIndex + 1) % CAMPUS_BLOCKS.length];
    setSaving(true);
    setStatusFeedback(null);
    try {
      await upsertDriverLocation({
        driverId: activeDriver.id,
        driverUid: activeDriver.driverUid,
        driverName: activeDriver.driverName,
        vehicleNumber: activeDriver.vehicleNumber,
        routeStatus: 'Active',
        currentStop: targetStop.name,
        nextStop: nextStop.name,
        posX: targetStop.posX,
        posY: targetStop.posY,
        etaMinutes: Math.max(2, (stopIndex % 4) * 3 + 4),
        loadPercent: Math.min(95, Math.max(15, activeDriver.loadPercent + 6)),
        isNew: false,
      });
      setStatusFeedback(`Updated ${activeDriver.vehicleNumber} to ${targetStop.name}.`);
    } finally {
      setSaving(false);
    }
  };

  const handleAdvanceNextStop = async () => {
    if (!canEditSelectedDriver || !activeDriver) return;
    const currIdx = CAMPUS_BLOCKS.findIndex((b) => b.name === activeDriver.currentStop);
    const nextIdx = currIdx >= 0 ? (currIdx + 1) % CAMPUS_BLOCKS.length : 0;
    await handleMoveToStop(nextIdx);
  };

  const handleChangeStatus = async (routeStatus: RouteStatus) => {
    if (!canEditSelectedDriver || !activeDriver) return;
    setSaving(true);
    setStatusFeedback(null);
    try {
      await upsertDriverLocation({
        driverId: activeDriver.id,
        driverUid: activeDriver.driverUid,
        driverName: activeDriver.driverName,
        vehicleNumber: activeDriver.vehicleNumber,
        routeStatus,
        currentStop: activeDriver.currentStop,
        nextStop: activeDriver.nextStop,
        posX: activeDriver.posX,
        posY: activeDriver.posY,
        etaMinutes: routeStatus === 'Completed' ? 0 : activeDriver.etaMinutes,
        loadPercent: routeStatus === 'Completed' ? 10 : activeDriver.loadPercent,
        isNew: false,
      });
      setStatusFeedback(`Route status set to ${routeStatus}.`);
    } finally {
      setSaving(false);
    }
  };

  const handleRegisterMyVehicle = async () => {
    if (!canControlFleet) return;
    setSaving(true);
    setStatusFeedback(null);
    try {
      const driverId = `driver_${uid.slice(0, 20)}`;
      const start = CAMPUS_BLOCKS[0];
      const next = CAMPUS_BLOCKS[1];
      await upsertDriverLocation({
        driverId,
        driverUid: uid,
        driverName: userName,
        vehicleNumber: newVehicle,
        routeStatus: 'Active',
        currentStop: start.name,
        nextStop: next.name,
        posX: start.posX,
        posY: start.posY,
        etaMinutes: 5,
        loadPercent: 20,
        isNew: !drivers.some((d) => d.id === driverId),
      });
      setSelectedDriverId(driverId);
      setStatusFeedback(`Vehicle ${newVehicle} is now broadcasting live location.`);
    } finally {
      setSaving(false);
    }
  };

  const routePoints = [...CAMPUS_BLOCKS, { posX: 90, posY: 85 }]
    .map((s) => `${s.posX},${s.posY}`)
    .join(' ');

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Interactive Map Canvas */}
        <div className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Real-Time Campus &amp; Municipal Route Map
                </h3>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                  Live GPS Sync
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {canEditSelectedDriver
                  ? 'Select any campus block node to update your vehicle position or advance the route.'
                  : 'Watching active collection vehicles across campus stops and transfer gate.'}
              </p>
            </div>
            {canControlFleet && (
              <div className="flex items-center gap-2">
                <select
                  value={newVehicle}
                  onChange={(e) => setNewVehicle(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-mono"
                >
                  {VEHICLE_PRESETS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleRegisterMyVehicle}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  Start Broadcast
                </button>
              </div>
            )}
          </div>

          {/* Vector Campus Map */}
          <div className="relative w-full aspect-[16/10] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full"
              aria-label="Campus waste collection route map"
            >
              <defs>
                <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
                  <path
                    d="M 10 0 L 0 0 0 10"
                    fill="none"
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                    strokeWidth="0.25"
                  />
                </pattern>
              </defs>
              <rect width="100" height="100" fill="url(#grid)" />

              <polyline
                points={routePoints}
                fill="none"
                stroke="currentColor"
                className="text-slate-300 dark:text-slate-700"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points={routePoints}
                fill="none"
                stroke="#14b8a6"
                strokeWidth="0.65"
                strokeDasharray="1.8 1.8"
                strokeLinecap="round"
                className="animate-route-flow"
              />

              <rect x="86" y="80" width="9" height="9" rx="1.5" fill="#1E293B" />
            </svg>

            <div
              className="absolute -translate-x-1/2 translate-y-4 pointer-events-none text-[10px] font-medium text-slate-700 dark:text-slate-200 bg-white/90 dark:bg-slate-900/90 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 whitespace-nowrap"
              style={{ left: '90%', top: '85%' }}
            >
              Municipal Depot
            </div>

            {CAMPUS_BLOCKS.map((stop, idx) => {
              const isCurrent = activeDriver?.currentStop === stop.name;
              const isNext = activeDriver?.nextStop === stop.name;
              return (
                <button
                  key={stop.name}
                  type="button"
                  disabled={!canEditSelectedDriver || saving}
                  onClick={() => handleMoveToStop(idx)}
                  style={{ left: `${stop.posX}%`, top: `${stop.posY}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 group focus:outline-none ${
                    canEditSelectedDriver ? 'cursor-pointer' : 'cursor-default'
                  }`}
                  title={`${stop.name} (${stop.zone}) · Scheduled ${stop.scheduledTime}`}
                >
                  <div
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-transform ${
                      isCurrent
                        ? 'bg-teal-700 border-white ring-2 ring-teal-700 scale-110'
                        : isNext
                        ? 'bg-amber-500 border-white ring-2 ring-amber-400'
                        : 'bg-white dark:bg-slate-800 border-slate-500 dark:border-slate-400 group-hover:border-teal-700'
                    }`}
                  />
                  <span className="block mt-1 px-1.5 py-0.5 text-[10px] font-medium text-slate-800 dark:text-slate-200 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded whitespace-nowrap shadow-xs">
                    {stop.name}
                  </span>
                </button>
              );
            })}

            {drivers.map((drv) => {
              const isSelected = activeDriver?.id === drv.id;
              return (
                <button
                  key={drv.id}
                  type="button"
                  onClick={() => setSelectedDriverId(drv.id)}
                  style={{ left: `${drv.posX}%`, top: `${drv.posY}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-20 transition-all duration-500 ease-out"
                  title={`${drv.vehicleNumber} · ${drv.driverName}`}
                >
                  <div
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium shadow-sm border whitespace-nowrap ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                        : 'bg-teal-700 text-white border-teal-800'
                    }`}
                  >
                    <Truck className="w-3.5 h-3.5 shrink-0" />
                    <span>{drv.vehicleNumber}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {statusFeedback && (
            <p className="mt-3 text-xs font-medium text-teal-800 dark:text-teal-400">
              {statusFeedback}
            </p>
          )}
        </div>

        {/* Right: Active Fleet Telemetry & Driver Controls */}
        <div className="xl:col-span-4 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Active Fleet Vehicles ({drivers.length})
            </h3>
            {drivers.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No active drivers broadcasting yet.
              </div>
            ) : (
              <div className="space-y-3">
                {drivers.map((drv) => {
                  const selected = activeDriver?.id === drv.id;
                  return (
                    <button
                      key={drv.id}
                      type="button"
                      onClick={() => setSelectedDriverId(drv.id)}
                      className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                        selected
                          ? 'border-teal-700 dark:border-teal-500 bg-teal-50/40 dark:bg-teal-950/40'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-950'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {drv.vehicleNumber}
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            drv.routeStatus === 'Active'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : drv.routeStatus === 'At Stop'
                              ? 'text-teal-700 dark:text-teal-400'
                              : drv.routeStatus === 'Paused'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {drv.routeStatus}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                        Driver: {drv.driverName}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-2 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {drv.currentStop}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          ETA {drv.etaMinutes} min
                        </span>
                      </div>
                      <div className="mt-2">
                        <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1 tabular-nums">
                          <span>Truck Load</span>
                          <span>{drv.loadPercent}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              drv.loadPercent > 80 ? 'bg-amber-600' : 'bg-teal-700'
                            }`}
                            style={{ width: `${drv.loadPercent}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {activeDriver && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Selected Telemetry</div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {activeDriver.vehicleNumber} · {activeDriver.driverName}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Current:{' '}
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {activeDriver.currentStop}
                  </span>
                  {' · '}
                  Next:{' '}
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {activeDriver.nextStop}
                  </span>
                </div>
              </div>

              {canEditSelectedDriver && (
                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleAdvanceNextStop}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Advance to Next Stop ({activeDriver.nextStop})
                  </button>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleChangeStatus('At Stop')}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      At Stop
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleChangeStatus('Paused')}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 rounded-lg hover:bg-amber-100 transition-colors"
                    >
                      <PauseCircle className="w-3.5 h-3.5" />
                      Pause
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleChangeStatus('Completed')}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 rounded-lg hover:bg-emerald-100 transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
