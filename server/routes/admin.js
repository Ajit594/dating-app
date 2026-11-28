/**
 * routes/admin.js — Full Admin API
 * All routes require role = moderator | super_admin
 *
 * Mounted at /api/admin
 */

const express = require('express');
const router = express.Router();
const crypto = require('crypto');

// Typo-safe charset: no 0/O, 1/I, l, S/5, Z/2
const SAFE_CHARS = 'ABCDEFGHJKMNPQRTUVWXY346789';

function genCouponCode(prefix = 'LOVOON') {
  const part = () => Array.from({ length: 4 }, () =>
    SAFE_CHARS[Math.floor(Math.random() * SAFE_CHARS.length)]
  ).join('');
  return `${prefix}-${part()}-${part()}`;
}

// ── Admin auth middleware ──────────────────────────────────────────────────────
function requireAdmin(db, roles = ['moderator', 'super_admin']) {
  return (req, res, next) => {
    const user = db.get('SELECT id, role, isSuspended FROM users WHERE id = ?', [req.userId]);
    if (!user || !roles.includes(user.role)) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    if (user.isSuspended) return res.status(403).json({ error: 'Account suspended' });
    req.adminRole = user.role;
    next();
  };
}

function auditLog(db, adminId, action, targetType, targetId, details = {}) {
  db.run(
    `INSERT INTO admin_audit_logs (id, adminId, action, targetType, targetId, details)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [db.genId(), adminId, action, targetType, targetId, JSON.stringify(details)]
  );
}

module.exports = function createAdminRouter(db) {
  // ── Overview KPIs ─────────────────────────────────────────────────────────
  router.get('/overview', requireAdmin(db), (req, res) => {
    const totalUsers = db.get('SELECT COUNT(*) as c FROM users')?.c || 0;
    const verifiedUsers = db.get('SELECT COUNT(*) as c FROM users WHERE isVerified = 1')?.c || 0;
    const suspendedUsers = db.get('SELECT COUNT(*) as c FROM users WHERE isSuspended = 1')?.c || 0;
    const premiumUsers = db.get("SELECT COUNT(*) as c FROM users WHERE premiumUntil > datetime('now')")?.c || 0;
    const totalHangouts = db.get('SELECT COUNT(*) as c FROM hangout_activities')?.c || 0;
    const activeHangouts = db.get("SELECT COUNT(*) as c FROM hangout_activities WHERE status = 'open'")?.c || 0;
    const totalMemes = db.get('SELECT COUNT(*) as c FROM memes')?.c || 0;
    const openReports = db.get("SELECT COUNT(*) as c FROM safety_reports WHERE status = 'open'")?.c || 0;
    const totalReferrals = db.get('SELECT COUNT(*) as c FROM referrals')?.c || 0;
    const totalCoupons = db.get('SELECT COUNT(*) as c FROM promo_coupons')?.c || 0;
    const couponRedemptions = db.get('SELECT COUNT(*) as c FROM coupon_redemptions')?.c || 0;
    const pendingVerifications = db.get("SELECT COUNT(*) as c FROM verification_sessions WHERE status = 'pending' OR failReason = 'gender_review'")?.c || 0;

    res.json({
      users: { total: totalUsers, verified: verifiedUsers, suspended: suspendedUsers, premium: premiumUsers },
      hangouts: { total: totalHangouts, active: activeHangouts },
      memes: { total: totalMemes },
      reports: { open: openReports },
      referrals: { total: totalReferrals },
      coupons: { total: totalCoupons, redemptions: couponRedemptions },
      verificationQueue: pendingVerifications,
    });
  });

  // ── Users ─────────────────────────────────────────────────────────────────
  router.get('/users', requireAdmin(db), (req, res) => {
    const { search = '', suspended = '', verified = '', limit = 50, offset = 0 } = req.query;
    let sql = 'SELECT id,name,age,gender,isVerified,isSuspended,premiumUntil,referralCode,role,createdAt FROM users WHERE 1=1';
    const params = [];
    if (search) { sql += ' AND (name LIKE ? OR id LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    if (suspended !== '') { sql += ' AND isSuspended = ?'; params.push(suspended === 'true' ? 1 : 0); }
    if (verified !== '') { sql += ' AND isVerified = ?'; params.push(verified === 'true' ? 1 : 0); }
    sql += ' ORDER BY createdAt DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), Number(offset));
    res.json({ users: db.all(sql, params) });
  });

  router.get('/users/:id', requireAdmin(db), (req, res) => {
    const user = db.get('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const device = db.get('SELECT * FROM device_registrations WHERE userId = ?', [req.params.id]);
    const referrals = db.all('SELECT * FROM referrals WHERE referrerId = ?', [req.params.id]);
    res.json({ user: db.parseUser(user), device, referrals });
  });

  router.patch('/users/:id/suspend', requireAdmin(db), (req, res) => {
    const { suspend, reason } = req.body;
    db.run('UPDATE users SET isSuspended = ? WHERE id = ?', [suspend ? 1 : 0, req.params.id]);
    auditLog(db, req.userId, suspend ? 'suspend_user' : 'unsuspend_user', 'user', req.params.id, { reason });
    res.json({ success: true });
  });

  router.patch('/users/:id/grant-premium', requireAdmin(db), (req, res) => {
    const { days = 7, reason } = req.body;
    const until = db.addPremiumDays(req.params.id, Number(days));
    auditLog(db, req.userId, 'grant_premium', 'user', req.params.id, { days, reason });
    res.json({ success: true, premiumUntil: until });
  });

  router.delete('/users/:id/device-lock', requireAdmin(db), (req, res) => {
    if (req.adminRole !== 'super_admin') return res.status(403).json({ error: 'Super admin only' });
    db.run('DELETE FROM device_registrations WHERE userId = ?', [req.params.id]);
    db.run('UPDATE users SET deviceHash = NULL WHERE id = ?', [req.params.id]);
    auditLog(db, req.userId, 'reset_device_lock', 'user', req.params.id, {});
    res.json({ success: true });
  });

  router.patch('/users/:id/role', requireAdmin(db), (req, res) => {
    if (req.adminRole !== 'super_admin') return res.status(403).json({ error: 'Super admin only' });
    const { role } = req.body;
    if (!['user', 'moderator', 'super_admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }
    db.run('UPDATE users SET role = ? WHERE id = ?', [role, req.params.id]);
    auditLog(db, req.userId, 'change_role', 'user', req.params.id, { role });
    res.json({ success: true });
  });

  // ── Verification Queue ────────────────────────────────────────────────────
  router.get('/verification-queue', requireAdmin(db), (req, res) => {
    const rows = db.all(
      `SELECT vs.*, u.name, u.avatarUrl FROM verification_sessions vs
       JOIN users u ON u.id = vs.userId
       WHERE vs.status = 'pending' OR vs.failReason = 'gender_review'
       ORDER BY vs.createdAt ASC LIMIT 50`
    );
    res.json({ queue: rows });
  });

  router.patch('/verification-queue/:sessionId', requireAdmin(db), (req, res) => {
    const { approve, reason } = req.body;
    const session = db.get('SELECT * FROM verification_sessions WHERE id = ?', [req.params.sessionId]);
    if (!session) return res.status(404).json({ error: 'Session not found' });

    if (approve) {
      db.run('UPDATE verification_sessions SET status = ? WHERE id = ?', ['passed', req.params.sessionId]);
      db.run('UPDATE users SET isVerified = 1 WHERE id = ?', [session.userId]);
    } else {
      db.run('UPDATE verification_sessions SET status = ?, failReason = ? WHERE id = ?', ['failed', reason || 'admin_rejected', req.params.sessionId]);
    }
    auditLog(db, req.userId, approve ? 'approve_verification' : 'reject_verification', 'user', session.userId, { reason });
    res.json({ success: true });
  });

  // ── Hangouts ──────────────────────────────────────────────────────────────
  router.get('/hangouts', requireAdmin(db), (req, res) => {
    const { status = '', search = '', limit = 50, offset = 0 } = req.query;
    let sql = `SELECT ha.*, u.name as hostName FROM hangout_activities ha
               JOIN users u ON u.id = ha.hostId WHERE 1=1`;
    const params = [];
    if (status) { sql += ' AND ha.status = ?'; params.push(status); }
    if (search) { sql += ' AND (ha.title LIKE ? OR u.name LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    sql += ' ORDER BY ha.createdAt DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), Number(offset));
    res.json({ hangouts: db.all(sql, params).map(h => db.parseHangout(h)) });
  });

  router.patch('/hangouts/:id/feature', requireAdmin(db), (req, res) => {
    const { featured } = req.body;
    db.run('UPDATE hangout_activities SET isFeatured = ? WHERE id = ?', [featured ? 1 : 0, req.params.id]);
    auditLog(db, req.userId, featured ? 'feature_hangout' : 'unfeature_hangout', 'hangout', req.params.id, {});
    res.json({ success: true });
  });

  router.patch('/hangouts/:id/cancel', requireAdmin(db), (req, res) => {
    const { reason } = req.body;
    db.run("UPDATE hangout_activities SET status = 'cancelled' WHERE id = ?", [req.params.id]);
    auditLog(db, req.userId, 'cancel_hangout', 'hangout', req.params.id, { reason });
    res.json({ success: true });
  });

  // ── Meme CMS ──────────────────────────────────────────────────────────────
  router.get('/memes', requireAdmin(db), (req, res) => {
    const { limit = 50, offset = 0, cityPack = '' } = req.query;
    let sql = `SELECT m.*, u.name as uploaderName FROM memes m JOIN users u ON u.id = m.uploadedBy WHERE 1=1`;
    const params = [];
    if (cityPack) { sql += ' AND m.cityPack = ?'; params.push(cityPack); }
    sql += ' ORDER BY m.createdAt DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), Number(offset));
    res.json({ memes: db.all(sql, params).map(m => db.parseMeme(m)) });
  });

  router.patch('/memes/:id/toggle', requireAdmin(db), (req, res) => {
    const meme = db.get('SELECT isActive FROM memes WHERE id = ?', [req.params.id]);
    if (!meme) return res.status(404).json({ error: 'Meme not found' });
    const newState = meme.isActive ? 0 : 1;
    db.run('UPDATE memes SET isActive = ? WHERE id = ?', [newState, req.params.id]);
    auditLog(db, req.userId, newState ? 'enable_meme' : 'disable_meme', 'meme', req.params.id, {});
    res.json({ success: true, isActive: Boolean(newState) });
  });

  router.patch('/memes/:id/city-pack', requireAdmin(db), (req, res) => {
    const { cityPack } = req.body;
    db.run('UPDATE memes SET cityPack = ? WHERE id = ?', [cityPack || null, req.params.id]);
    auditLog(db, req.userId, 'assign_city_pack', 'meme', req.params.id, { cityPack });
    res.json({ success: true });
  });

  // ── Reports ───────────────────────────────────────────────────────────────
  router.get('/reports', requireAdmin(db), (req, res) => {
    const { status = 'open', limit = 50 } = req.query;
    const rows = db.all(
      `SELECT sr.*, u.name as reporterName FROM safety_reports sr
       JOIN users u ON u.id = sr.reporterId
       WHERE sr.status = ? ORDER BY sr.createdAt ASC LIMIT ?`,
      [status, Number(limit)]
    );
    res.json({ reports: rows });
  });

  router.patch('/reports/:id/resolve', requireAdmin(db), (req, res) => {
    const { action, reason } = req.body;
    // action: dismiss | warn_user | suspend_user
    db.run(
      "UPDATE safety_reports SET status = 'resolved', resolution = ?, reviewedBy = ? WHERE id = ?",
      [action, req.userId, req.params.id]
    );
    if (action === 'suspend_user') {
      const report = db.get('SELECT targetId FROM safety_reports WHERE id = ?', [req.params.id]);
      if (report) db.run('UPDATE users SET isSuspended = 1 WHERE id = ?', [report.targetId]);
    }
    auditLog(db, req.userId, 'resolve_report', 'report', req.params.id, { action, reason });
    res.json({ success: true });
  });

  // ── Referrals ─────────────────────────────────────────────────────────────
  router.get('/referrals', requireAdmin(db), (req, res) => {
    const rows = db.all(
      `SELECT r.*, u1.name as referrerName, u2.name as newUserName
       FROM referrals r
       JOIN users u1 ON u1.id = r.referrerId
       JOIN users u2 ON u2.id = r.newUserId
       ORDER BY r.grantedAt DESC LIMIT 100`
    );
    res.json({ referrals: rows });
  });

  // ── Coupons ───────────────────────────────────────────────────────────────
  router.get('/coupons', requireAdmin(db), (req, res) => {
    const rows = db.all('SELECT * FROM promo_coupons ORDER BY createdAt DESC LIMIT 100');
    res.json({ coupons: rows });
  });

  router.post('/coupons/generate', requireAdmin(db), (req, res) => {
    const {
      premiumDays = 7,
      maxRedemptions = 1,
      assignedToUserId = null,
      expiresAt = null,
      count = 1,
    } = req.body;

    const generated = [];
    for (let i = 0; i < Math.min(Number(count), 50); i++) {
      const code = genCouponCode();
      const id = db.genId();
      db.run(
        `INSERT INTO promo_coupons (id, code, premiumDays, maxRedemptions, assignedToUserId, expiresAt, createdBy)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [id, code, Number(premiumDays), Number(maxRedemptions), assignedToUserId, expiresAt, req.userId]
      );
      generated.push({ id, code });
    }

    auditLog(db, req.userId, 'generate_coupons', 'coupon', null, { count: generated.length, premiumDays });
    res.json({ success: true, coupons: generated });
  });

  router.patch('/coupons/:id/disable', requireAdmin(db), (req, res) => {
    db.run("UPDATE promo_coupons SET status = 'disabled' WHERE id = ?", [req.params.id]);
    auditLog(db, req.userId, 'disable_coupon', 'coupon', req.params.id, {});
    res.json({ success: true });
  });

  router.get('/coupons/:id/redemptions', requireAdmin(db), (req, res) => {
    const rows = db.all(
      `SELECT cr.*, u.name FROM coupon_redemptions cr JOIN users u ON u.id = cr.userId WHERE cr.couponId = ?`,
      [req.params.id]
    );
    res.json({ redemptions: rows });
  });

  // ── Audit Log ─────────────────────────────────────────────────────────────
  router.get('/audit-logs', requireAdmin(db), (req, res) => {
    const { limit = 100, offset = 0 } = req.query;
    const rows = db.all(
      `SELECT al.*, u.name as adminName FROM admin_audit_logs al
       JOIN users u ON u.id = al.adminId
       ORDER BY al.createdAt DESC LIMIT ? OFFSET ?`,
      [Number(limit), Number(offset)]
    );
    res.json({ logs: rows });
  });

  // ── App Settings ──────────────────────────────────────────────────────────
  router.get('/settings', requireAdmin(db), (req, res) => {
    const rows = db.all('SELECT key, value, updatedAt FROM app_settings');
    const settings = {};
    rows.forEach(r => { settings[r.key] = r.value; });
    res.json({ settings });
  });

  router.patch('/settings', requireAdmin(db), (req, res) => {
    if (req.adminRole !== 'super_admin') return res.status(403).json({ error: 'Super admin only' });
    const { settings } = req.body;
    if (!settings || typeof settings !== 'object') return res.status(400).json({ error: 'settings object required' });
    Object.entries(settings).forEach(([key, value]) => {
      db.run(
        "INSERT INTO app_settings (key, value, updatedAt) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt",
        [key, String(value)]
      );
    });
    auditLog(db, req.userId, 'update_settings', 'settings', null, { keys: Object.keys(settings) });
    res.json({ success: true });
  });

  // ── Device Registry ───────────────────────────────────────────────────────
  router.get('/devices', requireAdmin(db), (req, res) => {
    const { limit = 50, offset = 0 } = req.query;
    const rows = db.all(
      `SELECT dr.*, u.name FROM device_registrations dr
       JOIN users u ON u.id = dr.userId
       ORDER BY dr.registeredAt DESC LIMIT ? OFFSET ?`,
      [Number(limit), Number(offset)]
    );
    res.json({ devices: rows });
  });

  router.patch('/devices/:id/ban', requireAdmin(db), (req, res) => {
    if (req.adminRole !== 'super_admin') return res.status(403).json({ error: 'Super admin only' });
    db.run("UPDATE device_registrations SET bannedAt = datetime('now') WHERE id = ?", [req.params.id]);
    auditLog(db, req.userId, 'ban_device', 'device', req.params.id, {});
    res.json({ success: true });
  });

  return router;
};
