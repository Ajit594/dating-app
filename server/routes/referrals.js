/**
 * routes/referrals.js
 * GET  /api/referrals/my-code   — return current user's referral code + stats
 * POST /api/referrals/apply     — new user applies a referral code
 *
 * Rules:
 *  - Referrer gets +2 days premium (stackable) ONLY if referrer is verified
 *  - New user gets +1 day premium
 *  - Reward only triggers AFTER device check passes (enforced at registration)
 *  - referralClaimedBy ensures one-time bonus per new user
 */

const express = require('express');
const router = express.Router();

module.exports = function createReferralsRouter(db) {
  // GET /api/referrals/my-code
  router.get('/my-code', (req, res) => {
    const userId = req.userId;
    const user = db.get(
      'SELECT id, name, referralCode, premiumUntil FROM users WHERE id = ?',
      [userId]
    );
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Count successful referrals
    const stats = db.get(
      'SELECT COUNT(*) as total FROM referrals WHERE referrerId = ?',
      [userId]
    );

    // Build deep-link URL (replace with real app scheme in production)
    const link = `https://lovoon.app/join?ref=${user.referralCode}`;

    res.json({
      code: user.referralCode,
      link,
      totalReferrals: stats?.total || 0,
      premiumUntil: user.premiumUntil,
    });
  });

  // POST /api/referrals/apply  { code }
  router.post('/apply', (req, res) => {
    const userId = req.userId;
    const { code } = req.body;
    if (!code) return res.status(400).json({ error: 'Referral code required' });

    // Check new user hasn't already claimed a referral
    const me = db.get('SELECT id, referralClaimedBy, deviceHash FROM users WHERE id = ?', [userId]);
    if (!me) return res.status(404).json({ error: 'User not found' });
    if (me.referralClaimedBy) {
      return res.status(409).json({ error: 'You have already used a referral code.' });
    }
    if (!me.deviceHash) {
      return res.status(403).json({ error: 'Device must be registered before claiming a referral.' });
    }

    // Find referrer by code
    const referrer = db.get(
      'SELECT id, referralCode, isVerified FROM users WHERE referralCode = ?',
      [code.toUpperCase().trim()]
    );
    if (!referrer) return res.status(404).json({ error: 'Invalid referral code.' });
    if (referrer.id === userId) return res.status(400).json({ error: 'You cannot refer yourself.' });

    // Referrer must be verified to get the reward
    const referrerDays = referrer.isVerified ? 2 : 0;

    // Grant rewards
    const newUserUntil = db.addPremiumDays(userId, 1);
    if (referrerDays > 0) db.addPremiumDays(referrer.id, referrerDays);

    // Record
    db.run(
      'UPDATE users SET referralClaimedBy = ? WHERE id = ?',
      [referrer.id, userId]
    );
    db.run(
      `INSERT INTO referrals (id, referrerId, newUserId, referralCode, referrerBonus, newUserBonus)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [db.genId(), referrer.id, userId, code.toUpperCase().trim(), referrerDays, 1]
    );

    res.json({
      success: true,
      newUserPremiumUntil: newUserUntil,
      referrerRewarded: referrerDays > 0,
      message: `You got 1 day of Lovoon+! ${referrer.id !== userId && referrerDays > 0 ? 'Your friend got +2 days.' : ''}`,
    });
  });

  return router;
};
