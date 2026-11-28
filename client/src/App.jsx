import React, { useEffect, useState } from 'react';
import { apiRequest, setActiveUserId } from './api';
import Header from './components/Header';
import BottomNav from './components/BottomNav';
import HangoutsView from './views/HangoutsView';
import MemeFeedView from './views/MemeFeedView';
import MatchDiscoveryView from './views/MatchDiscoveryView';
import ChatView from './views/ChatView';
import ProfileView from './views/ProfileView';

export default function App() {
  const [activeTab, setActiveTab] = useState('hangouts');
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [toast, setToast] = useState(null);
  const [inviteBadge, setInviteBadge] = useState(0);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  };

  const loadAuth = async () => {
    try {
      const [meRes, usersRes] = await Promise.all([
        apiRequest('/auth/me'),
        apiRequest('/auth/users')
      ]);
      setCurrentUser(meRes.user);
      setUsers(usersRes.users || []);
    } catch (err) {
      showToast('Failed to connect to Schmooze API. Make sure server is running.', 'error');
    }
  };

  useEffect(() => {
    loadAuth();
  }, []);

  const handleSwitchUser = async (userId) => {
    setActiveUserId(userId);
    await loadAuth();
    showToast('Switched active demo persona');
  };

  return (
    <div className="min-h-screen bg-slate-950 flex justify-center">
      {/* Mobile-first App Shell */}
      <div className="w-full max-w-md min-h-screen bg-slate-950 border-x border-slate-900 flex flex-col relative shadow-2xl">
        <Header
          currentUser={currentUser}
          users={users}
          onSwitchUser={handleSwitchUser}
        />

        {/* Toast Notification */}
        {toast && (
          <div
            className={`fixed top-16 left-1/2 -translate-x-1/2 z-[60] max-w-[90%] px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-xl border backdrop-blur-md ${
              toast.type === 'error'
                ? 'bg-rose-950/95 border-rose-500/40 text-rose-200'
                : 'bg-slate-900/95 border-violet-500/40 text-white'
            }`}
          >
            {toast.message}
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1">
          {activeTab === 'hangouts' && (
            <HangoutsView
              currentUser={currentUser}
              showToast={showToast}
              onOpenChat={() => setActiveTab('chat')}
              onBadgeUpdate={setInviteBadge}
            />
          )}
          {activeTab === 'memes' && (
            <MemeFeedView
              currentUser={currentUser}
              onUserUpdated={setCurrentUser}
              showToast={showToast}
            />
          )}
          {activeTab === 'match' && (
            <MatchDiscoveryView
              currentUser={currentUser}
              showToast={showToast}
              onOpenChat={() => setActiveTab('chat')}
            />
          )}
          {activeTab === 'chat' && (
            <ChatView
              currentUser={currentUser}
              showToast={showToast}
            />
          )}
          {activeTab === 'profile' && (
            <ProfileView
              currentUser={currentUser}
              onUserUpdated={setCurrentUser}
              showToast={showToast}
            />
          )}
        </main>

        <BottomNav
          activeTab={activeTab}
          onChange={setActiveTab}
          badges={{ hangouts: inviteBadge }}
        />
      </div>
    </div>
  );
}
