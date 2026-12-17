import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  Hash,
  MapPin,
  MessageSquare,
  Send,
  Trash2,
  Truck,
} from 'lucide-react';
import {
  CAMPUS_BLOCKS,
  formatRoleLabel,
  type CampusMessage,
  type MessageChannel,
  type MessagePriority,
  type UserRole,
} from '../types';
import { deleteCampusMessage, sendCampusMessage } from '../services/firestoreService';

interface MessagingViewProps {
  uid: string;
  userName: string;
  userRole: UserRole;
  isAdmin: boolean;
  defaultBlock: string;
  messages: CampusMessage[];
}

const CHANNELS: {
  id: MessageChannel;
  label: string;
  description: string;
  icon: typeof Hash;
}[] = [
  {
    id: 'general',
    label: 'Campus General',
    description: 'Daily coordination across coordinators, drivers & ward desk',
    icon: Hash,
  },
  {
    id: 'dispatch',
    label: 'Drivers & Dispatch',
    description: 'Live vehicle ETAs, gate access & bin load updates',
    icon: Truck,
  },
  {
    id: 'events',
    label: 'Event Coordination',
    description: 'Extra bin placement & post-event clearance requests',
    icon: CalendarPlus,
  },
  {
    id: 'missed',
    label: 'Missed Pickups',
    description: 'Immediate escalation & resolution check-ins',
    icon: AlertTriangle,
  },
];

const QUICK_TEMPLATES: { channel: MessageChannel; text: string; priority: MessagePriority }[] = [
  {
    channel: 'dispatch',
    text: 'Collection truck is approaching the campus main gate now.',
    priority: 'normal',
  },
  {
    channel: 'missed',
    text: 'Bins are overflowing and missed the scheduled morning pickup. Please dispatch.',
    priority: 'urgent',
  },
  {
    channel: 'events',
    text: 'Event waste bags are staged at the block entrance for extra pickup.',
    priority: 'normal',
  },
  {
    channel: 'general',
    text: 'Morning segregation check completed — Wet & Dry bins separated.',
    priority: 'normal',
  },
];

