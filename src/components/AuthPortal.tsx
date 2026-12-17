import { useState } from 'react';
import {
  Building2,
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  Mail,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Truck,
  UserCheck,
  AlertCircle,
  ArrowRight,
  Bell,
} from 'lucide-react';
import {
  loginWithEmail,
  loginWithGoogle,
  registerWithEmail,
  refreshCurrentUser,
  resendVerificationEmail,
  logoutUser,
} from '../firebase';
import type { User } from 'firebase/auth';
import { formatRoleLabel, type UserRole } from '../types';

export interface UnauthorizedAuthNotice {
  email: string;
  attemptedRole: UserRole;
  reason: 'assigned-elsewhere' | 'not-authorized-staff';
  authorizedRole: UserRole | null;
}

interface AuthPortalProps {
  selectedRole: UserRole;
  onSelectRole: (role: UserRole) => void;
  unverifiedUser: User | null;
  onVerifiedRefresh: () => void;
  unauthorizedNotice: UnauthorizedAuthNotice | null;
  onRetryAuthorizedRole: (role: UserRole) => Promise<void>;
  onClearUnauthorized: () => Promise<void>;
}

const ROLE_OPTIONS: {
  id: UserRole;
  title: string;
  menuLabel: string;
  summary: string;
  icon: typeof UserCheck;
  highlights: string[];
}[] = [
  {
    id: 'user',
    title: 'User / Coordinator Login',
    menuLabel: 'User Login',
    summary:
      'College admins, hostel leads, and campus coordinators logging daily pickups, raising event waste alerts, and reporting missed collections.',
    icon: ClipboardCheck,
    highlights: [
      'Log daily block waste collection status',
      'Schedule extra pickups for fests & events',
      'Report missed pickups & track driver ETA',
    ],
  },
  {
    id: 'worker',
    title: 'Workers / Driver Login',
    menuLabel: 'Workers Login',
    summary:
      'Collection drivers and field crew updating live GPS coordinates, completing assigned block stops, and resolving missed pickup dispatches.',
    icon: Truck,
    highlights: [
      'Broadcast real-time vehicle GPS on campus map',
      'Complete daily & event extra pickup stops',
      'Clear dispatched missed-pickup alerts',
    ],
  },
  {
    id: 'municipality',
    title: 'Municipality Login',
    menuLabel: 'Municipality Login',
    summary:
      'Municipal sanitation desk acknowledging advance event waste alerts, dispatching vehicles, and sending email/SMS/push reminders.',
    icon: Building2,
    highlights: [
      'Acknowledge & dispatch event extra pickups',
      'Monitor fleet load & campus compliance',
      'Broadcast Email, SMS & Push reminders',
    ],
  },
];

