import React from 'react';
import { MapPin, Globe, Clock, Sparkles, ShieldCheck, MessageCircle } from 'lucide-react';

export default function CompanionCard({ companion, onConnect }) {
  const cp = companion.companionProfile;
  const isFree = cp.rateType === 'free' || cp.hourlyRate === 0;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src={companion.avatar}
            alt={companion.name}
            className="w-12 h-12 rounded-2xl object-cover border border-slate-700"
          />
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-bold text-white">
                {companion.name}, {companion.age}
              </h3>
              {companion.verified && <ShieldCheck className="w-4 h-4 text-sky-400" />}
            </div>
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-emerald-400" />
              {companion.location}
              {companion.distanceKm !== null ? ` · ~${companion.distanceKm} km` : ''}
            </p>
          </div>
        </div>

        <span
          className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
            isFree
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
          }`}
        >
          {isFree ? 'Free Social' : `Optional $${cp.hourlyRate}/hr`}
        </span>
      </div>

      <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-violet-300 bg-violet-500/10 px-2.5 py-1 rounded-lg border border-violet-500/20">
        <Sparkles className="w-3.5 h-3.5" />
        {companion.humorCompatibility}% Humor Match · {companion.humorArchetype}
      </div>

      <p className="text-xs text-slate-300 leading-relaxed">{cp.bio}</p>

      <div className="flex flex-wrap gap-1.5">
        {cp.skills?.map((s) => (
          <span
            key={s}
            className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 border border-slate-700"
          >
            {s}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 pt-1">
        <span className="flex items-center gap-1">
          <Clock className="w-3.5 h-3.5 text-amber-400" /> {cp.availability}
        </span>
        <span className="flex items-center gap-1">
          <Globe className="w-3.5 h-3.5 text-sky-400" /> {cp.languages?.join(', ')}
        </span>
      </div>

      <button
        onClick={() => onConnect(companion)}
        className="w-full py-2 rounded-xl bg-slate-800 hover:bg-violet-600 text-slate-100 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-slate-700 hover:border-violet-500"
      >
        <MessageCircle className="w-3.5 h-3.5" /> Connect as Friend / Activity Partner
      </button>
    </div>
  );
}
