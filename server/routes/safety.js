/**
 * routes/safety.js — SQLite v2
 */
const express = require('express');

module.exports = function createSafetyRouter(db) {
  const router = express.Router();

  // GET /api/safety/blocked
  router.get('/blocked', (req, res) => {
    const rows = db.all(
      `SELECT bu.blockedId, u.name, u.avatarUrl, bu.blockedAt
       FROM blocked_users bu JOIN users u ON u.id = bu.blockedId
       WHERE bu.blockerId = ?`,
      [req.userId]
    );
    res.json({ blocked: rows });
  });

  // POST /api/safety/block  { targetUserId }
  router.post('/block', (req, res) => {
    const { targetUserId } = req.body;
    if (!targetUserId) return res.status(400).json({ error: 'targetUserId required' });
    if (targetUserId === req.userId) return res.status(400).json({ error: 'Cannot block yourself' });

    const target = db.get('SELECT id FROM users WHERE id = ?', [targetUserId]);
    if (!target) return res.status(404).json({ error: 'User not found' });

    const existing = db.get(
      'SELECT 1 FROM blocked_users WHERE blockerId = ? AND blockedId = ?',
      [req.userId, targetUserId]
    );
    if (existing) return res.json({ alreadyBlocked: true });

    db.run(
      'INSERT INTO blocked_users (blockerId, blockedId) VALUES (?, ?)',
      [req.userId, targetUserId]
    );

    // Decline pending hangout invitations between them
    db.run(
      `UPDATE hangout_invitations SET status = 'declined'
       WHERE status = 'pending' AND (
         (fromUser = ? AND toUser = ?) OR (fromUser = ? AND toUser = ?)
       )`,
      [req.userId, targetUserId, targetUserId, req.userId]
    );

    res.status(201).json({ blocked: true });
  });

  // DELETE /api/safety/block/:targetUserId
  router.delete('/block/:targetUserId', (req, res) => {
    db.run(
      'DELETE FROM blocked_users WHERE blockerId = ? AND blockedId = ?',
      [req.userId, req.params.targetUserId]
    );
    res.json({ unblocked: true });
  });

  // POST /api/safety/report  { targetType, targetId, reason, details }
  router.post('/report', (req, res) => {
    const { targetType, targetId, reason, details } = req.body;
    if (!['user', 'meme', 'hangout'].includes(targetType) || !targetId || !reason) {
      return res.status(400).json({ error: 'targetType (user|meme|hangout), targetId, and reason required' });
    }

    const id = db.genId();
    db.run(
      `INSERT INTO safety_reports (id, reporterId, targetId, targetType, reason, details)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, req.userId, targetId, targetType, String(reason).slice(0, 100), (details || '').slice(0, 500)]
    );

    res.status(201).json({ reportId: id, message: 'Report submitted. We review all reports within 24 hours.' });
  });

  return router;
};
