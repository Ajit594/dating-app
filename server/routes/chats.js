/**
 * routes/chats.js — SQLite v2
 * GET  /api/chats               — list all 1:1 + hangout group chats
 * POST /api/chats/direct/:matchId — send 1:1 message
 */
const express = require('express');

module.exports = function createChatsRouter(db) {
  const router = express.Router();

  // GET /api/chats
  router.get('/', (req, res) => {
    const blockedRows = db.all(
      'SELECT blockerId, blockedId FROM blocked_users WHERE blockerId = ? OR blockedId = ?',
      [req.userId, req.userId]
    );
    const blockedIds = new Set(blockedRows.map(b => b.blockerId === req.userId ? b.blockedId : b.blockerId));

    // 1:1 match chats
    const matches = db.all(
      'SELECT * FROM matches WHERE userA = ? OR userB = ?',
      [req.userId, req.userId]
    );

    const directChats = matches.map(m => {
      const partnerId = m.userA === req.userId ? m.userB : m.userA;
      if (blockedIds.has(partnerId)) return null;
      const partner = db.get('SELECT id, name, avatarUrl, isVerified FROM users WHERE id = ?', [partnerId]);
      const msgs = db.all(
        'SELECT * FROM messages WHERE matchId = ? ORDER BY sentAt ASC LIMIT 50',
        [m.id]
      );
      return {
        id: m.id,
        type: 'direct',
        partner,
        lastMessage: msgs[msgs.length - 1] || null,
        messages: msgs,
        createdAt: m.createdAt,
      };
    }).filter(Boolean);

    // Hangout group chats (accepted participants only)
    const myHangoutIds = db.all(
      "SELECT hangoutId FROM hangout_participants WHERE userId = ? AND status = 'joined'",
      [req.userId]
    ).map(r => r.hangoutId);

    const hangoutChats = myHangoutIds.length > 0
      ? db.all(
          `SELECT * FROM hangout_activities WHERE id IN (${myHangoutIds.map(() => '?').join(',')})`,
          myHangoutIds
        ).map(h => {
          const msgs = db.all(
            `SELECT m.*, u.name as senderName, u.avatarUrl as senderAvatar
             FROM messages m JOIN users u ON u.id = m.senderId
             WHERE m.hangoutId = ? ORDER BY m.sentAt ASC LIMIT 50`,
            [h.id]
          );
          return {
            id: h.id,
            type: 'hangout',
            title: h.title,
            category: h.category,
            date: h.date,
            time: h.time,
            status: h.status,
            lastMessage: msgs[msgs.length - 1] || null,
            messages: msgs,
          };
        })
      : [];

    res.json({ directChats, hangoutChats });
  });

  // POST /api/chats/direct/:matchId  { content }
  router.post('/direct/:matchId', (req, res) => {
    const { content } = req.body;
    if (!content || !content.trim()) return res.status(400).json({ error: 'content required' });

    const match = db.get(
      'SELECT * FROM matches WHERE id = ? AND (userA = ? OR userB = ?)',
      [req.params.matchId, req.userId, req.userId]
    );
    if (!match) return res.status(404).json({ error: 'Match not found' });

    const partnerId = match.userA === req.userId ? match.userB : match.userA;
    const blocked = db.get(
      'SELECT 1 FROM blocked_users WHERE (blockerId = ? AND blockedId = ?) OR (blockerId = ? AND blockedId = ?)',
      [req.userId, partnerId, partnerId, req.userId]
    );
    if (blocked) return res.status(403).json({ error: 'Cannot message blocked user' });

    const id = db.genId();
    db.run(
      'INSERT INTO messages (id, matchId, senderId, content) VALUES (?, ?, ?, ?)',
      [id, match.id, req.userId, content.trim().slice(0, 1000)]
    );

    const msg = db.get('SELECT * FROM messages WHERE id = ?', [id]);
    res.status(201).json({ message: msg });
  });

  return router;
};
