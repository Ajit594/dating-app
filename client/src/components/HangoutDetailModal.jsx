import React, { useEffect, useState } from 'react';
import {
  X,
  Calendar,
  MapPin,
  Users,
  Sparkles,
  ShieldAlert,
  Send,
  Check,
  XCircle,
  Ban,
  Flag,
  UserPlus
} from 'lucide-react';
import { apiRequest } from '../api';
import { INTENT_META, BUDGET_LABELS } from '../constants';

export default function HangoutDetailModal({
  activityId,
  onClose,
  onChanged,
  onInvite,
  showToast
}) {
  const [detail, setDetail] = useState(null);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [canViewChat, setCanViewChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [showSafety, setShowSafety] = useState(false);

  const loadDetail = async () => {
    try {
      setLoading(true);
      const res = await apiRequest(`/hangouts/${activityId}`);
      setDetail(res.activity);
      setPendingRequests(res.pendingRequests || []);
      setChatMessages(res.chatMessages || []);
      setCanViewChat(res.canViewChat);
    } catch (err) {
      showToast(err.message, 'error');
      onClose();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activityId) loadDetail();
  }, [activityId]);

  const handleJoin = async () => {
    try {
      const res = await apiRequest(`/hangouts/${activityId}/join`, { method: 'POST' });
      showToast(
        res.participant.status === 'pending_approval'
          ? 'Join request sent to host!'
          : 'You joined the hangout!'
      );
      await loadDetail();
      onChanged();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleLeave = async () => {
    try {
      await apiRequest(`/hangouts/${activityId}/leave`, { method: 'POST' });
      showToast('You left the hangout.');
      await loadDetail();
      onChanged();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleManageRequest = async (userId, action) => {
    try {
      await apiRequest(`/hangouts/${activityId}/manage-request`, {
        method: 'POST',
        body: JSON.stringify({ userId, action })
      });
      showToast(action === 'approve' ? 'Participant approved!' : 'Request declined.');
      await loadDetail();
      onChanged();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCancelActivity = async () => {
    try {
      await apiRequest(`/hangouts/${activityId}/cancel`, { method: 'PATCH' });
      showToast('Hangout cancelled.');
      await loadDetail();
      onChanged();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    try {
      const res = await apiRequest(`/hangouts/${activityId}/chat`, {
        method: 'POST',
        body: JSON.stringify({ text: chatInput })
      });
      setChatMessages((prev) => [...prev, res.message]);
      setChatInput('');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleReport = async () => {
    try {
      await apiRequest('/safety/report', {
        method: 'POST',
        body: JSON.stringify({
          targetType: 'hangout',
          targetId: activityId,
          reason: 'Safety concern / inappropriate listing'
        })
      });
      showToast('Report submitted. Thank you for keeping Schmooze safe.');
      setShowSafety(false);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleBlockHost = async () => {
    if (!detail?.host?.id) return;
    try {
      await apiRequest('/safety/block', {
        method: 'POST',
        body: JSON.stringify({ targetUserId: detail.host.id })
      });
      showToast(`Blocked ${detail.host.name}. Their hangouts are now hidden.`);
      onChanged();
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading || !detail) {
    return (
      <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-sm text-slate-300">
          Loading hangout details...
        </div>
      </div>
    );
  }

  const intent = INTENT_META[detail.intent] || INTENT_META.activity;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="bg-slate-950 border border-slate-800 w-full max-w-md max-h-[92vh] rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col">
        {/* Top Image */}
        <div className="relative h-44 shrink-0">
          <img src={detail.coverImage} alt={detail.title} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent" />
          <button
            onClick={onClose}
            className="absolute top-3 right-3 p-2 rounded-full bg-slate-950/70 text-white hover:bg-slate-900"
          >
            <X className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowSafety(!showSafety)}
            title="Safety options"
            className="absolute top-3 left-3 p-2 rounded-full bg-slate-950/70 text-slate-200 hover:bg-slate-900"
          >
            <ShieldAlert className="w-4 h-4" />
          </button>
          <div className="absolute bottom-3 left-4 right-4">
            <span className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full border mb-1.5 ${intent.badge}`}>
              {intent.label} · {detail.status.toUpperCase()}
            </span>
            <h2 className="text-lg font-extrabold text-white leading-tight">{detail.title}</h2>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
          {showSafety && (
            <div className="bg-rose-950/40 border border-rose-500/30 rounded-xl p-3 space-y-2">
              <p className="text-xs font-semibold text-rose-200">Trust &amp; Safety Actions</p>
              <div className="flex gap-2">
                <button
                  onClick={handleReport}
                  className="flex-1 py-1.5 px-2.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Flag className="w-3.5 h-3.5" /> Report Hangout
                </button>
                {!detail.isHost && (
                  <button
                    onClick={handleBlockHost}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Ban className="w-3.5 h-3.5" /> Block Host
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Meme Compatibility Callout */}
          <div className="bg-violet-500/10 border border-violet-500/25 rounded-xl p-3 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-violet-200">
                {detail.memeCompatibility}% Humor Compatibility
              </p>
              <p className="text-[11px] text-slate-300 mt-0.5">{detail.compatibilityReason}</p>
            </div>
          </div>

          <p className="text-xs text-slate-200 leading-relaxed">{detail.description}</p>

          {/* Logistics */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-violet-400" />
              <span>{detail.date} at {detail.time}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-400" />
              <span>
                {detail.location} — <strong className="text-slate-100">{detail.venue}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-pink-400" />
              <span>
                {detail.participantCount} of {detail.groupSize} spots filled ·{' '}
                <span className="text-amber-300">{BUDGET_LABELS[detail.budgetType]}</span>
              </span>
            </div>
          </div>

          {/* Public Venue Safety Tip */}
          <p className="text-[11px] text-slate-400 bg-slate-900/60 border border-slate-800/70 rounded-xl px-3 py-2">
            Safety tip: Meet in public places for first-time hangouts and keep coordination inside Schmooze chat.
          </p>

          {/* Participants */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Participants ({detail.participants.length})
              </h4>
              {detail.status === 'active' && (
                <button
                  onClick={() => onInvite(detail)}
                  className="text-xs font-semibold text-violet-400 hover:text-violet-300 flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Invite
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {detail.participants.map((p) => (
                <div
                  key={p.userId}
                  className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-full pl-1 pr-2.5 py-1"
                >
                  <img src={p.avatar} alt={p.name} className="w-5 h-5 rounded-full object-cover" />
                  <span className="text-[11px] font-medium text-slate-200">
                    {p.name}
                    {p.role === 'host' ? ' (Host)' : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Pending Requests (Host Only) */}
          {detail.isHost && pendingRequests.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Join Requests ({pendingRequests.length})
              </h4>
              {pendingRequests.map((req) => (
                <div
                  key={req.userId}
                  className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-xl p-2.5"
                >
                  <div className="flex items-center gap-2">
                    <img src={req.avatar} alt={req.name} className="w-7 h-7 rounded-full object-cover" />
                    <div>
                      <p className="text-xs font-semibold text-white">{req.name}</p>
                      <p className="text-[10px] text-slate-400">{req.humorArchetype}</p>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handleManageRequest(req.userId, 'approve')}
                      className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleManageRequest(req.userId, 'reject')}
                      className="p-1.5 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Activity Chat */}
          <div className="border-t border-slate-800 pt-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Activity Chat
            </h4>
            {!canViewChat ? (
              <p className="text-xs text-slate-400 bg-slate-900 rounded-xl p-3 border border-slate-800">
                Join this hangout to coordinate details in the group chat.
              </p>
            ) : (
              <div className="space-y-2">
                <div className="max-h-40 overflow-y-auto space-y-2 bg-slate-900/70 border border-slate-800 rounded-xl p-2.5">
                  {chatMessages.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-2">No messages yet. Say hi!</p>
                  ) : (
                    chatMessages.map((m) => (
                      <div key={m.id} className={m.isSystem ? 'text-center' : 'flex items-start gap-2'}>
                        {m.isSystem ? (
                          <span className="text-[10px] text-slate-400 italic">{m.text}</span>
                        ) : (
                          <>
                            <img
                              src={m.senderAvatar}
                              alt={m.senderName}
                              className="w-6 h-6 rounded-full object-cover mt-0.5"
                            />
                            <div className="bg-slate-800 rounded-xl px-2.5 py-1.5 max-w-[85%]">
                              <p className="text-[10px] font-bold text-violet-300">{m.senderName}</p>
                              <p className="text-xs text-slate-100">{m.text}</p>
                            </div>
                          </>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {detail.status === 'active' && (
                  <form onSubmit={handleSendChat} className="flex gap-2">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Coordinate meetup time or spot..."
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                    />
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-800 bg-slate-950 flex gap-2">
          {detail.status !== 'active' ? (
            <div className="w-full text-center text-xs font-semibold text-slate-400 py-2">
              This hangout is {detail.status}.
            </div>
          ) : detail.isHost ? (
            <button
              onClick={handleCancelActivity}
              className="w-full py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-bold"
            >
              Cancel Hangout
            </button>
          ) : detail.viewerStatus === 'accepted' || detail.viewerStatus === 'pending_approval' ? (
            <button
              onClick={handleLeave}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
            >
              {detail.viewerStatus === 'pending_approval' ? 'Cancel Join Request' : 'Leave Hangout'}
            </button>
          ) : (
            <button
              disabled={detail.spotsLeft === 0}
              onClick={handleJoin}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white text-xs font-bold disabled:opacity-50"
            >
              {detail.spotsLeft === 0
                ? 'Activity Full'
                : detail.requiresApproval
                  ? 'Request to Join'
                  : 'Join Hangout'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