export function AuthPortal({
  selectedRole,
  onSelectRole,
  unverifiedUser,
  onVerifiedRefresh,
  unauthorizedNotice,
  onRetryAuthorizedRole,
  onClearUnauthorized,
}: AuthPortalProps) {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const activeMeta = ROLE_OPTIONS.find((r) => r.id === selectedRole) || ROLE_OPTIONS[0];

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await loginWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      if (authMode === 'signup') {
        await registerWithEmail(email, password, displayName);
        setInfoMsg(
          'Account created! A verification link has been sent to your email address. Please verify your email before accessing the dashboard.'
        );
      } else {
        await loginWithEmail(email, password);
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Authentication failed.';
      if (raw.includes('operation-not-allowed')) {
        setErrorMsg(
          'Email/Password sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method -> Email/Password). Use "Continue with Google" below for instant verified access, or enable Email/Password in Firebase Console.'
        );
      } else if (raw.includes('invalid-credential') || raw.includes('wrong-password')) {
        setErrorMsg('Invalid email or password. Please check your credentials or sign in with Google.');
      } else {
        setErrorMsg(raw);
      }
    } finally {
      setBusy(false);
    }
  };

  if (unauthorizedNotice) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-8">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
              GreenRoute
            </span>
            <button
              type="button"
              onClick={() => onClearUnauthorized()}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              Sign Out
            </button>
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
            <div className="w-10 h-10 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-400 flex items-center justify-center mb-4">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-2">
              Dashboard Access Restricted
            </h1>
            {unauthorizedNotice.reason === 'assigned-elsewhere' && unauthorizedNotice.authorizedRole ? (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
                The email <span className="font-medium text-slate-900 dark:text-slate-100">{unauthorizedNotice.email}</span> is registered exclusively for the{' '}
                <span className="font-semibold text-teal-700 dark:text-teal-400">
                  {formatRoleLabel(unauthorizedNotice.authorizedRole)}
                </span>{' '}
                dashboard and cannot access {formatRoleLabel(unauthorizedNotice.attemptedRole)}. Sign in with a separate email for other dashboards.
              </p>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
                The email <span className="font-medium text-slate-900 dark:text-slate-100">{unauthorizedNotice.email}</span> is not listed in the authorized directory for{' '}
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {formatRoleLabel(unauthorizedNotice.attemptedRole)}
                </span>
                . Ask your campus or municipal administrator to authorize this email in Settings, or switch to your authorized portal.
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              {unauthorizedNotice.authorizedRole ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onRetryAuthorizedRole(unauthorizedNotice.authorizedRole!);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
                >
                  Open {formatRoleLabel(unauthorizedNotice.authorizedRole)} Dashboard
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onRetryAuthorizedRole('user');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
                >
                  Open User / Coordinator Portal
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => onClearUnauthorized()}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                Use Different Email
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (unverifiedUser) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-8">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
              GreenRoute
            </span>
            <button
              type="button"
              onClick={() => logoutUser()}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              Sign Out
            </button>
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
            <div className="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center mb-4">
              <Mail className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-2">
              Verify your email address
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
              We sent a verification email to{' '}
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {unverifiedUser.email}
              </span>
              . Open the link in your inbox, then select refresh below to enter your dashboard.
            </p>
            {infoMsg && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300">
                {infoMsg}
              </div>
            )}
            {errorMsg && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-300">
                {errorMsg}
              </div>
            )}
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setErrorMsg(null);
                  try {
                    const verified = await refreshCurrentUser(unverifiedUser);
                    if (verified) {
                      onVerifiedRefresh();
                    } else {
                      setErrorMsg('Email is not verified yet. Please click the link sent to your inbox.');
                    }
                  } finally {
                    setBusy(false);
                  }
                }}
                className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
              >
                I Verified — Refresh
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setErrorMsg(null);
                  try {
                    await resendVerificationEmail(unverifiedUser);
                    setInfoMsg('Verification email resent.');
                  } catch (e) {
                    setErrorMsg(e instanceof Error ? e.message : 'Failed to resend email.');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                Resend Link
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            GreenRoute
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => onSelectRole('user')}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                selectedRole === 'user'
                  ? 'text-teal-700 dark:text-teal-400 underline underline-offset-8'
                  : ''
              }`}
            >
              User Login
            </button>
            <button
              type="button"
              onClick={() => onSelectRole('worker')}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                selectedRole === 'worker'
                  ? 'text-teal-700 dark:text-teal-400 underline underline-offset-8'
                  : ''
              }`}
            >
              Workers Login
            </button>
            <button
              type="button"
              onClick={() => onSelectRole('municipality')}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                selectedRole === 'municipality'
                  ? 'text-teal-700 dark:text-teal-400 underline underline-offset-8'
                  : ''
              }`}
            >
              Municipality Login
            </button>
            <a
              href="#capabilities"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={busy}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Auth & Role Overview */}
      <main id="top" className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: Portal Context & Role Selection Menu */}
          <div className="lg:col-span-7 space-y-7">
            <div className="space-y-4 animate-fade-up">
              <p className="text-xs font-medium tracking-wide text-teal-700 dark:text-teal-400">
                Campus &amp; Municipal Sanitation Operations
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 [text-wrap:balance] max-w-2xl">
                Coordinated daily waste records, live fleet tracking, and event pickup alerts.
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                Select your authorized portal below to log daily block collections, schedule extra pickups for college fests and seminars, report missed routes, or track municipal drivers in real time.
              </p>
            </div>

            {/* Campus Operations Visual Showcase */}
            <div
              className="animate-fade-up relative aspect-[16/9] w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900"
              style={{ animationDelay: '70ms' }}
            >
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/campus_waste_operations_1797526425390.jpg"
                  alt="Electric municipal waste collection truck parked beside color-coded campus smart recycling stations at dusk"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-900 via-teal-950 to-slate-950 flex flex-col items-center justify-center p-6 text-center">
                  <Truck className="w-10 h-10 text-teal-400 mb-3" />
                  <div className="font-display text-base font-semibold text-slate-100">
                    GreenRoute Campus Logistics Hub
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Electric fleet dispatch, segregated bin monitoring &amp; municipal alerts
                  </div>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent pointer-events-none" />
              <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-2 text-white">
                <div>
                  <div className="text-xs font-medium text-teal-300">
                    Unified Campus &amp; Civic Fleet
                  </div>
                  <div className="text-sm font-semibold text-slate-100 mt-0.5">
                    Real-time GPS routing · Segregated waste logging · Automated reminders
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Role Menu Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {ROLE_OPTIONS.map((option, idx) => {
                const Icon = option.icon;
                const active = selectedRole === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onSelectRole(option.id)}
                    style={{ animationDelay: `${120 + idx * 50}ms` }}
                    className={`interactive-card animate-fade-up text-left p-4 rounded-xl border ${
                      active
                        ? 'bg-white dark:bg-slate-900 border-teal-700 dark:border-teal-500 ring-1 ring-teal-700 dark:ring-teal-500'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <Icon
                        className={`w-5 h-5 ${
                          active
                            ? 'text-teal-700 dark:text-teal-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      />
                      {active && (
                        <span className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                          Selected
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {option.menuLabel}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {option.id === 'user'
                        ? 'College & Block Leads'
                        : option.id === 'worker'
                        ? 'Drivers & Field Crew'
                        : 'City Sanitation Desk'}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Role Capabilities */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span>Role Workspace</span>
                <span aria-hidden="true">·</span>
                <span>{activeMeta.title}</span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed mb-4">
                {activeMeta.summary}
              </p>
              <ul className="space-y-2.5">
                {activeMeta.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200"
                  >
                    <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Operational Modules Summary */}
            <div id="capabilities" className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <CalendarPlus className="w-5 h-5 text-teal-700 dark:text-teal-400 mb-2.5" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Event Waste Alerts
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  Notify the municipality ahead of fests, seminars, or sports days with estimated kg/bins and requested pickup deadlines.
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <MapPin className="w-5 h-5 text-teal-700 dark:text-teal-400 mb-2.5" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Real-Time Driver Map
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  Watch active collection vehicles move across campus blocks with live stop ETAs and load percentages.
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <AlertCircle className="w-5 h-5 text-amber-700 dark:text-amber-400 mb-2.5" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Missed Pickup Reporting
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  Flag uncollected blocks immediately, track municipal dispatch assignment, and verify resolution notes.
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <Bell className="w-5 h-5 text-teal-700 dark:text-teal-400 mb-2.5" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Push, Email &amp; SMS Reminders
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  Automated daily collection reminders, event alert notifications, and service quality feedback logs.
                </p>
              </div>
            </div>
          </div>

          {/* Right: Sign-In / Sign-Up Card */}
          <div className="lg:col-span-5">
            <div
              className="animate-fade-up bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8"
              style={{ animationDelay: '100ms' }}
            >
              <div className="flex items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                    {activeMeta.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    One email per dashboard — locked to your chosen role
                  </p>
                </div>
                <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0" />
              </div>

              {/* Google Sign-In Primary Action */}
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleSignIn}
                className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors disabled:opacity-60"
              >
                <span>Continue with Google</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-white dark:bg-slate-900 px-3 text-slate-500 dark:text-slate-400">
                    or use email and password
                  </span>
                </div>
              </div>

              {/* Mode Switcher */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setErrorMsg(null);
                  }}
                  className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    authMode === 'signin'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setErrorMsg(null);
                  }}
                  className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    authMode === 'signup'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {errorMsg && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-300 leading-relaxed">
                  {errorMsg}
                </div>
              )}
              {infoMsg && (
                <div className="mb-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                  {infoMsg}
                </div>
              )}

              {authMode === 'signup' && (
                <div className="mb-4 p-3 rounded-lg bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-900 text-xs text-teal-900 dark:text-teal-300 leading-relaxed">
                  Registering here permanently locks this email to the{' '}
                  <span className="font-semibold">{activeMeta.menuLabel}</span> dashboard only. Use a separate email to create a different role account.
                </div>
              )}

              <form onSubmit={handleEmailSubmit} className="space-y-4">
                {authMode === 'signup' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Aarav Deshmukh"
                      className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@college.edu"
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors disabled:opacity-60"
                >
                  {busy
                    ? 'Processing...'
                    : authMode === 'signin'
                    ? `Sign In to ${activeMeta.menuLabel}`
                    : `Create ${activeMeta.menuLabel} Account`}
                </button>
              </form>

              <p className="text-xs text-slate-500 dark:text-slate-400 mt-5 leading-relaxed">
                Each email address holds one permanent role. Accounts created on {activeMeta.menuLabel} cannot sign into the other dashboards.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
