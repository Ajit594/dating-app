/**
 * Transparent, explainable recommendation & humor compatibility engine.
 * Separates hard filters (blocks, status, intent, capacity) from soft ranking signals.
 */

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Haversine approximate distance in kilometers.
 */
function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Computes cosine similarity between two user memeDNA genre maps
 * plus bonus for shared liked/super_schmoozed memes.
 * Returns { score: 0-100, explanation: string }.
 */
function computeMemeCompatibility(userA, userB, userMemes = []) {
  if (!userA || !userB) return { score: 50, explanation: 'Baseline compatibility' };

  const dnaA = userA.memeDna || {};
  const dnaB = userB.memeDna || {};
  const genres = Array.from(new Set([...Object.keys(dnaA), ...Object.keys(dnaB)]));

  let dot = 0;
  let magA = 0;
  let magB = 0;
  let topSharedGenre = null;
  let topSharedScore = -1;

  for (const g of genres) {
    const a = dnaA[g] || 0;
    const b = dnaB[g] || 0;
    dot += a * b;
    magA += a * a;
    magB += b * b;
    const minVal = Math.min(a, b);
    if (minVal > topSharedScore) {
      topSharedScore = minVal;
      topSharedGenre = g;
    }
  }

  let cosine = 0.5;
  if (magA > 0 && magB > 0) {
    cosine = dot / (Math.sqrt(magA) * Math.sqrt(magB));
  }

  // Shared meme reaction bonus
  const likedA = new Set(
    userMemes
      .filter((um) => um.userId === userA.id && (um.reaction === 'like' || um.reaction === 'super_schmooze'))
      .map((um) => um.memeId)
  );
  const sharedCount = userMemes.filter(
    (um) => um.userId === userB.id && (um.reaction === 'like' || um.reaction === 'super_schmooze') && likedA.has(um.memeId)
  ).length;

  const rawScore = Math.min(99, Math.round(cosine * 88 + Math.min(11, sharedCount * 4)));
  const finalScore = Math.max(35, rawScore);

  const genreLabel = topSharedGenre ? topSharedGenre.replace('_', ' ') : 'humor';
  const explanation =
    sharedCount > 0
      ? `${finalScore}% humor overlap — you both vibe with ${genreLabel} memes (${sharedCount} shared meme${sharedCount > 1 ? 's' : ''})`
      : `${finalScore}% humor overlap — strong shared affinity for ${genreLabel} comedy`;

  return { score: finalScore, explanation };
}

/**
 * Ranks hangout activities for a viewer using transparent weighted signals:
 * - Meme/Humor compatibility with host (35%)
 * - Shared interest overlap (25%)
 * - Proximity / Distance (20%)
 * - Availability / Soonness (10%)
 * - Host verification & profile completeness (10%)
 */
function rankHangouts(activities, viewer, dbData, filters = {}) {
  const { users, user_memes, hangout_participants, blocked_users, saved_hangouts } = dbData;
  const userMap = new Map(users.map((u) => [u.id, u]));

  const blockedIds = new Set(
    blocked_users
      .filter((b) => b.userId === viewer.id || b.blockedUserId === viewer.id)
      .map((b) => (b.userId === viewer.id ? b.blockedUserId : b.userId))
  );

  const savedSet = new Set(
    saved_hangouts.filter((s) => s.userId === viewer.id).map((s) => s.activityId)
  );

  const todayStr = new Date().toISOString().split('T')[0];

  const enriched = activities
    .filter((act) => {
      // Hard filters
      if (blockedIds.has(act.hostId)) return false;
      if (filters.status) {
        if (act.status !== filters.status) return false;
      } else {
        if (act.status !== 'active') return false;
      }
      if (!filters.includePast && act.date < todayStr && act.status === 'active') return false;
      if (filters.category && filters.category !== 'All' && act.category.toLowerCase() !== filters.category.toLowerCase()) {
        return false;
      }
      if (filters.intent && filters.intent !== 'all' && act.intent !== filters.intent) {
        return false;
      }
      if (filters.date && act.date !== filters.date) {
        return false;
      }
      if (filters.search) {
        const q = filters.search.toLowerCase();
        const host = userMap.get(act.hostId);
        const matchesText =
          act.title.toLowerCase().includes(q) ||
          act.description.toLowerCase().includes(q) ||
          act.location.toLowerCase().includes(q) ||
          act.category.toLowerCase().includes(q) ||
          (host && host.name.toLowerCase().includes(q));
        if (!matchesText) return false;
      }
      return true;
    })
    .map((act) => {
      const host = userMap.get(act.hostId);
      const participants = hangout_participants.filter(
        (p) => p.activityId === act.id && p.status === 'accepted'
      );
      const pendingRequests = hangout_participants.filter(
        (p) => p.activityId === act.id && p.status === 'pending_approval'
      );
      const viewerParticipation = hangout_participants.find(
        (p) => p.activityId === act.id && p.userId === viewer.id && p.status !== 'cancelled' && p.status !== 'declined'
      );

      const distanceKm = calculateDistanceKm(viewer.lat, viewer.lng, act.lat, act.lng);
      if (filters.maxDistanceKm && distanceKm !== null && distanceKm > Number(filters.maxDistanceKm)) {
        return null;
      }

      const memeCompat = computeMemeCompatibility(viewer, host, user_memes);

      // Shared interests overlap
      const viewerInterests = new Set((viewer.interests || []).map((i) => i.toLowerCase()));
      const hostInterests = host?.interests || [];
      const sharedInterests = hostInterests.filter(
        (i) => viewerInterests.has(i.toLowerCase()) || i.toLowerCase() === act.category.toLowerCase()
      );
      const interestScore = Math.min(100, sharedInterests.length * 30 + (viewerInterests.has(act.category.toLowerCase()) ? 40 : 15));

      // Proximity score
      const proxScore = distanceKm === null ? 60 : Math.max(10, 100 - distanceKm * 4);

      // Profile completeness & verification
      const trustScore = host?.verified ? 100 : 60;

      // Total weighted score
      const rankScore = Math.round(
        memeCompat.score * 0.35 +
        interestScore * 0.25 +
        proxScore * 0.20 +
        trustScore * 0.10 +
        (participants.length < act.groupSize ? 10 : 0)
      );

      return {
        ...act,
        host: host
          ? {
              id: host.id,
              name: host.name,
              age: host.age,
              avatar: host.avatar,
              verified: host.verified,
              humorArchetype: host.humorArchetype,
              interests: host.interests
            }
          : null,
        participantCount: participants.length,
        pendingCount: pendingRequests.length,
        spotsLeft: Math.max(0, act.groupSize - participants.length),
        participants: participants.map((p) => {
          const u = userMap.get(p.userId);
          return {
            userId: p.userId,
            role: p.role,
            status: p.status,
            name: u?.name,
            avatar: u?.avatar,
            verified: u?.verified
          };
        }),
        viewerStatus: viewerParticipation ? viewerParticipation.status : null,
        isHost: act.hostId === viewer.id,
        isSaved: savedSet.has(act.id),
        distanceKm,
        memeCompatibility: memeCompat.score,
        compatibilityReason: memeCompat.explanation,
        sharedInterests,
        rankScore
      };
    })
    .filter(Boolean);

  enriched.sort((a, b) => b.rankScore - a.rankScore);
  return enriched;
}

module.exports = {
  calculateDistanceKm,
  computeMemeCompatibility,
  rankHangouts,
  rankHangoutsSQL: rankHangouts, // alias for SQLite routes
};
