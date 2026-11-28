import React, { useEffect, useState } from 'react';
import { X, Heart, Zap, Sparkles, RotateCcw } from 'lucide-react';
import { apiRequest } from '../api';

export default function MemeFeedView({ currentUser, onUserUpdated, showToast }) {
  const [memes, setMemes] = useState([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadMemes = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/memes');
      setMemes(res.memes || []);
      setIndex(0);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMemes();
  }, [currentUser?.id]);

  const handleSwipe = async (reaction) => {
    const current = memes[index];
    if (!current) return;

    try {
      const res = await apiRequest(`/memes/${current.id}/swipe`, {
        method: 'POST',
        body: JSON.stringify({ reaction })
      });
      if (reaction === 'super_schmooze') {
        showToast('Super-Schmoozed! Meme DNA boosted.');
      }
      onUserUpdated?.({ ...currentUser, memeDna: res.memeDna });
      setIndex((prev) => prev + 1);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const activeMeme = memes[index];

  return (
    <div className="p-4 space-y-4 pb-20">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-white">Daily Meme Feed</h2>
          <p className="text-[11px] text-slate-400">
            Swipe memes to calibrate your Humor DNA for Dating &amp; Hangouts
          </p>
        </div>
        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30">
          <Sparkles className="w-3 h-3 inline mr-1" />
          {currentUser?.humorArchetype?.split(' ')[0]}
        </span>
      </div>

      {loading ? (
        <div className="py-20 text-center text-xs text-slate-400">Loading fresh memes...</div>
      ) : !activeMeme ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-3">
          <p className="text-base font-bold text-white">You&apos;ve swiped today&apos;s stack!</p>
          <p className="text-xs text-slate-400">
            Your Meme DNA is calibrated. Check out Hangouts or Matches to meet people who share your humor.
          </p>
          <button
            onClick={loadMemes}
            className="px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Replay Stack
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Meme Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
            <div className="p-4 bg-slate-950/60 border-b border-slate-800/80">
              <div className="flex gap-1.5 mb-2">
                {activeMeme.genres.map((g) => (
                  <span
                    key={g}
                    className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-violet-500/15 text-violet-300"
                  >
                    {g}
                  </span>
                ))}
              </div>
              <p className="text-sm font-bold text-white leading-snug">{activeMeme.caption}</p>
            </div>

            <div className="relative h-72 bg-slate-950">
              <img
                src={activeMeme.imageUrl}
                alt={activeMeme.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="px-4 py-2.5 flex items-center justify-between text-[11px] text-slate-400">
              <span>{activeMeme.title}</span>
              <span>
                {index + 1} / {memes.length}
              </span>
            </div>
          </div>

          {/* Swipe Controls */}
          <div className="flex items-center justify-center gap-5 pt-1">
            <button
              onClick={() => handleSwipe('pass')}
              aria-label="Pass meme"
              className="w-14 h-14 rounded-full bg-slate-900 border border-slate-700 hover:border-rose-500/60 text-rose-400 flex items-center justify-center shadow-lg transition-transform active:scale-95"
            >
              <X className="w-6 h-6" />
            </button>

            <button
              onClick={() => handleSwipe('super_schmooze')}
              aria-label="Super Schmooze meme"
              className="w-12 h-12 rounded-full bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 text-amber-400 flex items-center justify-center shadow-lg transition-transform active:scale-95"
            >
              <Zap className="w-5 h-5 fill-amber-400" />
            </button>

            <button
              onClick={() => handleSwipe('like')}
              aria-label="Like meme"
              className="w-14 h-14 rounded-full bg-gradient-to-br from-violet-600 to-pink-600 text-white flex items-center justify-center shadow-lg shadow-pink-500/20 transition-transform active:scale-95"
            >
              <Heart className="w-6 h-6 fill-white" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
