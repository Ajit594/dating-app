import React from 'react';
import { Laugh, CalendarHeart, Flame, MessageCircle, User } from 'lucide-react';

const TABS = [
  { id: 'hangouts', label: 'Hangouts', icon: CalendarHeart },
  { id: 'memes', label: 'Memes', icon: Laugh },
  { id: 'match', label: 'Matches', icon: Flame },
  { id: 'chat', label: 'Chat', icon: MessageCircle },
  { id: 'profile', label: 'Profile', icon: User }
];

export default function BottomNav({ activeTab, onChange, badges = {} }) {
  return (
    <nav className="sticky bottom-0 z-30 bg-slate-950/95 backdrop-blur-md border-t border-slate-800/80 px-2 py-1.5 flex items-center justify-around">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;
        const badge = badges[tab.id];
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`relative flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-colors ${
              active
                ? 'text-violet-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className="relative">
              <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : 'stroke-[1.75]'}`} />
              {badge > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-pink-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {badge}
                </span>
              )}
            </div>
            <span className={`text-[10px] mt-0.5 font-medium ${active ? 'text-violet-300 font-semibold' : ''}`}>
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
