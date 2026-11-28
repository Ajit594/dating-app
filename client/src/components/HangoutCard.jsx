import React from 'react';
import {
  MapPin,
  Calendar,
  Users,
  Bookmark,
  Sparkles,
  UserPlus,
  X,
  Check,
  Clock,
  ShieldCheck
} from 'lucide-react';
import { INTENT_META, BUDGET_LABELS } from '../constants';

export default function HangoutCard({
  activity,
  onOpen,
  onJoin,
  onLeave,
  onSave,
  onInvite,
  onSkip
}) {
  const intent = INTENT_META[activity.intent] || INTENT_META.activity;
  const isFull = activity.spotsLeft === 0;
  const budgetText =
    activity.budgetType === 'split' && activity.budgetAmount > 0
      ? `~$${activity.budgetAmount} split`
      : activity.budgetType === 'companion_rate' && activity.budgetAmount > 0
        ? `$${activity.budgetAmount}/hr`
        : BUDGET_LABELS[activity.budgetType] || 'Free';

  return (
    <div className="bg-slate-900 border border-slate-800/90 rounded-2xl overflow-hidden shadow-lg transition-all hover:border-slate-700/90">
      {/* Cover image header */}
      <div
        onClick={() => onOpen(activity)}
        className="relative h-40 w-full cursor-pointer overflow-hidden bg-slate-800"
      >
        <img
          src={activity.coverImage}
          alt={activity.title}
          className="w-full h-full object-cover"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />

        {/* Top badges */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border backdrop-blur-md ${intent.badge}`}>
            {intent.label}
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-violet-600/90 text-white backdrop-blur-md shadow">
            <Sparkles className="w-3 h-3" /> {activity.memeCompatibility}% Humor Match
          </span>
        </div>

        {/* Bottom image overlay: category & title */}
        <div className="absolute bottom-3 left-3 right-3">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-900/80 text-slate-200 px-2 py-0.5 rounded-md border border-slate-700/60">
              {activity.category}
            </span>
            <span className="text-[11px] font-medium text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-md border border-amber-500/25">
              {budgetText}
            </span>
          </div>
          <h3 className="text-base font-bold text-white leading-snug line-clamp-1">
            {activity.title}
          </h3>
        </div>
      </div>

      {/* Body */}
      <div className="p-3.5 space-y-3">
        {/* Host row */}
        {activity.host && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src={activity.host.avatar}
                alt={activity.host.name}
                className="w-8 h-8 rounded-full object-cover border border-slate-700"
              />
              <div>
                <div className="flex items-center gap-1">
                  <span className="text-xs font-semibold text-slate-100">
                    {activity.host.name}, {activity.host.age}
                  </span>
                  {activity.host.verified && (
                    <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
                  )}
                </div>
                <p className="text-[11px] text-slate-400 line-clamp-1">
                  {activity.host.humorArchetype}
                </p>
              </div>
            </div>

            <button
              onClick={() => onSave(activity.id)}
              title={activity.isSaved ? 'Remove bookmark' : 'Save hangout'}
              className={`p-2 rounded-xl border transition-colors ${
                activity.isSaved
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                  : 'bg-slate-800/70 border-slate-700/60 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${activity.isSaved ? 'fill-amber-400' : ''}`} />
            </button>
          </div>
        )}

        {/* Description */}
        <p
          onClick={() => onOpen(activity)}
          className="text-xs text-slate-300 leading-relaxed line-clamp-2 cursor-pointer"
        >
          {activity.description}
        </p>

        {/* Meta grid */}
        <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300 bg-slate-950/50 rounded-xl p-2.5 border border-slate-800/70">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <span className="truncate">{activity.date} · {activity.time}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-pink-400 shrink-0" />
            <span>
              {activity.participantCount}/{activity.groupSize} going
            </span>
          </div>
          <div className="flex items-center gap-1.5 col-span-2">
            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">
              {activity.location}
              {activity.distanceKm !== null ? ` (~${activity.distanceKm} km)` : ''}
            </span>
          </div>
        </div>

        {/* Shared Interests */}
        {activity.sharedInterests?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {activity.sharedInterests.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700/60"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Actions row */}
        <div className="flex items-center gap-2 pt-1">
          {activity.isHost ? (
            <button
              onClick={() => onOpen(activity)}
              className="flex-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors"
            >
              Manage Hangout
            </button>
          ) : activity.viewerStatus === 'accepted' ? (
            <button
              onClick={() => onLeave(activity.id)}
              className="flex-1 py-2 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Check className="w-3.5 h-3.5" /> Joined (Leave)
            </button>
          ) : activity.viewerStatus === 'pending_approval' ? (
            <button
              onClick={() => onLeave(activity.id)}
              className="flex-1 py-2 px-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Clock className="w-3.5 h-3.5" /> Pending Approval
            </button>
          ) : (
            <button
              disabled={isFull}
              onClick={() => onJoin(activity.id)}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold transition-colors ${
                isFull
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white shadow-md shadow-violet-600/20'
              }`}
            >
              {isFull
                ? 'Activity Full'
                : activity.requiresApproval
                  ? 'Request to Join'
                  : 'Join Hangout'}
            </button>
          )}

          <button
            onClick={() => onInvite(activity)}
            title="Invite a friend or match"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/70 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
          </button>

          {onSkip && !activity.isHost && !activity.viewerStatus && (
            <button
              onClick={() => onSkip(activity.id)}
              title="Skip for now"
              className="p-2 rounded-xl bg-slate-800/70 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-700/60 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
