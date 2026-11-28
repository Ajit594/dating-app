import React, { useEffect, useState } from 'react';
import { Sparkles, ShieldCheck, Users, Save, Ban } from 'lucide-react';
import { apiRequest } from '../api';

export default function ProfileView({ currentUser, onUserUpdated, showToast }) {
  const [companionEnabled, setCompanionEnabled] = useState(
    Boolean(currentUser?.companionProfile?.enabled)
  );
  const [companionBio, setCompanionBio] = useState(
    currentUser?.companionProfile?.bio || ''
  );
  const [rateType, setRateType] = useState(
    currentUser?.companionProfile?.rateType || 'free'
  );
  const [hourlyRate, setHourlyRate] = useState(
    currentUser?.companionProfile?.hourlyRate || 0
  );
  const [availability, setAvailability] = useState(
    currentUser?.companionProfile?.availability || 'Weekends'
  );
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setCompanionEnabled(Boolean(currentUser.companionProfile?.enabled));
      setCompanionBio(currentUser.companionProfile?.bio || '');
      setRateType(currentUser.companionProfile?.rateType || 'free');
      setHourlyRate(currentUser.companionProfile?.hourlyRate || 0);
      setAvailability(currentUser.companionProfile?.availability || 'Weekends');
    }
    apiRequest('/safety/blocked')
      .then((res) => setBlockedUsers(res.blocked || []))
      .catch(() => {});
  }, [currentUser?.id]);

  const handleSaveCompanion = async () => {
    setSaving(true);
    try {
      const res = await apiRequest('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          companionProfile: {
            enabled: companionEnabled,
            bio: companionBio,
            rateType,
            hourlyRate: rateType === 'free' ? 0 : Number(hourlyRate),
            availability
          }
        })
      });
      onUserUpdated?.(res.user);
      showToast('Profile & companion settings saved!');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUnblock = async (targetUserId) => {
    try {
      await apiRequest(`/safety/block/${targetUserId}`, { method: 'DELETE' });
      setBlockedUsers((prev) => prev.filter((b) => b.blockedUserId !== targetUserId));
      showToast('User unblocked.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (!currentUser) return null;

  return (
    <div className="p-4 space-y-5 pb-20">
      {/* User Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 flex items-center gap-3.5">
        <img
          src={currentUser.avatar}
          alt={currentUser.name}
          className="w-16 h-16 rounded-2xl object-cover border-2 border-violet-500/40"
        />
        <div>
          <div className="flex items-center gap-1.5">
            <h2 className="text-base font-extrabold text-white">
              {currentUser.name}, {currentUser.age}
            </h2>
            {currentUser.verified && <ShieldCheck className="w-4 h-4 text-sky-400" />}
          </div>
          <p className="text-xs text-slate-400">{currentUser.location}</p>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-violet-300 mt-1">
            <Sparkles className="w-3 h-3" /> {currentUser.humorArchetype}
          </span>
        </div>
      </div>

      {/* Meme DNA Bars */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Your Meme DNA Profile
        </h3>
        <div className="space-y-2">
          {Object.entries(currentUser.memeDna || {}).map(([genre, score]) => (
            <div key={genre} className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="capitalize font-medium text-slate-300">{genre}</span>
                <span className="font-bold text-violet-300">{score}%</span>
              </div>
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-violet-500 to-pink-500 rounded-full"
                  style={{ width: `${score}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Optional Social Companion Mode */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400" />
            <div>
              <h3 className="text-xs font-bold text-white">Social Companion Profile</h3>
              <p className="text-[10px] text-slate-400">
                Optional platonic listing for city tours, hobbies &amp; +1 hangouts
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={companionEnabled}
            onChange={(e) => setCompanionEnabled(e.target.checked)}
            className="w-4 h-4 accent-emerald-500"
          />
        </div>

        {companionEnabled && (
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Companion Bio
              </label>
              <textarea
                rows={2}
                value={companionBio}
                onChange={(e) => setCompanionBio(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Pricing Mode
                </label>
                <select
                  value={rateType}
                  onChange={(e) => setRateType(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2 text-xs text-white"
                >
                  <option value="free">Free Social (Recommended)</option>
                  <option value="optional_paid">Optional Hourly Rate</option>
                </select>
              </div>
              {rateType === 'optional_paid' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Rate ($/hr)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2 text-xs text-white"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Availability
              </label>
              <input
                type="text"
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2 text-xs text-white"
              />
            </div>
          </div>
        )}

        <button
          disabled={saving}
          onClick={handleSaveCompanion}
          className="w-full py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
        >
          <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Companion Settings'}
        </button>
      </div>

      {/* Trust & Safety */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Ban className="w-3.5 h-3.5 text-rose-400" /> Blocked Users ({blockedUsers.length})
        </h3>
        {blockedUsers.length === 0 ? (
          <p className="text-xs text-slate-500">No blocked users.</p>
        ) : (
          blockedUsers.map((b) => (
            <div key={b.id} className="flex items-center justify-between bg-slate-950 rounded-xl p-2.5">
              <span className="text-xs text-slate-200">{b.name}</span>
              <button
                onClick={() => handleUnblock(b.blockedUserId)}
                className="text-xs text-violet-400 font-semibold"
              >
                Unblock
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
