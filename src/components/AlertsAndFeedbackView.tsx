import { useState } from 'react';
import { Bell, CheckCircle2, Mail, MessageSquare, Send, Smartphone, Star } from 'lucide-react';
import {
  CAMPUS_BLOCKS,
  type AlertCategory,
  type AlertChannel,
  type FeedbackCategory,
  type FeedbackEntry,
  type NotificationDispatch,
  type UserRole,
} from '../types';
import {
  createFeedbackEntry,
  dispatchNotificationAlert,
  markFeedbackReviewed,
  requestBrowserPushPermission,
} from '../services/firestoreService';

interface AlertsAndFeedbackViewProps {
  uid: string;
  userName: string;
  userRole: UserRole;
  isAdmin: boolean;
  notifications: NotificationDispatch[];
  feedbackList: FeedbackEntry[];
}

export function AlertsAndFeedbackView({
  uid,
  userName,
  userRole,
  isAdmin,
  notifications,
  feedbackList,
}: AlertsAndFeedbackViewProps) {
  const [targetRole, setTargetRole] = useState<'all' | UserRole>('all');
  const [channel, setChannel] = useState<AlertChannel>('Push + Email + SMS');
  const [category, setCategory] = useState<AlertCategory>('Reminder');
  const [alertTitle, setAlertTitle] = useState('Extra Collection & Segregation Reminder');
  const [alertMessage, setAlertMessage] = useState(
    'Please place segregated wet and dry bins at block collection points 15 minutes before the morning truck arrives.'
  );
  const [sendingAlert, setSendingAlert] = useState(false);
  const [alertNotice, setAlertNotice] = useState<string | null>(null);
  const [pushState, setPushState] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  // Feedback form state
  const [fbBlock, setFbBlock] = useState(CAMPUS_BLOCKS[0].name);
  const [fbCategory, setFbCategory] = useState<FeedbackCategory>('Collection Quality');
  const [fbRating, setFbRating] = useState(5);
  const [fbComment, setFbComment] = useState('');
  const [savingFb, setSavingFb] = useState(false);
  const [fbNotice, setFbNotice] = useState<string | null>(null);

  const canReviewFeedback = isAdmin || userRole === 'municipality';

  const handleEnablePush = async () => {
    const perm = await requestBrowserPushPermission();
    setPushState(perm);
  };

  const handleSendAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingAlert(true);
    setAlertNotice(null);
    try {
      const summaryMap = {
        all: 'All Campus Users, Drivers & Municipality',
        user: 'Campus Block Coordinators',
        worker: 'Active Drivers & Sanitation Crew',
        municipality: 'Municipality Sanitation Desk',
      };
      await dispatchNotificationAlert({
        uid,
        targetRole,
        channel,
        category,
        title: alertTitle,
        message: alertMessage,
        recipientSummary: summaryMap[targetRole],
      });
      setAlertNotice(`Dispatched ${channel} notification to ${summaryMap[targetRole]}.`);
    } finally {
      setSendingAlert(false);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFb(true);
    setFbNotice(null);
    try {
      await createFeedbackEntry({
        uid,
        authorName: userName,
        authorRole: userRole,
        locationBlock: fbBlock,
        rating: fbRating,
        category: fbCategory,
        comment: fbComment,
      });
      setFbComment('');
      setFbNotice('Thank you. Your service feedback has been logged for municipal review.');
    } finally {
      setSavingFb(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Reminders & Push/Email/SMS Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-teal-700 dark:text-teal-400" />
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Reminders &amp; Alert Dispatch
              </h2>
            </div>
            {pushState !== 'granted' && pushState !== 'unsupported' && (
              <button
                type="button"
                onClick={handleEnablePush}
                className="px-2.5 py-1 text-xs font-medium text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-lg hover:bg-teal-100 dark:hover:bg-teal-900/50 whitespace-nowrap"
              >
                Enable Push
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
            Send daily collection reminders or urgent extra-pickup alerts via Push, Email &amp; SMS channels.
          </p>

          {alertNotice && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{alertNotice}</span>
            </div>
          )}

          <form onSubmit={handleSendAlert} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Target Audience
                </label>
                <select
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value as 'all' | UserRole)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="all">All Roles</option>
                  <option value="user">Campus Users</option>
                  <option value="worker">Drivers / Workers</option>
                  <option value="municipality">Municipality Desk</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Delivery Channel
                </label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as AlertChannel)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="Push + Email + SMS">Push + Email + SMS</option>
                  <option value="Push">Browser Push</option>
                  <option value="Email">Email Auth Alert</option>
                  <option value="SMS">SMS Alert</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Reminder Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AlertCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="Reminder">Daily / Extra Reminder</option>
                <option value="Driver Arrival">Driver Arrival Alert</option>
                <option value="Event Alert">Event Extra Pickup</option>
                <option value="Missed Pickup">Missed Pickup Escalation</option>
                <option value="System">Schedule Update</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Subject / Title
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={alertTitle}
                onChange={(e) => setAlertTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Message Body
              </label>
              <textarea
                required
                rows={3}
                minLength={2}
                maxLength={500}
                value={alertMessage}
                onChange={(e) => setAlertMessage(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={sendingAlert}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              {sendingAlert ? 'Dispatching...' : 'Send Reminder / Alert'}
            </button>
          </form>
        </div>

        {/* Live Alert Dispatch Feed */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                Push, Email &amp; SMS Alert Log ({notifications.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Browser Push status:{' '}
                <span className="font-medium text-slate-800 dark:text-slate-200">{pushState}</span>
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[440px] overflow-y-auto pr-1">
            {notifications.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                No reminders or alerts dispatched yet.
              </div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="py-3.5 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {n.title}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-teal-800 dark:text-teal-300">
                      {n.channel.includes('Email') && <Mail className="w-3 h-3" />}
                      {n.channel.includes('SMS') && <Smartphone className="w-3 h-3" />}
                      {n.channel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {n.message}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{n.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{n.recipientSummary}</span>
                    {n.createdAt && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {n.createdAt.toDate().toLocaleString()}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Section 2: Service Feedback */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-1">
            <MessageSquare className="w-5 h-5 text-teal-700 dark:text-teal-400" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Collection Service Feedback
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
            Share daily feedback on bin hygiene, pickup timeliness, or crew coordination.
          </p>

          {fbNotice && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300">
              {fbNotice}
            </div>
          )}

          <form onSubmit={handleFeedbackSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Block
                </label>
                <select
                  value={fbBlock}
                  onChange={(e) => setFbBlock(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {CAMPUS_BLOCKS.map((b) => (
                    <option key={b.name} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Category
                </label>
                <select
                  value={fbCategory}
                  onChange={(e) => setFbCategory(e.target.value as FeedbackCategory)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="Collection Quality">Collection Quality</option>
                  <option value="Timeliness">Timeliness</option>
                  <option value="Bin Maintenance">Bin Maintenance</option>
                  <option value="Driver Support">Driver Support</option>
                  <option value="Extra Pickup">Extra Pickup</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Rating ({fbRating} / 5)
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFbRating(star)}
                    className={`p-2 rounded-lg border transition-colors ${
                      star <= fbRating
                        ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-600 dark:text-amber-400'
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500'
                    }`}
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star className="w-4 h-4 fill-current" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Comments
              </label>
              <textarea
                required
                rows={3}
                minLength={2}
                maxLength={500}
                value={fbComment}
                onChange={(e) => setFbComment(e.target.value)}
                placeholder="Note what went well or needs improvement at your block"
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>

            <button
              type="submit"
              disabled={savingFb}
              className="w-full px-4 py-2.5 text-sm font-medium text-white bg-slate-900 dark:bg-teal-600 rounded-lg hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {savingFb ? 'Submitting...' : 'Submit Feedback'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mb-4 tabular-nums">
            Recent Service Feedback ({feedbackList.length})
          </h3>
          {feedbackList.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
              No feedback submitted yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {feedbackList.map((fb) => (
                <div key={fb.id} className="py-3.5 flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 flex-1 min-w-[220px]">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {fb.locationBlock}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{fb.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400 font-medium">
                        {fb.rating}/5
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {fb.comment}
                    </p>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      By {fb.authorName} · {fb.status}
                    </div>
                  </div>
                  {canReviewFeedback && fb.status === 'New' && (
                    <button
                      type="button"
                      onClick={() => markFeedbackReviewed(fb.id)}
                      className="px-3 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-lg hover:bg-teal-100 dark:hover:bg-teal-900/50 whitespace-nowrap shrink-0"
                    >
                      Mark Reviewed
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
