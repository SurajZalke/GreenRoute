import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Building2,
  CheckCircle2,
  Database,
  LogOut,
  MailCheck,
  Moon,
  Radio,
  ShieldCheck,
  Sun,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  CAMPUS_BLOCKS,
  formatRoleLabel,
  type AuthorizedEmail,
  type CampusSettings,
  type MissedUrgency,
  type RoleRequest,
  type UserPrivateContact,
  type UserProfile,
  type UserRole,
} from '../types';
import {
  dispatchNotificationAlert,
  getBrowserPushPermission,
  removeAuthorizedEmail,
  requestBrowserPushPermission,
  reviewRoleRequest,
  saveCampusSettings,
  seedSampleCampusData,
  triggerBrowserPush,
  updateAdminOwnRole,
  updateUserPreferences,
  updateUserPushPreference,
  upsertAuthorizedEmail,
} from '../services/firestoreService';
import { logoutUser } from '../firebase';

interface SettingsProfileViewProps {
  profile: UserProfile;
  contact: UserPrivateContact;
  isBootstrapAdmin: boolean;
  campusSettings: CampusSettings | null;
  roleRequests: RoleRequest[];
  authorizedEmails: AuthorizedEmail[];
  hasAnyRecords: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: (nextTheme: 'light' | 'dark') => void;
  onProfileReload: () => Promise<void>;
  onSettingsReload: () => Promise<void>;
}

