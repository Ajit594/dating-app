import React, { useEffect, useState } from 'react';
import { X, Send, Sparkles } from 'lucide-react';
import { apiRequest } from '../api';

export default function InviteFriendsModal({ activity, onClose, showToast }) {
  const [users, setUsers] = useState([]);
  const [message, setMessage] = useState(`Hey! Want to join "${activity.title}"?`);
  const [sendingTo, setSendingTo] = useState(null);

  useEffect(() => {
    apiRequest('/profiles/discover')
      .then((res) => setUsers(res.profiles || []))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const handleInvite = async (receiverId, name) => {
    setSendingTo(receiverId);
    try {
      await apiRequest(`/hangouts/${activity.id}/invite`, {
        method: 'POST',
        body: JSON.stringify({ receiverId, message })
      });
      showToast(`Invitation sent to ${name}!`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSendingTo(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="bg-slate-950 border border-slate-800 w-full max-w-md rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Invite to Hangout</h3>
            <p className="text-[11px] text-slate-400 truncate max-w-[260px]">{activity.title}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full bg-slate-900 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto">
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Invite Note
            </label>
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="space-y-2">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-xl p-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <img src={u.avatar} alt={u.name} className="w-9 h-9 rounded-full object-cover" />
                  <div>
                    <p className="text-xs font-bold text-white">{u.name}, {u.age}</p>
                    <p className="text-[10px] text-violet-300 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> {u.humorCompatibility}% Humor Match
                    </p>
                  </div>
                </div>
                <button
                  disabled={sendingTo === u.id}
                  onClick={() => handleInvite(u.id, u.name)}
                  className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
                >
                  <Send className="w-3 h-3" /> Invite
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
