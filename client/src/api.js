let currentUserId = localStorage.getItem('schmooze_user_id') || 'u1';

export function getActiveUserId() {
  return currentUserId;
}

export function setActiveUserId(id) {
  currentUserId = id;
  localStorage.setItem('schmooze_user_id', id);
}

export async function apiRequest(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'x-user-id': currentUserId,
    ...(options.headers || {})
  };

  const res = await fetch(`/api${path}`, {
    ...options,
    headers
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