export function SettingsProfileView({
  profile,
  contact,
  isBootstrapAdmin,
  campusSettings,
  roleRequests,
  authorizedEmails,
  hasAnyRecords,
  theme,
  onToggleTheme,
  onProfileReload,
  onSettingsReload,
}: SettingsProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [blockOrZone, setBlockOrZone] = useState(profile.blockOrZone);
  const [email, setEmail] = useState(contact.email);
  const [phone, setPhone] = useState(contact.phone);
  const [smsAlertsEnabled, setSmsAlertsEnabled] = useState(profile.smsAlertsEnabled);
  const [emailAlertsEnabled, setEmailAlertsEnabled] = useState(profile.emailAlertsEnabled);
  const [pushAlertsEnabled, setPushAlertsEnabled] = useState(profile.pushAlertsEnabled);
  const [reminderTime, setReminderTime] = useState(profile.reminderTime);
  const [savingUser, setSavingUser] = useState(false);
  const [userNotice, setUserNotice] = useState<string | null>(null);

  // Authorized Emails Directory form (Admin)
  const [authEmailInput, setAuthEmailInput] = useState('');
  const [authRoleInput, setAuthRoleInput] = useState<UserRole>('worker');
  const [authLabelInput, setAuthLabelInput] = useState('');
  const [savingAuthEmail, setSavingAuthEmail] = useState(false);
  const [authEmailNotice, setAuthEmailNotice] = useState<string | null>(null);

  // Campus Settings form
  const [collegeName, setCollegeName] = useState(
    campusSettings?.collegeName || 'National Institute Campus'
  );
  const [municipalityName, setMunicipalityName] = useState(
    campusSettings?.municipalityName || 'Civic Municipal Sanitation Dept'
  );
  const [municipalContactName, setMunicipalContactName] = useState(
    campusSettings?.municipalContactName || 'Sanitation Inspector Desk'
  );
  const [municipalEmail, setMunicipalEmail] = useState(
    campusSettings?.municipalEmail || 'sanitation@municipality.gov'
  );
  const [municipalPhone, setMunicipalPhone] = useState(
    campusSettings?.municipalPhone || '+91 20 2550 1100'
  );
  const [dailyReminderTime, setDailyReminderTime] = useState(
    campusSettings?.dailyReminderTime || '07:15'
  );
  const [savingCampus, setSavingCampus] = useState(false);
  const [campusNotice, setCampusNotice] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Web Push Missed Pickup Tester state
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission | 'unsupported'>(
    () => getBrowserPushPermission()
  );
  const [togglingPush, setTogglingPush] = useState(false);
  const [testAlertBlock, setTestAlertBlock] = useState(profile.blockOrZone || CAMPUS_BLOCKS[0].name);
  const [testAlertUrgency, setTestAlertUrgency] = useState<MissedUrgency>('Critical');
  const [pushTestStatus, setPushTestStatus] = useState<string | null>(null);
  const [broadcastingPush, setBroadcastingPush] = useState(false);

  const canManageOrg = isBootstrapAdmin || profile.role === 'municipality';

  const handleToggleRealWebPush = async () => {
    const nextEnabled = !pushAlertsEnabled;
    setTogglingPush(true);
    setPushTestStatus(null);
    try {
      let currentPerm = getBrowserPushPermission();
      if (nextEnabled && currentPerm === 'default') {
        currentPerm = await requestBrowserPushPermission();
      }
      setBrowserPermission(currentPerm);

      setPushAlertsEnabled(nextEnabled);
      await updateUserPushPreference(profile.uid, nextEnabled);
      await onProfileReload();

      if (nextEnabled) {
        if (currentPerm === 'granted') {
          triggerBrowserPush(
            'Web Push Enabled — GreenRoute',
            'Instant browser alerts for missed pickups and live messages are active.',
            { kind: 'system', tag: 'greenroute-push-enabled' }
          );
          setPushTestStatus('Web Push enabled and browser permission granted.');
        } else if (currentPerm === 'denied') {
          setPushTestStatus(
            'Push saved in profile, but browser notifications are blocked in site permissions. Live in-app alert banners remain active.'
          );
        } else {
          triggerBrowserPush(
            'Web Push Preference Saved',
            'In-app real-time alert banners are active. Allow browser notifications when prompted for OS popups.',
            { kind: 'system' }
          );
          setPushTestStatus(`Web Push enabled (browser permission: ${currentPerm}).`);
        }
      } else {
        setPushTestStatus('Real-time browser push alerts paused for your account.');
      }
    } finally {
      setTogglingPush(false);
    }
  };

  const handleTestMissedPickupPush = async () => {
    setPushTestStatus(null);
    let perm = getBrowserPushPermission();
    if (perm === 'default') {
      perm = await requestBrowserPushPermission();
      setBrowserPermission(perm);
    } else {
      setBrowserPermission(perm);
    }

    if (!pushAlertsEnabled) {
      setPushAlertsEnabled(true);
      await updateUserPushPreference(profile.uid, true);
      await onProfileReload();
    }

    const res = triggerBrowserPush(
      `Missed Pickup (${testAlertUrgency}): ${testAlertBlock}`,
      `Test alert — Waste bin at ${testAlertBlock} marked overdue. Immediate driver dispatch check requested.`,
      {
        kind: 'missed',
        urgent: testAlertUrgency === 'Critical',
        tag: `missed-test-${Date.now()}`,
      }
    );

    if (res.deliveredViaBrowser) {
      setPushTestStatus(
        `Instant browser push + alert chime delivered for ${testAlertBlock} (${testAlertUrgency}).`
      );
    } else if (res.permission === 'denied') {
      setPushTestStatus(
        `In-app alert toast fired for ${testAlertBlock}. Note: OS browser notifications are blocked in browser site settings.`
      );
    } else {
      setPushTestStatus(
        `In-app alert toast fired for ${testAlertBlock} (browser notification status: ${res.permission}).`
      );
    }
  };

  const handleBroadcastLiveMissedAlert = async () => {
    setBroadcastingPush(true);
    setPushTestStatus(null);
    try {
      await dispatchNotificationAlert({
        uid: profile.uid,
        targetRole: 'all',
        channel: 'Push + Email + SMS',
        category: 'Missed Pickup',
        title: `Missed Pickup (${testAlertUrgency}): ${testAlertBlock}`,
        message: `Live push test triggered from Settings for ${testAlertBlock}. Active drivers & coordinators notified.`,
        recipientSummary: 'All Connected Campus Dashboards',
      });
      setPushTestStatus(`Live Missed Pickup push broadcast sent to all connected dashboards.`);
    } finally {
      setBroadcastingPush(false);
    }
  };

  const handleSaveUserPrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    setUserNotice(null);
    try {
      await updateUserPreferences(profile.uid, {
        displayName,
        blockOrZone,
        smsAlertsEnabled,
        emailAlertsEnabled,
        pushAlertsEnabled,
        reminderTime,
        email,
        phone,
      });
      await onProfileReload();
      setUserNotice('Profile and Email/SMS alert preferences saved.');
    } finally {
      setSavingUser(false);
    }
  };

  const handleSwitchAdminRole = async (newRole: UserRole) => {
    setSavingUser(true);
    try {
      await updateAdminOwnRole(profile.uid, newRole);
      await onProfileReload();
      setUserNotice(`Switched active dashboard role to ${formatRoleLabel(newRole)}.`);
    } finally {
      setSavingUser(false);
    }
  };

  const handleAddAuthorizedEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAuthEmail(true);
    setAuthEmailNotice(null);
    try {
      await upsertAuthorizedEmail(
        profile.uid,
        authEmailInput,
        authRoleInput,
        authLabelInput || formatRoleLabel(authRoleInput)
      );
      setAuthEmailNotice(
        `Authorized ${authEmailInput.trim().toLowerCase()} exclusively for ${formatRoleLabel(authRoleInput)}.`
      );
      setAuthEmailInput('');
      setAuthLabelInput('');
    } finally {
      setSavingAuthEmail(false);
    }
  };

  const handleSaveCampus = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCampus(true);
    setCampusNotice(null);
    try {
      await saveCampusSettings(profile.uid, {
        collegeName,
        municipalityName,
        municipalContactName,
        municipalEmail,
        municipalPhone,
        dailyReminderTime,
      });
      await onSettingsReload();
      setCampusNotice('College & municipal contact directory updated.');
    } finally {
      setSavingCampus(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Workspace Appearance / Dark Theme Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {theme === 'dark' ? (
            <Moon className="w-5 h-5 text-teal-400 shrink-0" />
          ) : (
            <Sun className="w-5 h-5 text-amber-600 shrink-0" />
          )}
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Workspace Appearance
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Switch between Light and Dark workspace themes. Preference is saved automatically in your browser.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => onToggleTheme('light')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              theme === 'light'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            Light
          </button>
          <button
            type="button"
            onClick={() => onToggleTheme('dark')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              theme === 'dark'
                ? 'bg-slate-900 text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Dark
          </button>
        </div>
      </div>

      {/* Real Web Push Notification Toggle & Missed Pickup Alert Tester */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Real-Time Web Push Alerts (Missed Pickups)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                Receive instant OS browser notifications &amp; live alert chimes whenever a missed pickup is reported or a new message arrives.
              </p>
              <div className="mt-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Status:{' '}
                <span
                  className={
                    pushAlertsEnabled
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {pushAlertsEnabled ? 'Enabled' : 'Paused'}
                </span>
                {' · '}
                Browser Permission:{' '}
                <span
                  className={
                    browserPermission === 'granted'
                      ? 'text-teal-700 dark:text-teal-400'
                      : browserPermission === 'denied'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }
                >
                  {browserPermission === 'granted'
                    ? 'Granted'
                    : browserPermission === 'denied'
                    ? 'Blocked in Site Settings'
                    : browserPermission === 'unsupported'
                    ? 'Unsupported (In-App Active)'
                    : 'Not Requested Yet'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={pushAlertsEnabled}
            aria-label="Toggle real-time web push notifications"
            disabled={togglingPush}
            onClick={handleToggleRealWebPush}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:opacity-60 ${
              pushAlertsEnabled ? 'bg-teal-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                pushAlertsEnabled ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-end gap-3">
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Test Missed Pickup Block
              </label>
              <select
                value={testAlertBlock}
                onChange={(e) => setTestAlertBlock(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {CAMPUS_BLOCKS.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                Alert Urgency Level
              </label>
              <select
                value={testAlertUrgency}
                onChange={(e) => setTestAlertUrgency(e.target.value as MissedUrgency)}
                className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="Critical">Critical (Immediate Dispatch)</option>
                <option value="High">High (Same-Shift Pickup)</option>
                <option value="Normal">Normal (Next Route)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTestMissedPickupPush}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Test Missed Pickup Alert
            </button>
            <button
              type="button"
              disabled={broadcastingPush}
              onClick={handleBroadcastLiveMissedAlert}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-900 hover:bg-teal-100 dark:hover:bg-teal-900/60 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <Radio className="w-3.5 h-3.5" />
              {broadcastingPush ? 'Broadcasting...' : 'Broadcast Live Alert'}
            </button>
          </div>
        </div>

        {pushTestStatus && (
          <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-900 text-xs text-teal-900 dark:text-teal-300 flex items-center gap-2">
            <Bell className="w-4 h-4 shrink-0" />
            <span>{pushTestStatus}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: User Profile & Notification Channels */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Profile &amp; Alert Preferences
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Active Role:{' '}
                <span className="font-medium text-teal-800 dark:text-teal-400">
                  {formatRoleLabel(profile.role)}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => logoutUser()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>

          {userNotice && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{userNotice}</span>
            </div>
          )}

          <form onSubmit={handleSaveUserPrefs} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Assigned Block / Zone
                </label>
                <select
                  value={blockOrZone}
                  onChange={(e) => setBlockOrZone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {CAMPUS_BLOCKS.map((b) => (
                    <option key={b.name} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                  <option value="All Campus Zones">All Campus Zones</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Alert Email
                </label>
                <input
                  type="email"
                  required
                  maxLength={160}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  SMS Mobile Number
                </label>
                <input
                  type="tel"
                  maxLength={25}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXX XXXXX"
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Daily Reminder Time
                </label>
                <input
                  type="time"
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleTestMissedPickupPush}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-900 rounded-lg hover:bg-teal-100 dark:hover:bg-teal-900/60"
                >
                  <Bell className="w-3.5 h-3.5" />
                  Test Browser Push
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailAlertsEnabled}
                  onChange={(e) => setEmailAlertsEnabled(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 text-teal-700"
                />
                <span>Receive Email alerts for missed pickups &amp; event confirmations</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={smsAlertsEnabled}
                  onChange={(e) => setSmsAlertsEnabled(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 text-teal-700"
                />
                <span>Receive SMS alerts for urgent extra pickup dispatches</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pushAlertsEnabled}
                  onChange={(e) => setPushAlertsEnabled(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 text-teal-700"
                />
                <span>Enable real-time browser push alerts for truck arrivals</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={savingUser}
              className="w-full px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors disabled:opacity-60"
            >
              {savingUser ? 'Saving Preferences...' : 'Save Preferences'}
            </button>
          </form>
        </div>

        {/* Right: Role Management, Separate Authorized Emails & Campus Municipal Details */}
        <div className="lg:col-span-6 space-y-6">
          {/* Role Switcher (Bootstrap Admin) OR Role Request (Standard Users) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-1">
              <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-teal-400" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Role Access &amp; Portal Switching
              </h3>
            </div>

            {isBootstrapAdmin ? (
              <div className="space-y-3 mt-3">
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  As workspace administrator, you can switch directly between the User, Worker/Driver, and Municipality Officer dashboards.
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['user', 'worker', 'municipality'] as UserRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      disabled={savingUser}
                      onClick={() => handleSwitchAdminRole(r)}
                      className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                        profile.role === r
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {formatRoleLabel(r)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3 mt-3">
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Your email is permanently assigned to a single role dashboard and cannot sign into the other portals.
                </p>
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                  <div className="text-slate-500 dark:text-slate-400">
                    Registered Email:{' '}
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {contact.email}
                    </span>
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    Locked Dashboard Role:{' '}
                    <span className="font-semibold text-teal-700 dark:text-teal-400">
                      {formatRoleLabel(profile.role)}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  To access a different role dashboard, sign out and register or log in with a separate email address on that dashboard.
                </p>
              </div>
            )}

            {/* Pending Role Approvals for Bootstrap Admin */}
            {isBootstrapAdmin && roleRequests.filter((r) => r.status === 'Pending').length > 0 && (
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Pending Role Upgrade Requests
                </div>
                {roleRequests
                  .filter((r) => r.status === 'Pending')
                  .map((req) => (
                    <div
                      key={req.id}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="text-xs">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {req.displayName}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          Requests {formatRoleLabel(req.requestedRole)} · {req.vehicleOrDepartment}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            reviewRoleRequest(
                              req.id,
                              req.uid,
                              req.requestedRole,
                              'Approved',
                              profile.uid
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 rounded-md hover:bg-emerald-100"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            reviewRoleRequest(
                              req.id,
                              req.uid,
                              req.requestedRole,
                              'Rejected',
                              profile.uid
                            )
                          }
                          className="px-2.5 py-1 text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-md hover:bg-red-100"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* Authorized Dashboard Emails Directory (Admin) */}
          {isBootstrapAdmin && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <div className="flex items-center gap-2 mb-1">
                <MailCheck className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Authorized Dashboard Emails
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
                Assign separate email addresses to each dashboard. Listed emails can only sign into their authorized role dashboard.
              </p>

              {authEmailNotice && (
                <div className="mb-3 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300">
                  {authEmailNotice}
                </div>
              )}

              <form onSubmit={handleAddAuthorizedEmail} className="space-y-3 mb-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="email"
                    required
                    maxLength={160}
                    value={authEmailInput}
                    onChange={(e) => setAuthEmailInput(e.target.value)}
                    placeholder="authorized@domain.com"
                    className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <select
                    value={authRoleInput}
                    onChange={(e) => setAuthRoleInput(e.target.value as UserRole)}
                    className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="user">User / Coordinator Only</option>
                    <option value="worker">Worker / Driver Only</option>
                    <option value="municipality">Municipality Officer Only</option>
                  </select>
                </div>
                <div className="flex gap-2.5">
                  <input
                    type="text"
                    maxLength={100}
                    value={authLabelInput}
                    onChange={(e) => setAuthLabelInput(e.target.value)}
                    placeholder="Label (e.g. Driver Ramesh / Ward Inspector)"
                    className="flex-1 px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={savingAuthEmail}
                    className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 whitespace-nowrap disabled:opacity-60"
                  >
                    {savingAuthEmail ? 'Saving...' : 'Authorize Email'}
                  </button>
                </div>
              </form>

              {authorizedEmails.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                  No separate dashboard emails configured yet. Add Worker or Municipality emails above.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
                  {authorizedEmails.map((item) => (
                    <div
                      key={item.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.email}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {formatRoleLabel(item.assignedRole)} · {item.label || 'Authorized'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeAuthorizedEmail(item.id)}
                        title="Remove authorized email"
                        className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* College & Municipal Contact Directory */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-1">
              <Building2 className="w-5 h-5 text-teal-700 dark:text-teal-400" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                College &amp; Municipal Contact Details
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              {canManageOrg
                ? 'Update official college and municipal sanitation desk contacts.'
                : 'Official contact directory for extra waste pickups and missed route escalations.'}
            </p>

            {campusNotice && (
              <div className="mb-3 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300">
                {campusNotice}
              </div>
            )}

            <form onSubmit={handleSaveCampus} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    College / Campus Name
                  </label>
                  <input
                    type="text"
                    disabled={!canManageOrg}
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Municipality Name
                  </label>
                  <input
                    type="text"
                    disabled={!canManageOrg}
                    value={municipalityName}
                    onChange={(e) => setMunicipalityName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Municipal Contact Officer
                  </label>
                  <input
                    type="text"
                    disabled={!canManageOrg}
                    value={municipalContactName}
                    onChange={(e) => setMunicipalContactName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Municipal Phone (SMS/Voice)
                  </label>
                  <input
                    type="text"
                    disabled={!canManageOrg}
                    value={municipalPhone}
                    onChange={(e) => setMunicipalPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono disabled:bg-slate-50 dark:disabled:bg-slate-800/60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Municipal Alert Email
                  </label>
                  <input
                    type="email"
                    disabled={!canManageOrg}
                    value={municipalEmail}
                    onChange={(e) => setMunicipalEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Campus Daily Pickup Window
                  </label>
                  <input
                    type="text"
                    disabled={!canManageOrg}
                    value={dailyReminderTime}
                    onChange={(e) => setDailyReminderTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono disabled:bg-slate-50 dark:disabled:bg-slate-800/60"
                  />
                </div>
              </div>

              {canManageOrg && (
                <button
                  type="submit"
                  disabled={savingCampus}
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-teal-700 rounded-lg hover:bg-slate-800 dark:hover:bg-teal-800 disabled:opacity-60"
                >
                  {savingCampus ? 'Saving...' : 'Save Campus Directory'}
                </button>
              )}
            </form>
          </div>

          {/* Explicit Sample Data Loader (only shown when empty) */}
          {!hasAnyRecords && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Initialize Sample Campus Route Data
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Populate 4 sample collection logs, 2 active vehicles, 1 upcoming event alert, and 1 missed pickup report.
                </div>
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true);
                  try {
                    await seedSampleCampusData(
                      profile.uid,
                      profile.displayName,
                      canManageOrg || profile.role === 'worker'
                    );
                  } finally {
                    setSeeding(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                <Database className="w-3.5 h-3.5" />
                {seeding ? 'Loading...' : 'Load Sample Data'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
