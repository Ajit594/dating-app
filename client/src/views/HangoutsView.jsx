import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Sparkles,
  CalendarCheck,
  Users,
  Inbox,
  Check,
  X
} from 'lucide-react';
import { apiRequest } from '../api';
import { ACTIVITY_CATEGORIES, INTENT_META } from '../constants';
import HangoutCard from '../components/HangoutCard';
import HangoutDetailModal from '../components/HangoutDetailModal';
import CreateHangoutModal from '../components/CreateHangoutModal';
import InviteFriendsModal from '../components/InviteFriendsModal';
import CompanionCard from '../components/CompanionCard';

export default function HangoutsView({ currentUser, showToast, onOpenChat, onBadgeUpdate }) {
  const [subTab, setSubTab] = useState('discover'); // discover | my | companions
  const [activities, setActivities] = useState([]);
  const [myData, setMyData] = useState(null);
  const [companions, setCompanions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [intent, setIntent] = useState('all');
  const [skippedIds, setSkippedIds] = useState(new Set());
  const [freeCompanionsOnly, setFreeCompanionsOnly] = useState(false);

  // Modals
  const [selectedActivityId, setSelectedActivityId] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [inviteTarget, setInviteTarget] = useState(null);

  const loadFeed = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== 'All') params.set('category', category);
      if (intent !== 'all') params.set('intent', intent);
      if (search.trim()) params.set('search', search.trim());

      const [feedRes, myRes, compRes] = await Promise.all([
        apiRequest(`/hangouts?${params.toString()}`),
        apiRequest('/hangouts/my/all'),
        apiRequest(`/profiles/companions${freeCompanionsOnly ? '?rateFilter=free' : ''}`)
      ]);
      setActivities(feedRes.activities || []);
      setMyData(myRes);
      setCompanions(compRes.companions || []);
      onBadgeUpdate?.(myRes.invitationsReceived?.length || 0);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeed();
  }, [currentUser?.id, category, intent, freeCompanionsOnly]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadFeed();
  };

  const handleJoin = async (id) => {
    try {
      const res = await apiRequest(`/hangouts/${id}/join`, { method: 'POST' });
      showToast(
        res.participant.status === 'pending_approval'
          ? 'Join request sent to host!'
          : 'You joined the hangout!'
      );
      loadFeed();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleLeave = async (id) => {
    try {
      await apiRequest(`/hangouts/${id}/leave`, { method: 'POST' });
      showToast('Left hangout.');
      loadFeed();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSave = async (id) => {
    try {
      const res = await apiRequest(`/hangouts/${id}/save`, { method: 'POST' });
      showToast(res.saved ? 'Saved to your hangouts' : 'Removed from saved');
      loadFeed();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSkip = (id) => {
    setSkippedIds((prev) => new Set([...prev, id]));
  };

  const handleRespondInvite = async (activityId, invitationId, action) => {
    try {
      await apiRequest(`/hangouts/${activityId}/respond-invite`, {
        method: 'POST',
        body: JSON.stringify({ invitationId, action })
      });
      showToast(action === 'accept' ? 'Invite accepted! Added to your hangouts.' : 'Invite declined.');
      loadFeed();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleConnectCompanion = async (companion) => {
    try {
      await apiRequest(`/profiles/${companion.id}/like`, {
        method: 'POST',
        body: JSON.stringify({ matchType: 'social' })
      });
      showToast(`Connected with ${companion.name}! Opening chat...`);
      onOpenChat();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const visibleActivities = activities.filter((a) => !skippedIds.has(a.id));
  const pendingInvites = myData?.invitationsReceived || [];

  return (
    <div className="p-4 space-y-4 pb-20">
      {/* Top Action Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-white tracking-tight">Schmooze Hangouts</h2>
          <p className="text-[11px] text-slate-400">
            Find people to do real things with — powered by Meme DNA
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-violet-600/20 shrink-0"
        >
          <Plus className="w-4 h-4" /> Create
        </button>
      </div>

      {/* Sub-navigation tabs */}
      <div className="grid grid-cols-3 gap-1.5 bg-slate-900 p-1 rounded-2xl border border-slate-800">
        <button
          onClick={() => setSubTab('discover')}
          className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
            subTab === 'discover' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" /> Discover
        </button>
        <button
          onClick={() => setSubTab('my')}
          className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors relative ${
            subTab === 'my' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <CalendarCheck className="w-3.5 h-3.5" /> My Hangouts
          {pendingInvites.length > 0 && (
            <span className="ml-0.5 px-1.5 py-0.2 bg-pink-500 text-white text-[10px] rounded-full">
              {pendingInvites.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setSubTab('companions')}
          className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
            subTab === 'companions' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="w-3.5 h-3.5" /> Companions
        </button>
      </div>

      {/* DISCOVER TAB */}
      {subTab === 'discover' && (
        <div className="space-y-3">
          {/* Search Bar */}
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search coffee, bowling, SoHo, or host name..."
              className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </form>

          {/* Intent Pills */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <button
              onClick={() => setIntent('all')}
              className={`shrink-0 text-[11px] font-semibold px-3 py-1.5 rounded-full border transition-colors ${
                intent === 'all'
                  ? 'bg-white text-slate-950 border-white'
                  : 'bg-slate-900 text-slate-300 border-slate-800'
              }`}
            >
              All Intents
            </button>
            {Object.entries(INTENT_META).map(([key, meta]) => (
              <button
                key={key}
                onClick={() => setIntent(key)}
                className={`shrink-0 text-[11px] font-semibold px-3 py-1.5 rounded-full border transition-colors ${
                  intent === key
                    ? 'bg-violet-600 text-white border-violet-500'
                    : 'bg-slate-900 text-slate-300 border-slate-800'
                }`}
              >
                {meta.short}
              </button>
            ))}
          </div>

          {/* Category Chips */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {ACTIVITY_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-lg transition-colors ${
                  category === cat
                    ? 'bg-violet-500/20 text-violet-300 border border-violet-500/40'
                    : 'bg-slate-900/60 text-slate-400 border border-slate-800/70'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Feed Cards */}
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Ranking hangouts by humor compatibility &amp; distance...
            </div>
          ) : visibleActivities.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-2">
              <p className="text-sm font-bold text-white">No hangouts match these filters</p>
              <p className="text-xs text-slate-400">
                Try broadening your category or start your own hangout!
              </p>
              <button
                onClick={() => {
                  setCategory('All');
                  setIntent('all');
                  setSearch('');
                  setSkippedIds(new Set());
                }}
                className="mt-2 px-4 py-2 rounded-xl bg-slate-800 text-xs font-semibold text-violet-300"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleActivities.map((act) => (
                <HangoutCard
                  key={act.id}
                  activity={act}
                  onOpen={(a) => setSelectedActivityId(a.id)}
                  onJoin={handleJoin}
                  onLeave={handleLeave}
                  onSave={handleSave}
                  onInvite={(a) => setInviteTarget(a)}
                  onSkip={handleSkip}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* MY HANGOUTS TAB */}
      {subTab === 'my' && myData && (
        <div className="space-y-5">
          {/* Pending Invitations */}
          {pendingInvites.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-pink-400 flex items-center gap-1.5">
                <Inbox className="w-3.5 h-3.5" /> Pending Invitations ({pendingInvites.length})
              </h3>
              {pendingInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="bg-slate-900 border border-pink-500/30 rounded-2xl p-3.5 space-y-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <img
                      src={inv.sender?.avatar}
                      alt={inv.sender?.name}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                    <div className="flex-1">
                      <p className="text-xs font-bold text-white">
                        {inv.sender?.name} invited you to {inv.activity?.title}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {inv.activity?.date} · {inv.activity?.location}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 italic bg-slate-950/60 rounded-xl p-2">
                    &ldquo;{inv.message}&rdquo;
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleRespondInvite(inv.activityId, inv.id, 'accept')}
                      className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" /> Accept
                    </button>
                    <button
                      onClick={() => handleRespondInvite(inv.activityId, inv.id, 'decline')}
                      className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" /> Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Upcoming */}
          <SectionList
            title="Upcoming Hangouts"
            items={myData.upcoming}
            emptyText="No upcoming hangouts yet. Join one from Discover!"
            onOpen={(a) => setSelectedActivityId(a.id)}
            onJoin={handleJoin}
            onLeave={handleLeave}
            onSave={handleSave}
            onInvite={(a) => setInviteTarget(a)}
          />

          {/* Saved */}
          {myData.saved?.length > 0 && (
            <SectionList
              title="Saved for Later"
              items={myData.saved}
              onOpen={(a) => setSelectedActivityId(a.id)}
              onJoin={handleJoin}
              onLeave={handleLeave}
              onSave={handleSave}
              onInvite={(a) => setInviteTarget(a)}
            />
          )}

          {/* History (Completed & Cancelled) */}
          {(myData.completed?.length > 0 || myData.cancelled?.length > 0) && (
            <SectionList
              title="Hangout History (Completed / Cancelled)"
              items={[...(myData.completed || []), ...(myData.cancelled || [])]}
              onOpen={(a) => setSelectedActivityId(a.id)}
              onJoin={handleJoin}
              onLeave={handleLeave}
              onSave={handleSave}
              onInvite={(a) => setInviteTarget(a)}
            />
          )}
        </div>
      )}

      {/* COMPANIONS TAB */}
      {subTab === 'companions' && (
        <div className="space-y-3">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-white">Local Social Companions</p>
              <p className="text-[11px] text-slate-400">
                Verified members open to platonic city tours, hobbies &amp; +1 events.
              </p>
            </div>
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 shrink-0 cursor-pointer">
              <input
                type="checkbox"
                checked={freeCompanionsOnly}
                onChange={(e) => setFreeCompanionsOnly(e.target.checked)}
                className="accent-emerald-500"
              />
              Free only
            </label>
          </div>

          {companions.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-400">
              No companion profiles match your filter.
            </div>
          ) : (
            companions.map((c) => (
              <CompanionCard
                key={c.id}
                companion={c}
                onConnect={handleConnectCompanion}
              />
            ))
          )}
        </div>
      )}

      {/* Modals */}
      {selectedActivityId && (
        <HangoutDetailModal
          activityId={selectedActivityId}
          onClose={() => setSelectedActivityId(null)}
          onChanged={loadFeed}
          onInvite={(act) => setInviteTarget(act)}
          showToast={showToast}
        />
      )}

      {showCreate && (
        <CreateHangoutModal
          onClose={() => setShowCreate(false)}
          onCreated={loadFeed}
          showToast={showToast}
        />
      )}

      {inviteTarget && (
        <InviteFriendsModal
          activity={inviteTarget}
          onClose={() => setInviteTarget(null)}
          showToast={showToast}
        />
      )}
    </div>
  );
}

function SectionList({ title, items, emptyText, onOpen, onJoin, onLeave, onSave, onInvite }) {
  return (
    <div className="space-y-2.5">
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
        {title} ({items?.length || 0})
      </h3>
      {!items || items.length === 0 ? (
        <p className="text-xs text-slate-500 bg-slate-900/50 border border-slate-800/70 rounded-xl p-4 text-center">
          {emptyText}
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((act) => (
            <HangoutCard
              key={act.id}
              activity={act}
              onOpen={onOpen}
              onJoin={onJoin}
              onLeave={onLeave}
              onSave={onSave}
              onInvite={onInvite}
            />
          ))}
        </div>
      )}
    </div>
  );
}
