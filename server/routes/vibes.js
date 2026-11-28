/**
 * routes/vibes.js
 * POST /api/vibes/award   — award a vibe tag to a user after a hangout
 * GET  /api/vibes/:userId — get all vibe tags for a user
 *
 * Valid Vibe Tags: Funny IRL, Great Guide, Super Reliable, Good Energy,
 *   Made It Comfortable, Genuinely Interesting, Local Legend, Hype Person
 */

const express = require('express');
const router = express.Router();

const VALID_TAGS = [
  'Funny IRL', 'Great Guide', 'Super Reliable', 'Good Energy',
  'Made It Comfortable', 'Genuinely Interesting', 'Local Legend', 'Hype Person',
];

module.exports = function createVibesRouter(db) {
  // POST /api/vibes/award  { toUserId, tag, hangoutId }
  router.post('/award', (req, res) => {
    const fromUser = req.userId;
    const { toUserId, tag, hangoutId } = req.body;

    if (!toUserId || !tag) return res.status(400).json({ error: 'toUserId and tag required' });
    if (fromUser === toUserId) return res.status(400).json({ error: 'Cannot award a vibe tag to yourself' });
    if (!VALID_TAGS.includes(tag)) {
      return res.status(400).json({ error: 'Invalid vibe tag', valid: VALID_TAGS });
    }

    // Check they shared a hangout (if hangoutId provided)
    if (hangoutId) {
      const participantCheck = db.get(
        'SELECT hangoutId FROM hangout_participants WHERE hangoutId = ? AND userId = ?',
        [hangoutId, fromUser]
      );
      if (!participantCheck) {
        return res.status(403).json({ error: 'You must have joined this hangout to award vibe tags.' });
      }
    }

    // Check not already awarded same tag in same hangout
    const existing = db.get(
      'SELECT id FROM vibe_tag_awards WHERE fromUser = ? AND toUser = ? AND tag = ? AND (hangoutId = ? OR hangoutId IS NULL)',
      [fromUser, toUserId, tag, hangoutId || null]
    );
    if (existing) {
      return res.status(409).json({ error: 'You already awarded this tag for this hangout.' });
    }

    db.run(
      'INSERT INTO vibe_tag_awards (id, fromUser, toUser, tag, hangoutId) VALUES (?, ?, ?, ?, ?)',
      [db.genId(), fromUser, toUserId, tag, hangoutId || null]
    );

    // Update the vibeTags JSON on user record (aggregate)
    const all = db.all('SELECT tag FROM vibe_tag_awards WHERE toUser = ?', [toUserId]);
    const tagCounts = {};
    all.forEach(r => { tagCounts[r.tag] = (tagCounts[r.tag] || 0) + 1; });
    db.run('UPDATE users SET vibeTags = ? WHERE id = ?', [JSON.stringify(tagCounts), toUserId]);

    res.json({ success: true, tagCounts });
  });

  // GET /api/vibes/:userId
  router.get('/:userId', (req, res) => {
    const { userId } = req.params;
    const rows = db.all(
      `SELECT tag, COUNT(*) as count FROM vibe_tag_awards WHERE toUser = ? GROUP BY tag ORDER BY count DESC`,
      [userId]
    );
    res.json({ userId, tags: rows });
  });

  return router;
};
