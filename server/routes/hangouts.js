/**
 * routes/hangouts.js — SQLite v2 (simplified, all core features retained)
 * Full CRUD: discover, detail, create, join, leave, invite, respond, save, cancel, chat
 * + Tonight filter + Bring a +1 mode + Featured flag
 */
const express = require('express');
const { calculateDistanceKm } = require('../services/recommendation');

module.exports = function createHangoutsRouter(db) {
  const router = express.Router();

  function enrichHangout(h, userId) {
    const participants = db.all(
      'SELECT hp.userId, hp.status, u.name, u.avatarUrl FROM hangout_participants hp JOIN users u ON u.id = hp.userId WHERE hp.hangoutId = ?',
      [h.id]
    );
    const isSaved = !!db.get('SELECT 1 FROM saved_hangouts WHERE userId = ? AND hangoutId = ?', [userId, h.id]);
    const myParticipant = participants.find(p => p.userId === userId);
    const host = db.get('SELECT id, name, avatarUrl, isVerified, reliabilityScore FROM users WHERE id = ?', [h.hostId]);
    return {
      ...db.parseHangout(h),
      participants,
      isSaved,
      myStatus: myParticipant?.status || null,
      isHost: h.hostId === userId,
      host,
    };
  }

  // GET /api/hangouts  — Discovery feed
  router.get('/', (req, res) => {
    const { category, intent, date, search, tonight, featured, limit = 50, offset = 0 } = req.query;
    let sql = `SELECT * FROM hangout_activities WHERE status = 'open'`;
    const params = [];

    if (category) { sql += ' AND category = ?'; params.push(category); }
    if (intent) { sql += ' AND intent = ?'; params.push(intent); }
    if (date) { sql += ' AND date = ?'; params.push(date); }
    if (search) { sql += ' AND (title LIKE ? OR description LIKE ? OR locationLabel LIKE ?)'; params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
    if (tonight === '1') {
      const todayStr = new Date().toISOString().split('T')[0];
      sql += ' AND date = ? AND tonightOnly = 1';
      params.push(todayStr);
    }
    if (featured === '1') { sql += ' AND isFeatured = 1'; }
    sql += ' ORDER BY isFeatured DESC, createdAt DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), Number(offset));

    const hangouts = db.all(sql, params).map(h => enrichHangout(h, req.userId));
    res.json({ activities: hangouts });
  });

  // GET /api/hangouts/my/all
  router.get('/my/all', (req, res) => {
    const created = db.all(
      'SELECT * FROM hangout_activities WHERE hostId = ? ORDER BY date DESC',
      [req.userId]
    ).map(h => enrichHangout(h, req.userId));

    const participatingIds = db.all(
      'SELECT hangoutId FROM hangout_participants WHERE userId = ? AND status = ?',
      [req.userId, 'joined']
    ).map(r => r.hangoutId);

    const joined = participatingIds.length > 0
      ? db.all(
          `SELECT * FROM hangout_activities WHERE id IN (${participatingIds.map(() => '?').join(',')}) AND hostId != ?`,
          [...participatingIds, req.userId]
        ).map(h => enrichHangout(h, req.userId))
      : [];

    const invitations = db.all(
      `SELECT hi.*, ha.title, ha.date, ha.time, ha.category, u.name as fromName
       FROM hangout_invitations hi
       JOIN hangout_activities ha ON ha.id = hi.hangoutId
       JOIN users u ON u.id = hi.fromUser
       WHERE hi.toUser = ? AND hi.status = 'pending'`,
      [req.userId]
    );

    const savedIds = db.all('SELECT hangoutId FROM saved_hangouts WHERE userId = ?', [req.userId]).map(r => r.hangoutId);
    const saved = savedIds.length > 0
      ? db.all(`SELECT * FROM hangout_activities WHERE id IN (${savedIds.map(() => '?').join(',')})`, savedIds)
          .map(h => enrichHangout(h, req.userId))
      : [];

    const today = new Date().toISOString().split('T')[0];
    const upcoming = [...created, ...joined].filter(h => h.date >= today && h.status === 'open');

    res.json({ created, joined, invitations, saved, upcoming });
  });

  // GET /api/hangouts/:id
  router.get('/:id', (req, res) => {
    const h = db.get('SELECT * FROM hangout_activities WHERE id = ?', [req.params.id]);
    if (!h) return res.status(404).json({ error: 'Hangout not found' });

    const chatMessages = db.all(
      `SELECT m.*, u.name as senderName, u.avatarUrl as senderAvatar
       FROM messages m JOIN users u ON u.id = m.senderId
       WHERE m.hangoutId = ? ORDER BY m.sentAt ASC LIMIT 100`,
      [req.params.id]
    );

    res.json({ activity: enrichHangout(h, req.userId), chatMessages });
  });

  // POST /api/hangouts  — Create
  router.post('/', (req, res) => {
    const {
      title, description, category, intent, lat, lng, locationLabel,
      date, time, capacity, tags, bringAPlusOne, tonightOnly, coverUrl,
    } = req.body;

    if (!title || !category || !date || !time) {
      return res.status(400).json({ error: 'title, category, date, and time are required' });
    }
    if (Number(capacity) > 50) return res.status(400).json({ error: 'Max capacity is 50' });

    const id = db.genId();
    const cap = Math.min(50, Math.max(2, Number(capacity) || 4));
    db.run(
      `INSERT INTO hangout_activities
         (id, hostId, title, description, category, intent, lat, lng, locationLabel,
          date, time, capacity, spotsLeft, tags, bringAPlusOne, tonightOnly, coverUrl)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, req.userId, title.slice(0, 100), (description || '').slice(0, 500),
        category, intent || 'social', Number(lat) || 0, Number(lng) || 0,
        (locationLabel || '').slice(0, 100), date, time, cap, cap,
        JSON.stringify(Array.isArray(tags) ? tags.slice(0, 8) : []),
        bringAPlusOne ? 1 : 0, tonightOnly ? 1 : 0, coverUrl || '',
      ]
    );

    // Auto-join host
    db.run(
      'INSERT INTO hangout_participants (hangoutId, userId, status) VALUES (?, ?, ?)',
      [id, req.userId, 'joined']
    );
    db.run('UPDATE hangout_activities SET spotsLeft = spotsLeft - 1 WHERE id = ?', [id]);

    const h = db.get('SELECT * FROM hangout_activities WHERE id = ?', [id]);
    res.status(201).json({ activity: enrichHangout(h, req.userId) });
  });

  // POST /api/hangouts/:id/join
  router.post('/:id/join', (req, res) => {
    const h = db.get('SELECT * FROM hangout_activities WHERE id = ?', [req.params.id]);
    if (!h) return res.status(404).json({ error: 'Hangout not found' });
    if (h.status !== 'open') return res.status(409).json({ error: 'Hangout is not open' });
    if (h.spotsLeft <= 0) return res.status(409).json({ error: 'Hangout is full' });
    if (h.hostId === req.userId) return res.status(400).json({ error: 'You are the host' });

    const existing = db.get(
      'SELECT status FROM hangout_participants WHERE hangoutId = ? AND userId = ?',
      [req.params.id, req.userId]
    );
    if (existing) return res.status(409).json({ error: 'Already joined or pending', currentStatus: existing.status });

    db.run(
      'INSERT INTO hangout_participants (hangoutId, userId, status) VALUES (?, ?, ?)',
      [req.params.id, req.userId, 'joined']
    );
    db.run(
      'UPDATE hangout_activities SET spotsLeft = MAX(0, spotsLeft - 1), status = CASE WHEN spotsLeft - 1 <= 0 THEN ? ELSE status END WHERE id = ?',
      ['full', req.params.id]
    );

    res.json({ joined: true });
  });

  // DELETE /api/hangouts/:id/leave
  router.delete('/:id/leave', (req, res) => {
    const participant = db.get(
      'SELECT status FROM hangout_participants WHERE hangoutId = ? AND userId = ?',
      [req.params.id, req.userId]
    );
    if (!participant) return res.status(404).json({ error: 'Not a participant' });

    db.run(
      'DELETE FROM hangout_participants WHERE hangoutId = ? AND userId = ?',
      [req.params.id, req.userId]
    );
    db.run(
      "UPDATE hangout_activities SET spotsLeft = spotsLeft + 1, status = CASE WHEN status = 'full' THEN 'open' ELSE status END WHERE id = ?",
      [req.params.id]
    );

    res.json({ left: true });
  });

  // POST /api/hangouts/:id/save  / DELETE to unsave
  router.post('/:id/save', (req, res) => {
    db.run('INSERT OR IGNORE INTO saved_hangouts (userId, hangoutId) VALUES (?, ?)', [req.userId, req.params.id]);
    res.json({ saved: true });
  });
  router.delete('/:id/save', (req, res) => {
    db.run('DELETE FROM saved_hangouts WHERE userId = ? AND hangoutId = ?', [req.userId, req.params.id]);
    res.json({ unsaved: true });
  });

  // POST /api/hangouts/:id/cancel  (host only)
  router.post('/:id/cancel', (req, res) => {
    const h = db.get('SELECT hostId FROM hangout_activities WHERE id = ?', [req.params.id]);
    if (!h) return res.status(404).json({ error: 'Hangout not found' });
    if (h.hostId !== req.userId) return res.status(403).json({ error: 'Only the host can cancel' });
    db.run("UPDATE hangout_activities SET status = 'cancelled' WHERE id = ?", [req.params.id]);
    res.json({ cancelled: true });
  });

  // POST /api/hangouts/:id/invite  { toUserId }
  router.post('/:id/invite', (req, res) => {
    const { toUserId } = req.body;
    if (!toUserId) return res.status(400).json({ error: 'toUserId required' });
    const h = db.get('SELECT hostId FROM hangout_activities WHERE id = ?', [req.params.id]);
    if (!h) return res.status(404).json({ error: 'Hangout not found' });

    const id = db.genId();
    db.run(
      'INSERT INTO hangout_invitations (id, hangoutId, fromUser, toUser) VALUES (?, ?, ?, ?)',
      [id, req.params.id, req.userId, toUserId]
    );
    res.status(201).json({ invitationId: id });
  });

  // PATCH /api/hangouts/invitations/:invId  { action: 'accept' | 'decline' }
  router.patch('/invitations/:invId', (req, res) => {
    const { action } = req.body;
    if (!['accept', 'decline'].includes(action)) return res.status(400).json({ error: 'action must be accept or decline' });

    const inv = db.get('SELECT * FROM hangout_invitations WHERE id = ? AND toUser = ?', [req.params.invId, req.userId]);
    if (!inv) return res.status(404).json({ error: 'Invitation not found' });
    if (inv.status !== 'pending') return res.status(409).json({ error: 'Invitation already responded to' });

    db.run('UPDATE hangout_invitations SET status = ? WHERE id = ?', [action === 'accept' ? 'accepted' : 'declined', req.params.invId]);

    if (action === 'accept') {
      const h = db.get('SELECT spotsLeft, status FROM hangout_activities WHERE id = ?', [inv.hangoutId]);
      if (!h || h.spotsLeft <= 0 || h.status !== 'open') {
        return res.status(409).json({ error: 'No spots left or hangout closed' });
      }
      db.run('INSERT OR IGNORE INTO hangout_participants (hangoutId, userId, status) VALUES (?, ?, ?)', [inv.hangoutId, req.userId, 'joined']);
      db.run("UPDATE hangout_activities SET spotsLeft = MAX(0, spotsLeft - 1) WHERE id = ?", [inv.hangoutId]);
    }

    res.json({ responded: true, action });
  });

  // GET /api/hangouts/:id/chat
  router.get('/:id/chat', (req, res) => {
    const participant = db.get(
      'SELECT status FROM hangout_participants WHERE hangoutId = ? AND userId = ?',
      [req.params.id, req.userId]
    );
    const h = db.get('SELECT hostId FROM hangout_activities WHERE id = ?', [req.params.id]);
    if (!participant && h?.hostId !== req.userId) {
      return res.status(403).json({ error: 'Must be a participant to view chat' });
    }

    const messages = db.all(
      `SELECT m.*, u.name as senderName, u.avatarUrl as senderAvatar
       FROM messages m JOIN users u ON u.id = m.senderId
       WHERE m.hangoutId = ? ORDER BY m.sentAt ASC LIMIT 200`,
      [req.params.id]
    );
    res.json({ messages });
  });

  // POST /api/hangouts/:id/chat  { content }
  router.post('/:id/chat', (req, res) => {
    const { content } = req.body;
    if (!content || !content.trim()) return res.status(400).json({ error: 'content required' });

    const participant = db.get(
      'SELECT status FROM hangout_participants WHERE hangoutId = ? AND userId = ?',
      [req.params.id, req.userId]
    );
    const h = db.get('SELECT hostId FROM hangout_activities WHERE id = ?', [req.params.id]);
    if (!participant && h?.hostId !== req.userId) {
      return res.status(403).json({ error: 'Must be a participant to chat' });
    }

    const id = db.genId();
    db.run(
      'INSERT INTO messages (id, hangoutId, senderId, content) VALUES (?, ?, ?, ?)',
      [id, req.params.id, req.userId, content.trim().slice(0, 1000)]
    );

    const msg = db.get('SELECT * FROM messages WHERE id = ?', [id]);
    res.status(201).json({ message: msg });
  });

  return router;
};
