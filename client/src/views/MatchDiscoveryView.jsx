import React, { useEffect, useState } from 'react';
import { Heart, X, MapPin, Sparkles, ShieldCheck, MessageCircle } from 'lucide-react';
import { apiRequest } from '../api';

export default function MatchDiscoveryView({ currentUser, showToast, onOpenChat }) {
  const [profiles, setProfiles] = useState([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadProfiles = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/profiles/discover');
      setProfiles(res.profiles || []);
      setIndex(0);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfiles();
  }, [currentUser?.id]);

  const handleLike = async (profile) => {
    try {
      const res = await apiRequest(`/profiles/${profile.id}/like`, {
        method: 'POST',
        body: JSON.stringify({ matchType: 'dating' })
      });
      showToast(
        res.isNew
          ? `It's a Schmooze Match with ${profile.name}! (${profile.humorCompatibility}% humor overlap)`
          : `Already matched with ${profile.name}!`
      );
      setIndex((prev) => prev + 1);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const activeProfile = profiles[index];

  return (
    <div className="p-4 space-y-4 pb-20">
      <div>
        <h2 className="text-lg font-extrabold text-white">Dating &amp; Matches</h2>
        <p className="text-[11px] text-slate-400">
          Profiles ranked by your Meme DNA compatibility
        </p>
      </div>

      {loading ? (
        <div className="py-20 text-center text-xs text-slate-400">Finding matches...</div>
      ) : !activeProfile ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-3">
          <p className="text-base font-bold text-white">You&apos;ve seen everyone nearby!</p>
          <p className="text-xs text-slate-400">
            Check out Schmooze Hangouts to meet people around real activities, or open Chat to message your matches.
          </p>
          <button
            onClick={() => setIndex(0)}
            className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-semibold text-violet-300"
          >
            Review Profiles Again
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
            <div className="relative h-80 bg-slate-950">
              <img
                src={activeProfile.avatar}
                alt={activeProfile.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />

              <div className="absolute top-3 right-3">
                <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full bg-violet-600/90 text-white backdrop-blur-md shadow">
                  <Sparkles className="w-3.5 h-3.5" /> {activeProfile.humorCompatibility}% Match
                </span>
              </div>

              <div className="absolute bottom-3 left-4 right-4">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xl font-extrabold text-white">
                    {activeProfile.name}, {activeProfile.age}
                  </h3>
                  {activeProfile.verified && <ShieldCheck className="w-4 h-4 text-sky-400" />}
                </div>
                <p className="text-xs text-slate-300 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                  {activeProfile.location}
                  {activeProfile.distanceKm !== null ? ` (~${activeProfile.distanceKm} km)` : ''}
                </p>
              </div>
            </div>

            <div className="p-4 space-y-3">
              <div className="text-[11px] font-medium text-violet-300 bg-violet-500/10 border border-violet-500/20 rounded-xl px-3 py-2">
                {activeProfile.compatibilityReason}
              </div>

              <p className="text-xs text-slate-200 leading-relaxed">{activeProfile.bio}</p>

              <div className="flex flex-wrap gap-1.5">
                {activeProfile.interests?.map((interest) => (
                  <span
                    key={interest}
                    className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-slate-800 text-slate-200 border border-slate-700"
                  >
                    {interest}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-5">
            <button
              onClick={() => setIndex((prev) => prev + 1)}
              className="w-14 h-14 rounded-full bg-slate-900 border border-slate-700 hover:border-rose-500/60 text-rose-400 flex items-center justify-center shadow-lg"
            >
              <X className="w-6 h-6" />
            </button>

            {activeProfile.alreadyMatched ? (
              <button
                onClick={onOpenChat}
                className="px-6 py-3.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg"
              >
                <MessageCircle className="w-4 h-4" /> Already Matched — Chat
              </button>
            ) : (
              <button
                onClick={() => handleLike(activeProfile)}
                className="w-14 h-14 rounded-full bg-gradient-to-br from-violet-600 to-pink-600 text-white flex items-center justify-center shadow-lg shadow-pink-500/20"
              >
                <Heart className="w-6 h-6 fill-white" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
