/**
 * routes/coupons.js
 * POST /api/coupons/redeem   — redeem a promo coupon code
 *
 * Security:
 *  - Rate limited to 5 wrong attempts / 15 min per userId (in-memory)
 *  - Both userId AND deviceHash checked for uniqueness per coupon
 *  - Coupon can be restricted to a specific userId (assignedToUserId)
 *  - Code uses typo-safe charset (no 0/O, 1/I)
 */

const express = require('express');
const router = express.Router();

// In-memory rate limiter: { userId: { count, resetAt } }
const failBuckets = new Map();
const FAIL_LIMIT = 5;
const FAIL_WINDOW_MS = 15 * 60 * 1000;

function checkRateLimit(userId) {
  const now = Date.now();
  const bucket = failBuckets.get(userId) || { count: 0, resetAt: now + FAIL_WINDOW_MS };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + FAIL_WINDOW_MS;
  }
  return bucket;
}

function recordFailure(userId) {
  const bucket = checkRateLimit(userId);
  bucket.count += 1;
  failBuckets.set(userId, bucket);
}

function resetFailures(userId) {
  failBuckets.delete(userId);
}

module.exports = function createCouponsRouter(db) {
  // POST /api/coupons/redeem  { code }
  router.post('/redeem', (req, res) => {
    const userId = req.userId;
    const { code } = req.body;
    if (!code) return res.status(400).json({ error: 'Coupon code required' });

    // Rate limit check
    const bucket = checkRateLimit(userId);
    if (bucket.count >= FAIL_LIMIT) {
      const wait = Math.ceil((bucket.resetAt - Date.now()) / 60000);
      return res.status(429).json({
        error: `Too many failed attempts. Try again in ${wait} minute(s).`,
      });
    }

    const me = db.get('SELECT id, deviceHash FROM users WHERE id = ?', [userId]);
    if (!me) return res.status(404).json({ error: 'User not found' });
    if (!me.deviceHash) {
      return res.status(403).json({ error: 'Device must be registered before redeeming coupons.' });
    }

    const coupon = db.get(
      'SELECT * FROM promo_coupons WHERE code = ?',
      [code.toUpperCase().trim()]
    );

    if (!coupon) {
      recordFailure(userId);
      return res.status(404).json({ error: 'Invalid coupon code.' });
    }

    if (coupon.status !== 'active') {
      return res.status(410).json({ error: 'This coupon is no longer active.' });
    }

    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
      db.run('UPDATE promo_coupons SET status = ? WHERE id = ?', ['exhausted', coupon.id]);
      return res.status(410).json({ error: 'This coupon has expired.' });
    }

    if (coupon.redemptionCount >= coupon.maxRedemptions) {
      db.run('UPDATE promo_coupons SET status = ? WHERE id = ?', ['exhausted', coupon.id]);
      return res.status(410).json({ error: 'This coupon has already been fully redeemed.' });
    }

    if (coupon.assignedToUserId && coupon.assignedToUserId !== userId) {
      recordFailure(userId);
      return res.status(403).json({ error: 'This coupon is assigned to a different user.' });
    }

    // Check this user hasn't already redeemed this coupon
    const existingByUser = db.get(
      'SELECT id FROM coupon_redemptions WHERE couponId = ? AND userId = ?',
      [coupon.id, userId]
    );
    if (existingByUser) {
      return res.status(409).json({ error: 'You have already redeemed this coupon.' });
    }

    // Check this device hasn't already redeemed this coupon
    const existingByDevice = db.get(
      'SELECT id FROM coupon_redemptions WHERE couponId = ? AND deviceHash = ?',
      [coupon.id, me.deviceHash]
    );
    if (existingByDevice) {
      return res.status(409).json({ error: 'This coupon has already been redeemed on your device.' });
    }

    // All good — grant premium
    const premiumUntil = db.addPremiumDays(userId, coupon.premiumDays);
    db.run(
      'INSERT INTO coupon_redemptions (id, couponId, userId, deviceHash) VALUES (?, ?, ?, ?)',
      [db.genId(), coupon.id, userId, me.deviceHash]
    );
    db.run(
      'UPDATE promo_coupons SET redemptionCount = redemptionCount + 1, status = CASE WHEN redemptionCount + 1 >= maxRedemptions THEN ? ELSE status END WHERE id = ?',
      ['exhausted', coupon.id]
    );

    resetFailures(userId);
    res.json({
      success: true,
      premiumDaysAdded: coupon.premiumDays,
      premiumUntil,
      message: `Coupon applied! You have ${coupon.premiumDays} days of Lovoon+.`,
    });
  });

  return router;
};
