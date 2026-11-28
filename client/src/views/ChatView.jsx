import React, { useEffect, useState } from 'react';
import { ArrowLeft, Send, Users, Sparkles, Calendar } from 'lucide-react';
import { apiRequest } from '../api';

export default function ChatView({ currentUser, showToast }) {
  const [directChats, setDirectChats] = useState([]);
  const [hangoutChats, setHangoutChats] = useState([]);
  const [filter, setFilter] = useState('all'); // all | hangout | direct
  const [activeThread, setActiveThread] = useState(null);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);

  const loadChats = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/chats');
      setDirectChats(res.directChats || []);
      setHangoutChats(res.hangoutChats || []);

      if (activeThread) {
        const list = activeThread.type === 'hangout' ? res.hangoutChats : res.directChats;
        const refreshed = list.find((c) => c.id === activeThread.id);
        if (refreshed) setActiveThread(refreshed);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadChats();
  }, [currentUser?.id]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() || !activeThread) return;

    try {
      if (activeThread.type === 'hangout') {
        await apiRequest(`/hangouts/${activeThread.id}/chat`, {
          method: 'POST',
          body: JSON.stringify({ text })
        });
      } else {
        await apiRequest(`/chats/direct/${activeThread.id}`, {
          method: 'POST',
          body: JSON.stringify({ text })
        });
      }
      setText('');
      await loadChats();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (activeThread) {
    const isHangout = activeThread.type === 'hangout';
    const isLocked = isHangout && activeThread.status === 'cancelled';

    return (
      <div className="flex flex-col h-[calc(100vh-118px)]">
        {/* Thread Header */}
        <div className="px-4 py-3 border-b border-slate-800 bg-slate-900/70 flex items-center gap-3">
          <button
            onClick={() => setActiveThread(null)}
            className="p-1.5 rounded-full bg-slate-800 text-slate-300 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <img
            src={isHangout ? activeThread.coverImage : activeThread.partner?.avatar}
            alt="Chat avatar"
            className="w-9 h-9 rounded-full object-cover border border-slate-700"
          />
          <div className="flex-1 min-w-0">
            <h3 className="text-xs font-bold text-white truncate">
              {isHangout ? activeThread.title : activeThread.partner?.name}
            </h3>
            <p className="text-[10px] text-slate-400">
              {isHangout
                ? `${activeThread.participantCount} participants · ${activeThread.date} ${activeThread.time}`
                : `${activeThread.humorCompatibility}% Humor Match · ${activeThread.matchType}`}
            </p>
          </div>
        </div>

        {/* Pinned Meme Icebreaker for Direct Chats */}
        {!isHangout && activeThread.sharedMeme && (
          <div className="mx-4 mt-3 p-2.5 rounded-xl bg-violet-500/10 border border-violet-500/25 flex items-center gap-2.5">
            <img
              src={activeThread.sharedMeme.imageUrl}
              alt={activeThread.sharedMeme.title}
              className="w-10 h-10 rounded-lg object-cover"
            />
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-violet-300 flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Shared Meme Icebreaker
              </p>
              <p className="text-[11px] text-slate-200 truncate">{activeThread.sharedMeme.caption}</p>
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 no-scrollbar">
          {activeThread.messages?.length === 0 ? (
            <p className="text-center text-xs text-slate-500 py-8">No messages yet. Break the ice!</p>
          ) : (
            activeThread.messages.map((m) => {
              const isMine = m.senderId === currentUser?.id;
              if (m.isSystem) {
                return (
                  <div key={m.id} className="text-center py-1">
                    <span className="text-[10px] text-slate-400 bg-slate-900 px-2.5 py-1 rounded-full border border-slate-800">
                      {m.text}
                    </span>
                  </div>
                );
              }
              return (
                <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs ${
                      isMine
                        ? 'bg-gradient-to-r from-violet-600 to-pink-600 text-white'
                        : 'bg-slate-800 text-slate-100'
                    }`}
                  >
                    {isHangout && !isMine && (
                      <p className="text-[10px] font-bold text-violet-300 mb-0.5">{m.senderName}</p>
                    )}
                    <p className="leading-relaxed">{m.text}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Input */}
        {isLocked ? (
          <div className="p-3 text-center text-xs text-slate-400 bg-slate-900 border-t border-slate-800">
            This hangout was cancelled; chat is archived.
          </div>
        ) : (
          <form onSubmit={handleSend} className="p-3 border-t border-slate-800 bg-slate-950 flex gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Send a message..."
              className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    );
  }

  const showHangouts = filter === 'all' || filter === 'hangout';
  const showDirect = filter === 'all' || filter === 'direct';

  return (
    <div className="p-4 space-y-4 pb-20">
      <div>
        <h2 className="text-lg font-extrabold text-white">Messages</h2>
        <p className="text-[11px] text-slate-400">Hangout group chats &amp; 1:1 meme matches</p>
      </div>

      <div className="flex gap-1.5">
        {[
          { id: 'all', label: 'All Chats' },
          { id: 'hangout', label: `Hangout Groups (${hangoutChats.length})` },
          { id: 'direct', label: `1:1 Matches (${directChats.length})` }
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`text-[11px] font-semibold px-3 py-1.5 rounded-full border ${
              filter === f.id
                ? 'bg-violet-600 text-white border-violet-500'
                : 'bg-slate-900 text-slate-300 border-slate-800'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading conversations...</div>
      ) : (
        <div className="space-y-2.5">
          {showHangouts &&
            hangoutChats.map((c) => (
              <div
                key={`h-${c.id}`}
                onClick={() => setActiveThread(c)}
                className="bg-slate-900 border border-slate-800 hover:border-violet-500/40 rounded-2xl p-3 flex items-center gap-3 cursor-pointer transition-colors"
              >
                <div className="relative">
                  <img
                    src={c.coverImage}
                    alt={c.title}
                    className="w-12 h-12 rounded-2xl object-cover"
                  />
                  <span className="absolute -bottom-1 -right-1 p-1 rounded-full bg-violet-600 text-white border-2 border-slate-900">
                    <Users className="w-2.5 h-2.5" />
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-white truncate">{c.title}</h4>
                    <span className="text-[10px] text-violet-300 shrink-0 flex items-center gap-0.5">
                      <Calendar className="w-3 h-3" /> {c.date}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">
                    {c.lastMessage ? c.lastMessage.text : 'No messages yet'}
                  </p>
                </div>
              </div>
            ))}

          {showDirect &&
            directChats.map((c) => (
              <div
                key={`d-${c.id}`}
                onClick={() => setActiveThread(c)}
                className="bg-slate-900 border border-slate-800 hover:border-pink-500/40 rounded-2xl p-3 flex items-center gap-3 cursor-pointer transition-colors"
              >
                <img
                  src={c.partner?.avatar}
                  alt={c.partner?.name}
                  className="w-12 h-12 rounded-full object-cover border border-slate-700"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-white truncate">{c.partner?.name}</h4>
                    <span className="text-[10px] font-semibold text-pink-300 shrink-0">
                      {c.humorCompatibility}% Match
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">
                    {c.lastMessage ? c.lastMessage.text : 'Say hello!'}
                  </p>
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
