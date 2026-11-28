/**
 * routes/auth.js — SQLite v2
 */
const express = require('express');
const crypto = require('crypto');

module.exports = function createAuthRouter(db) {
  const router = express.Router();

  // GET /api/auth/me
  router.get('/me', (req, res) => {
    const user = db.get('SELECT * FROM users WHERE id = ?', [req.userId]);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user: db.parseUser(user) });
  });

  // GET /api/auth/users  (dev convenience)
  router.get('/users', (req, res) => {
    const users = db.all(
      'SELECT id, name, age, gender, bio, avatarUrl, isVerified, isCompanion, reliabilityScore, lat, lng, referralCode FROM users LIMIT 100'
    );
    res.json({ users: users.map(u => db.parseUser(u)) });
  });

  // PATCH /api/auth/me
  router.patch('/me', (req, res) => {
    const { name, bio, interests, lat, lng, gender, age, companionMode, companionRate, companionBio } = req.body;
    const user = db.get('SELECT * FROM users WHERE id = ?', [req.userId]);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const fields = [];
    const params = [];

    if (typeof name === 'string') { fields.push('name = ?'); params.push(name.trim().slice(0, 50)); }
    if (typeof bio === 'string') { fields.push('bio = ?'); params.push(bio.trim().slice(0, 500)); }
    if (Array.isArray(interests)) { fields.push('interests = ?'); params.push(JSON.stringify(interests.slice(0, 12))); }
    if (typeof lat === 'number') { fields.push('lat = ?'); params.push(lat); }
    if (typeof lng === 'number') { fields.push('lng = ?'); params.push(lng); }
    if (typeof gender === 'string') { fields.push('gender = ?'); params.push(gender); }
    if (typeof age === 'number') { fields.push('age = ?'); params.push(Math.min(99, Math.max(18, age))); }
    if (typeof companionMode === 'boolean') { fields.push('isCompanion = ?'); params.push(companionMode ? 1 : 0); }
    if (typeof companionRate === 'number') { fields.push('companionRate = ?'); params.push(Math.min(500, Math.max(0, companionRate))); }
    if (typeof companionBio === 'string') { fields.push('companionBio = ?'); params.push(companionBio.trim().slice(0, 400)); }

    if (fields.length > 0) {
      params.push(req.userId);
      db.run(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params);
    }

    const updated = db.get('SELECT * FROM users WHERE id = ?', [req.userId]);
    res.json({ user: db.parseUser(updated) });
  });

  // POST /api/auth/register  { name, gender, age, deviceHash, platform, referralCode? }
  router.post('/register', (req, res) => {
    const { name, gender, age, deviceHash, platform, referralCode } = req.body;
    if (!name || !deviceHash) return res.status(400).json({ error: 'name and deviceHash required' });

    // 1-account-per-device check
    const existingDevice = db.get('SELECT * FROM device_registrations WHERE deviceHash = ?', [deviceHash]);
    if (existingDevice) {
      // Check if device is banned
      if (existingDevice.bannedAt) return res.status(403).json({ error: 'This device has been banned.' });
      return res.status(409).json({ error: 'An account already exists on this device.' });
    }

    const userId = db.genId();
    // Generate referral code: LOVOON-XXXX
    const refCode = `LOVOON-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    db.run(
      `INSERT INTO users (id, name, gender, age, referralCode, deviceHash)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, name.trim().slice(0, 50), gender || 'unspecified', Number(age) || 18, refCode, deviceHash]
    );

    db.run(
      `INSERT INTO device_registrations (id, deviceHash, userId, platform)
       VALUES (?, ?, ?, ?)`,
      [db.genId(), deviceHash, userId, platform || 'unknown']
    );

    const user = db.get('SELECT * FROM users WHERE id = ?', [userId]);
    res.status(201).json({ user: db.parseUser(user) });
  });

  return router;
};
