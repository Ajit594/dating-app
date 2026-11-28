import React from 'react';
import { Sparkles, ShieldCheck } from 'lucide-react';

export default function Header({ currentUser, users, onSwitchUser }) {
  return (
    <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80 px-4 py-3 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-pink-500 flex items-center justify-center shadow-lg shadow-violet-500/20">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <div>
          <h1 className="text-base font-extrabold tracking-tight text-white leading-none">
            schmooze
          </h1>
          <p className="text-[10px] font-medium text-slate-400 tracking-wide">
            DATING · MEMES · HANGOUTS
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {currentUser?.verified && (
          <span title="Verified Profile" className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded-full border border-sky-500/20">
            <ShieldCheck className="w-3 h-3" /> Verified
          </span>
        )}
        <select
          aria-label="Switch active demo user"
          value={currentUser?.id || 'u1'}
          onChange={(e) => onSwitchUser(e.target.value)}
          className="bg-slate-900 border border-slate-700/80 text-slate-200 text-xs rounded-full px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-violet-500"
        >
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      </div>
    </header>
  );
}
