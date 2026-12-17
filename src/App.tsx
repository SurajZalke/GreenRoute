import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertTriangle,
  Bell,
  CalendarPlus,
  ClipboardCheck,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  ensureVerifiedIdToken,
  logoutUser,
  testConnection,
} from './firebase';
import {
  ensureUserProfile,
  loadCampusSettings,
  subscribeAuthorizedEmails,
  subscribeCampusMessages,
  subscribeCampusRecords,
  subscribeDriverLocations,
  subscribeEventAlerts,
  subscribeFeedback,
  subscribeInAppToasts,
  subscribeMissedPickups,
  subscribeNotifications,
  subscribeRoleRequests,
  triggerBrowserPush,
  updateAdminOwnRole,
} from './services/firestoreService';
import {
  formatRoleLabel,
  type AuthorizedEmail,
  type CampusMessage,
  type CampusSettings,
  type CollectionRecord,
  type DriverLocation,
  type EventWasteAlert,
  type FeedbackEntry,
  type InAppAlertToast,
  type MissedPickupReport,
  type NotificationDispatch,
  type RoleRequest,
  type UserPrivateContact,
  type UserProfile,
  type UserRole,
  type WorkspaceTab,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthPortal, type UnauthorizedAuthNotice } from './components/AuthPortal';
import { DashboardView } from './components/DashboardView';
import { RecordCollectionView } from './components/RecordCollectionView';
import { EventWasteAlertView } from './components/EventWasteAlertView';
import { MissedPickupsView } from './components/MissedPickupsView';
import { CampusRouteMap } from './components/CampusRouteMap';
import { AlertsAndFeedbackView } from './components/AlertsAndFeedbackView';
import { MessagingView } from './components/MessagingView';
import { HistoryReportsView } from './components/HistoryReportsView';
import { SettingsProfileView } from './components/SettingsProfileView';

const THEME_STORAGE_KEY = 'greenroute-theme';

