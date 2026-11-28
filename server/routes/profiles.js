/**
 * routes/profiles.js — SQLite v2
 * GET  /api/profiles/discover   — discovery cards with meme compatibility
 * GET  /api/profiles/companions — companion directory
 * POST /api/profiles/:id/like   — like a profile → potential match
 */
const express = require('express');
const { computeMemeCompatibility, calculateDistanceKm } = require('../services/recommendation');

module.exports = function createProfilesRouter(db) {
  const router = express.Router();

  // GET /api/profiles/discover
  router.get('/discover', (req, res) => {
    const viewer = db.get('SELECT * FROM users WHERE id = ?', [req.userId]);
    if (!viewer) return res.status(404).json({ error: 'User not found' });

    const viewerParsed = db.parseUser(viewer);

    const blockedRows = db.all(
      'SELECT blockerId, blockedId FROM blocked_users WHERE blockerId = ? OR blockedId = ?',
      [req.userId, req.userId]
    );
    const blockedIds = new Set(blockedRows.map(b => b.blockerId === req.userId ? b.blockedId : b.blockerId));

    const matchedIds = new Set(db.all(
      'SELECT userA, userB FROM matches WHERE userA = ? OR userB = ?',
      [req.userId, req.userId]
    ).map(m => m.userA === req.userId ? m.userB : m.userA));

    const allUsers = db.all(
      'SELECT * FROM users WHERE id != ? AND isSuspended = 0',
      [req.userId]
    ).map(u => db.parseUser(u)).filter(u => !blockedIds.has(u.id));

    const userSwipes = db.all('SELECT memeId, direction FROM user_meme_swipes WHERE userId = ?', [req.userId]);

    const cards = allUsers.map(u => {
      const theirSwipes = db.all('SELECT memeId, direction FROM user_meme_swipes WHERE userId = ?', [u.id]);
      const compat = computeMemeCompatibility(
        { ...viewerParsed, user_memes: userSwipes },
        { ...u, user_memes: theirSwipes }
      );
      const distanceKm = calculateDistanceKm(viewerParsed.lat, viewerParsed.lng, u.lat, u.lng);
      return {
        ...u,
        humorCompatibility: compat.score,
        compatibilityReason: compat.explanation,
        distanceKm,
        alreadyMatched: matchedIds.has(u.id),
        isPremium: db.isPremium(u.id),
      };
    }).sort((a, b) => b.humorCompatibility - a.humorCompatibility);

    res.json({ profiles: cards });
  });

  // GET /api/profiles/companions
  router.get('/companions', (req, res) => {
    const { rateFilter, skillFilter } = req.query;
    const viewer = db.get('SELECT * FROM users WHERE id = ?', [req.userId]);
    if (!viewer) return res.status(404).json({ error: 'User not found' });

    const blockedRows = db.all(
      'SELECT blockerId, blockedId FROM blocked_users WHERE blockerId = ? OR blockedId = ?',
      [req.userId, req.userId]
    );
    const blockedIds = new Set(blockedRows.map(b => b.blockerId === req.userId ? b.blockedId : b.blockerId));

    const companions = db.all(
      'SELECT * FROM users WHERE id != ? AND isCompanion = 1 AND isSuspended = 0',
      [req.userId]
    ).map(u => db.parseUser(u)).filter(u => {
      if (blockedIds.has(u.id)) return false;
      if (rateFilter === 'free' && u.companionRate > 0) return false;
      return true;
    }).map(u => {
      const distanceKm = calculateDistanceKm(
        Number(viewer.lat), Number(viewer.lng), u.lat, u.lng
      );
      return { ...u, distanceKm };
    }).sort((a, b) => a.distanceKm - b.distanceKm);

    res.json({ companions });
  });

  // POST /api/profiles/:id/like  { matchType: 'dating' | 'social' }
  router.post('/:id/like', (req, res) => {
    const targetId = req.params.id;
    const matchType = req.body.matchType === 'social' ? 'social' : 'dating';

    if (targetId === req.userId) return res.status(400).json({ error: 'Cannot like yourself' });

    const target = db.get('SELECT id FROM users WHERE id = ?', [targetId]);
    if (!target) return res.status(404).json({ error: 'User not found' });

    const blocked = db.get(
      'SELECT 1 FROM blocked_users WHERE (blockerId = ? AND blockedId = ?) OR (blockerId = ? AND blockedId = ?)',
      [req.userId, targetId, targetId, req.userId]
    );
    if (blocked) return res.status(403).json({ error: 'Action unavailable' });

    // Record the like
    db.run(
      'INSERT OR IGNORE INTO profile_likes (fromUser, toUser) VALUES (?, ?)',
      [req.userId, targetId]
    );

    // Check if mutual (target also liked viewer)
    const mutual = db.get(
      'SELECT 1 FROM profile_likes WHERE fromUser = ? AND toUser = ?',
      [targetId, req.userId]
    );

    if (!mutual) {
      return res.json({ liked: true, matched: false });
    }

    // Mutual — create match
    const existing = db.get(
      'SELECT * FROM matches WHERE (userA = ? AND userB = ?) OR (userA = ? AND userB = ?)',
      [req.userId, targetId, targetId, req.userId]
    );
    if (existing) return res.json({ liked: true, matched: true, match: existing, isNew: false });

    const matchId = db.genId();
    db.run(
      'INSERT INTO matches (id, userA, userB) VALUES (?, ?, ?)',
      [matchId, req.userId, targetId]
    );

    // Icebreaker message
    db.run(
      'INSERT INTO messages (id, matchId, senderId, content) VALUES (?, ?, ?, ?)',
      [db.genId(), matchId, req.userId, `It's a match! 🎉 Ready to swap memes or hang out?`]
    );

    const match = db.get('SELECT * FROM matches WHERE id = ?', [matchId]);
    res.json({ liked: true, matched: true, match, isNew: true });
  });

  return router;
};