function formatMessageTime(ts?: { toDate?: () => Date }): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Sending...';
  const d = ts.toDate();
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function MessagingView({
  uid,
  userName,
  userRole,
  isAdmin,
  defaultBlock,
  messages,
}: MessagingViewProps) {
  const [activeChannel, setActiveChannel] = useState<MessageChannel>('general');
  const [blockFilter, setBlockFilter] = useState<string>('ALL');
  const [composerBlock, setComposerBlock] = useState<string>(
    CAMPUS_BLOCKS.some((b) => b.name === defaultBlock) ? defaultBlock : 'All Campus'
  );
  const [draft, setDraft] = useState('');
  const [priority, setPriority] = useState<MessagePriority>('normal');
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const channelStats = useMemo(() => {
    const counts: Record<MessageChannel, { total: number; urgent: number }> = {
      general: { total: 0, urgent: 0 },
      dispatch: { total: 0, urgent: 0 },
      events: { total: 0, urgent: 0 },
      missed: { total: 0, urgent: 0 },
    };
    messages.forEach((m) => {
      if (counts[m.channel]) {
        counts[m.channel].total += 1;
        if (m.priority === 'urgent') {
          counts[m.channel].urgent += 1;
        }
      }
    });
    return counts;
  }, [messages]);

  const threadMessages = useMemo(() => {
    return messages
      .filter((m) => m.channel === activeChannel)
      .filter((m) => (blockFilter === 'ALL' ? true : m.locationBlock === blockFilter))
      .slice()
      .reverse();
  }, [messages, activeChannel, blockFilter]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [threadMessages.length, activeChannel]);

  const activeChannelMeta = CHANNELS.find((c) => c.id === activeChannel) || CHANNELS[0];

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await sendCampusMessage({
        senderUid: uid,
        senderName: userName,
        senderRole: userRole,
        channel: activeChannel,
        locationBlock: composerBlock === 'All Campus' ? '' : composerBlock,
        body: trimmed,
        priority,
      });
      setDraft('');
      setPriority('normal');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (messageId: string) => {
    setDeletingId(messageId);
    try {
      await deleteCampusMessage(messageId);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Sidebar: Channels & Quick Templates */}
      <div className="lg:col-span-4 space-y-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Live Team Channels
              </h2>
            </div>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {messages.length} msgs
            </span>
          </div>

          <div className="space-y-1.5">
            {CHANNELS.map((ch) => {
              const Icon = ch.icon;
              const active = ch.id === activeChannel;
              const stat = channelStats[ch.id];
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setActiveChannel(ch.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                    active
                      ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-900 text-teal-900 dark:text-teal-200'
                      : 'bg-transparent border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-medium truncate">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active
                            ? 'text-teal-700 dark:text-teal-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                      <span className="truncate">{ch.label}</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      {stat.urgent > 0 ? (
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">
                          {stat.urgent} urgent ·{' '}
                        </span>
                      ) : null}
                      {stat.total}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 pl-6 truncate">
                    {ch.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
            Quick Dispatch Templates
          </h3>
          <div className="space-y-2">
            {QUICK_TEMPLATES.map((tpl, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setActiveChannel(tpl.channel);
                  setDraft(tpl.text);
                  setPriority(tpl.priority);
                }}
                className="w-full text-left p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-teal-300 dark:hover:border-teal-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
              >
                <div className="text-[11px] font-medium text-teal-700 dark:text-teal-400 mb-0.5">
                  #{tpl.channel}
                  {tpl.priority === 'urgent' ? ' · Urgent' : ''}
                </div>
                <div className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2">
                  {tpl.text}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right Column: Live Message Stream & Composer */}
      <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[calc(100vh-13rem)] min-h-[520px] max-h-[760px]">
        {/* Thread Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {activeChannelMeta.label}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {activeChannelMeta.description} · Synced across Coordinators, Drivers &amp; Municipality
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={blockFilter}
              onChange={(e) => setBlockFilter(e.target.value)}
              aria-label="Filter messages by block"
              className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="ALL">All Campus Blocks</option>
              {CAMPUS_BLOCKS.map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {threadMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-10">
              <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-700 mb-2" />
              <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No messages in #{activeChannel} yet
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                Send a real-time message below to coordinate pickups, vehicle arrivals, or missed bin alerts with your campus team.
              </p>
            </div>
          ) : (
            threadMessages.map((msg) => {
              const isOwn = msg.senderUid === uid;
              const canDelete = isOwn || isAdmin;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[75%] rounded-xl px-4 py-3 border ${
                      msg.priority === 'urgent'
                        ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/80'
                        : isOwn
                        ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-900'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 text-[11px] mb-1">
                      <div className="font-medium text-slate-700 dark:text-slate-300 truncate">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {isOwn ? 'You' : msg.senderName}
                        </span>
                        <span className="mx-1.5 text-slate-400">·</span>
                        <span className="text-teal-700 dark:text-teal-400">
                          {formatRoleLabel(msg.senderRole)}
                        </span>
                        {msg.locationBlock && (
                          <>
                            <span className="mx-1.5 text-slate-400">·</span>
                            <span className="text-slate-600 dark:text-slate-300">
                              {msg.locationBlock}
                            </span>
                          </>
                        )}
                        {msg.priority === 'urgent' && (
                          <>
                            <span className="mx-1.5 text-slate-400">·</span>
                            <span className="font-semibold text-amber-700 dark:text-amber-400">
                              URGENT
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatMessageTime(msg.createdAt)}
                        </span>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={deletingId === msg.id}
                            onClick={() => handleDelete(msg.id)}
                            title="Delete message"
                            className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words leading-relaxed">
                      {msg.body}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Bottom Composer */}
        <form
          onSubmit={handleSend}
          className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 rounded-b-xl space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <select
                value={composerBlock}
                onChange={(e) => setComposerBlock(e.target.value)}
                aria-label="Tag campus block"
                className="px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                <option value="All Campus">Tag: General Campus</option>
                {CAMPUS_BLOCKS.map((b) => (
                  <option key={b.name} value={b.name}>
                    Block: {b.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setPriority((p) => (p === 'urgent' ? 'normal' : 'urgent'))}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  priority === 'urgent'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                {priority === 'urgent' ? 'Urgent Push Active' : 'Mark Urgent'}
              </button>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Posting as <span className="font-medium">{userName}</span> ({formatRoleLabel(userRole)})
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={1000}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Message #${activeChannel} (Coordinators, Drivers & Municipality)...`}
              className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{sending ? 'Sending...' : 'Send'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