const NAV_ITEMS: { id: WorkspaceTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'record', label: 'Record Collection', icon: ClipboardCheck },
  { id: 'events', label: 'Event Waste Alert', icon: CalendarPlus },
  { id: 'missed', label: 'Missed Pickups', icon: AlertTriangle },
  { id: 'tracking', label: 'Live Driver Map', icon: MapPin },
  { id: 'alerts', label: 'Reminders & Feedback', icon: Bell },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
  { id: 'reports', label: 'History & Reports', icon: FileSpreadsheet },
  { id: 'settings', label: 'Settings / Profile', icon: Settings },
];

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'dark';
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function GreenRouteApp() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [selectedLoginRole, setSelectedLoginRole] = useState<UserRole>('user');
  const selectedLoginRoleRef = useRef<UserRole>(selectedLoginRole);
  selectedLoginRoleRef.current = selectedLoginRole;

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [contact, setContact] = useState<UserPrivateContact | null>(null);
  const [unauthorizedNotice, setUnauthorizedNotice] = useState<UnauthorizedAuthNotice | null>(
    null
  );
  const [campusSettings, setCampusSettings] = useState<CampusSettings | null>(null);
  const [offlineWarning, setOfflineWarning] = useState(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [records, setRecords] = useState<CollectionRecord[]>([]);
  const [eventAlerts, setEventAlerts] = useState<EventWasteAlert[]>([]);
  const [missedPickups, setMissedPickups] = useState<MissedPickupReport[]>([]);
  const [drivers, setDrivers] = useState<DriverLocation[]>([]);
  const [notifications, setNotifications] = useState<NotificationDispatch[]>([]);
  const [feedbackList, setFeedbackList] = useState<FeedbackEntry[]>([]);
  const [roleRequests, setRoleRequests] = useState<RoleRequest[]>([]);
  const [authorizedEmails, setAuthorizedEmails] = useState<AuthorizedEmail[]>([]);
  const [messages, setMessages] = useState<CampusMessage[]>([]);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [toasts, setToasts] = useState<InAppAlertToast[]>([]);

  const seenMissedIdsRef = useRef<Set<string> | null>(null);
  const seenMessageIdsRef = useRef<Set<string> | null>(null);
  const activeTabRef = useRef<WorkspaceTab>(activeTab);
  activeTabRef.current = activeTab;
  const pushEnabledRef = useRef<boolean>(false);
  pushEnabledRef.current = Boolean(profile?.pushAlertsEnabled);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const isBootstrapAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;

  const loadUserAndSettings = useCallback(
    async (user: User, preferredRole: UserRole) => {
      const tokenVerified = await ensureVerifiedIdToken(user);
      if (!tokenVerified) {
        setProfile(null);
        setContact(null);
        return;
      }
      const [result, settings] = await Promise.all([
        ensureUserProfile(user, preferredRole),
        loadCampusSettings(),
      ]);
      if (result.unauthorizedReason) {
        setProfile(null);
        setContact(null);
        setUnauthorizedNotice({
          email: user.email || 'Unknown email',
          attemptedRole: preferredRole,
          reason: result.unauthorizedReason,
          authorizedRole: result.authorizedRole ?? null,
        });
      } else {
        setUnauthorizedNotice(null);
        setProfile(result.profile);
        setContact(result.contact);
      }
      setCampusSettings(settings);
    },
    []
  );

  useEffect(() => {
    testConnection().then((online) => {
      if (!online) setOfflineWarning(true);
    });

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && user.emailVerified) {
        await loadUserAndSettings(user, selectedLoginRoleRef.current);
      } else {
        setProfile(null);
        setContact(null);
        setUnauthorizedNotice(null);
      }
      setAuthReady(true);
    });
    return unsubAuth;
  }, [loadUserAndSettings]);

  // Real-time Firestore subscriptions (strictly gated on verified auth & loaded profile)
  const verifiedUid = firebaseUser?.emailVerified ? firebaseUser.uid : null;
  const currentRole = profile?.role || null;

  useEffect(() => {
    const unsub = subscribeInAppToasts((toast) => {
      setToasts((prev) => [toast, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== toast.id));
      }, 7000);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (activeTab === 'messages') {
      setUnreadMessagesCount(0);
    }
  }, [activeTab]);

  useEffect(() => {
    if (!authReady || !verifiedUid || !currentRole) {
      seenMissedIdsRef.current = null;
      seenMessageIdsRef.current = null;
      return;
    }
    const unsubs = [
      subscribeCampusRecords(setRecords),
      subscribeEventAlerts(setEventAlerts),
      subscribeMissedPickups((rows) => {
        if (seenMissedIdsRef.current === null) {
          seenMissedIdsRef.current = new Set(rows.map((r) => r.id));
        } else {
          rows.forEach((r) => {
            if (!seenMissedIdsRef.current!.has(r.id)) {
              seenMissedIdsRef.current!.add(r.id);
              if (r.reportedBy !== verifiedUid && pushEnabledRef.current) {
                triggerBrowserPush(
                  `Missed Pickup (${r.urgency}): ${r.locationBlock}`,
                  `${r.wasteType} waste missed at ${r.locationBlock}. ${r.description}`,
                  {
                    kind: 'missed',
                    urgent: r.urgency === 'Critical',
                    tag: `missed-${r.id}`,
                  }
                );
              }
            }
          });
        }
        setMissedPickups(rows);
      }),
      subscribeDriverLocations(setDrivers),
      subscribeNotifications(setNotifications),
      subscribeFeedback(setFeedbackList),
      subscribeRoleRequests(isBootstrapAdmin, verifiedUid, setRoleRequests),
      subscribeCampusMessages((rows) => {
        if (seenMessageIdsRef.current === null) {
          seenMessageIdsRef.current = new Set(rows.map((m) => m.id));
        } else {
          let newCount = 0;
          rows.forEach((m) => {
            if (!seenMessageIdsRef.current!.has(m.id)) {
              seenMessageIdsRef.current!.add(m.id);
              if (m.senderUid !== verifiedUid) {
                newCount += 1;
                if (pushEnabledRef.current) {
                  triggerBrowserPush(
                    `${m.senderName} (#${m.channel})`,
                    m.body,
                    {
                      kind: 'message',
                      urgent: m.priority === 'urgent',
                      tag: `msg-${m.id}`,
                    }
                  );
                }
              }
            }
          });
          if (newCount > 0 && activeTabRef.current !== 'messages') {
            setUnreadMessagesCount((prev) => prev + newCount);
          }
        }
        setMessages(rows);
      }),
    ];
    if (isBootstrapAdmin) {
      unsubs.push(subscribeAuthorizedEmails(setAuthorizedEmails));
    } else {
      setAuthorizedEmails([]);
    }
    return () => unsubs.forEach((u) => u());
  }, [authReady, verifiedUid, currentRole, isBootstrapAdmin]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="text-sm text-slate-600 dark:text-slate-300">
          Loading GreenRoute workspace...
        </div>
      </div>
    );
  }

  // Unauthenticated, Unverified, or Unauthorized Dashboard Gate
  if (!firebaseUser || !firebaseUser.emailVerified || !profile || !contact || unauthorizedNotice) {
    return (
      <AuthPortal
        selectedRole={selectedLoginRole}
        onSelectRole={setSelectedLoginRole}
        unverifiedUser={firebaseUser && !firebaseUser.emailVerified ? firebaseUser : null}
        onVerifiedRefresh={async () => {
          if (auth.currentUser) {
            await loadUserAndSettings(auth.currentUser, selectedLoginRoleRef.current);
          }
        }}
        unauthorizedNotice={unauthorizedNotice}
        onRetryAuthorizedRole={async (role) => {
          setSelectedLoginRole(role);
          selectedLoginRoleRef.current = role;
          if (auth.currentUser) {
            await loadUserAndSettings(auth.currentUser, role);
          }
        }}
        onClearUnauthorized={async () => {
          setUnauthorizedNotice(null);
          await logoutUser();
        }}
      />
    );
  }

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];
  const openAlertsCount =
    eventAlerts.filter((e) => e.status === 'Sent').length +
    missedPickups.filter((m) => m.status !== 'Resolved').length;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 dark:bg-[radial-gradient(ellipse_at_top,_rgba(20,184,166,0.08),transparent_55%)] flex flex-col lg:flex-row">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 print:hidden">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800">
          <div className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            GreenRoute
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {campusSettings?.collegeName || 'Campus Sanitation Portal'}
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active
                        ? 'text-teal-700 dark:text-teal-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'missed' &&
                  missedPickups.filter((m) => m.status !== 'Resolved').length > 0 && (
                    <span className="font-mono text-[11px] font-semibold text-red-700 dark:text-red-400 tabular-nums">
                      {missedPickups.filter((m) => m.status !== 'Resolved').length}
                    </span>
                  )}
                {item.id === 'events' &&
                  eventAlerts.filter((e) => e.status === 'Sent').length > 0 && (
                    <span className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                      {eventAlerts.filter((e) => e.status === 'Sent').length}
                    </span>
                  )}
                {item.id === 'messages' && unreadMessagesCount > 0 && (
                  <span className="font-mono text-[11px] font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                    {unreadMessagesCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          {isBootstrapAdmin && (
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Active Role View
              </label>
              <select
                value={profile.role}
                onChange={async (e) => {
                  const role = e.target.value as UserRole;
                  await updateAdminOwnRole(profile.uid, role);
                  await loadUserAndSettings(firebaseUser, role);
                }}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="user">User / Coordinator</option>
                <option value="worker">Worker / Driver</option>
                <option value="municipality">Municipality Officer</option>
              </select>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {profile.displayName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {formatRoleLabel(profile.role)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => logoutUser()}
              title="Sign Out"
              className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Workspace Header */}
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 dark:text-slate-400 truncate">
              <span>{formatRoleLabel(profile.role)}</span>
              <span className="mx-2 text-slate-300 dark:text-slate-700">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {activeNavMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              aria-label="Toggle color theme"
              className="p-2 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('alerts')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Alerts</span>
              {openAlertsCount > 0 && (
                <span className="font-mono text-red-700 dark:text-red-400 font-semibold tabular-nums">
                  ({openAlertsCount})
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('record')}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
            >
              Log Pickup
            </button>
          </div>
        </header>

        {offlineWarning && (
          <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-900 px-6 py-2 text-xs text-amber-800 dark:text-amber-300">
            Firestore appears offline. Changes will sync once your connection is restored.
          </div>
        )}

        <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
          <div key={activeTab} className="animate-view-enter">
            {activeTab === 'dashboard' && (
              <DashboardView
                profile={profile}
                isBootstrapAdmin={isBootstrapAdmin}
                records={records}
                eventAlerts={eventAlerts}
                missedPickups={missedPickups}
                drivers={drivers}
                notifications={notifications}
                onNavigate={setActiveTab}
              />
            )}
            {activeTab === 'record' && (
              <RecordCollectionView
                uid={profile.uid}
                userName={profile.displayName}
                records={records}
              />
            )}
            {activeTab === 'events' && (
              <EventWasteAlertView
                uid={profile.uid}
                userName={profile.displayName}
                userRole={profile.role}
                isAdmin={isBootstrapAdmin}
                alerts={eventAlerts}
              />
            )}
            {activeTab === 'missed' && (
              <MissedPickupsView
                uid={profile.uid}
                userName={profile.displayName}
                userRole={profile.role}
                isAdmin={isBootstrapAdmin}
                reports={missedPickups}
              />
            )}
            {activeTab === 'tracking' && (
              <CampusRouteMap
                drivers={drivers}
                userRole={profile.role}
                isAdmin={isBootstrapAdmin}
                uid={profile.uid}
                userName={profile.displayName}
              />
            )}
            {activeTab === 'alerts' && (
              <AlertsAndFeedbackView
                uid={profile.uid}
                userName={profile.displayName}
                userRole={profile.role}
                isAdmin={isBootstrapAdmin}
                notifications={notifications}
                feedbackList={feedbackList}
              />
            )}
            {activeTab === 'messages' && (
              <MessagingView
                uid={profile.uid}
                userName={profile.displayName}
                userRole={profile.role}
                isAdmin={isBootstrapAdmin}
                defaultBlock={profile.blockOrZone}
                messages={messages}
              />
            )}
            {activeTab === 'reports' && (
              <HistoryReportsView
                records={records}
                eventAlerts={eventAlerts}
                missedPickups={missedPickups}
                drivers={drivers}
              />
            )}
            {activeTab === 'settings' && (
              <SettingsProfileView
                profile={profile}
                contact={contact}
                isBootstrapAdmin={isBootstrapAdmin}
                campusSettings={campusSettings}
                roleRequests={roleRequests}
                authorizedEmails={authorizedEmails}
                hasAnyRecords={records.length > 0}
                theme={theme}
                onToggleTheme={setTheme}
                onProfileReload={() => loadUserAndSettings(firebaseUser, profile.role)}
                onSettingsReload={async () => {
                  const s = await loadCampusSettings();
                  setCampusSettings(s);
                }}
              />
            )}
          </div>
        </main>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full flex flex-col border-r border-slate-200 dark:border-slate-800 z-10">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                GreenRoute
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      active
                        ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'messages' && unreadMessagesCount > 0 && (
                      <span className="font-mono text-[11px] font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                        {unreadMessagesCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              {isBootstrapAdmin && (
                <select
                  value={profile.role}
                  onChange={async (e) => {
                    const role = e.target.value as UserRole;
                    await updateAdminOwnRole(profile.uid, role);
                    await loadUserAndSettings(firebaseUser, role);
                  }}
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="user">User / Coordinator</option>
                  <option value="worker">Worker / Driver</option>
                  <option value="municipality">Municipality Officer</option>
                </select>
              )}
              <button
                type="button"
                onClick={() => logoutUser()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg"
              >
                <LogOut className="w-4 h-4" />
                Sign Out ({profile.displayName})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Push / Messaging In-App Alert Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 w-80 sm:w-96 max-w-[calc(100vw-2rem)] print:hidden"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`animate-fade-up rounded-xl border p-4 shadow-lg backdrop-blur-md ${
                toast.kind === 'missed' || toast.urgent
                  ? 'bg-amber-50/95 dark:bg-slate-900/95 border-amber-300 dark:border-amber-700'
                  : 'bg-white/95 dark:bg-slate-900/95 border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  {toast.kind === 'missed' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  ) : toast.kind === 'message' ? (
                    <MessageSquare className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  ) : (
                    <Bell className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {toast.title}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                      {toast.body}
                    </p>
                    <div className="mt-2 flex items-center gap-3 text-[11px]">
                      {toast.kind === 'missed' && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('missed');
                            setToasts((prev) => prev.filter((t) => t.id !== toast.id));
                          }}
                          className="font-medium text-amber-700 dark:text-amber-400 hover:underline"
                        >
                          Open Missed Pickups
                        </button>
                      )}
                      {toast.kind === 'message' && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('messages');
                            setToasts((prev) => prev.filter((t) => t.id !== toast.id));
                          }}
                          className="font-medium text-teal-700 dark:text-teal-400 hover:underline"
                        >
                          Open Messages
                        </button>
                      )}
                      <span className="text-slate-400 dark:text-slate-500">
                        {toast.deliveredViaBrowser ? 'OS Push + In-App' : 'Live In-App Alert'}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                  aria-label="Dismiss alert"
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GreenRouteApp />
    </ErrorBoundary>
  );
}
