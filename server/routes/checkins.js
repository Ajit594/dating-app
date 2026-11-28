/**
 * routes/checkins.js  — Safe Check-In system
 * POST /api/checkins/start    — register a guardian ping for a hangout
 * POST /api/checkins/confirm  — user confirms they're safe (cancels the alert)
 * POST /api/checkins/alert    — manually trigger guardian alert (missed check-in)
 *
 * In production: integrate with Twilio / any SMS gateway.
 * In dev: logs to console only.
 */

const express = require('express');
const router = express.Router();

function sendSMS(phone, message) {
  // TODO: integrate Twilio or Vonage here for production
  console.log(`[SafeCheckIn SMS] To: ${phone} | Message: ${message}`);
}

module.exports = function createCheckinsRouter(db) {
  // POST /api/checkins/start  { hangoutId, guardianPhone, scheduledAt }
  router.post('/start', (req, res) => {
    const userId = req.userId;
    const { hangoutId, guardianPhone, scheduledAt } = req.body;

    if (!hangoutId || !guardianPhone || !scheduledAt) {
      return res.status(400).json({ error: 'hangoutId, guardianPhone, and scheduledAt are required' });
    }

    const id = db.genId();
    db.run(
      `INSERT INTO safe_checkins (id, userId, hangoutId, guardianPhone, scheduledAt)
       VALUES (?, ?, ?, ?, ?)`,
      [id, userId, hangoutId, guardianPhone, scheduledAt]
    );

    res.json({
      success: true,
      checkinId: id,
      message: `Safe check-in scheduled. If you don't confirm by ${scheduledAt}, your guardian will be alerted.`,
    });
  });

  // POST /api/checkins/confirm  { checkinId }
  router.post('/confirm', (req, res) => {
    const userId = req.userId;
    const { checkinId } = req.body;

    const row = db.get(
      'SELECT * FROM safe_checkins WHERE id = ? AND userId = ?',
      [checkinId, userId]
    );
    if (!row) return res.status(404).json({ error: 'Check-in not found' });
    if (row.status === 'confirmed') return res.json({ success: true, alreadyConfirmed: true });

    db.run('UPDATE safe_checkins SET status = ? WHERE id = ?', ['confirmed', checkinId]);
    res.json({ success: true, message: 'You\'re marked safe. Your guardian won\'t be alerted.' });
  });

  // POST /api/checkins/alert  { checkinId }  (cron job or manual trigger)
  router.post('/alert', (req, res) => {
    const { checkinId } = req.body;
    const row = db.get('SELECT * FROM safe_checkins WHERE id = ?', [checkinId]);
    if (!row) return res.status(404).json({ error: 'Check-in not found' });
    if (row.status !== 'pending') return res.json({ alreadyHandled: true, status: row.status });

    const user = db.get('SELECT name FROM users WHERE id = ?', [row.userId]);
    const hangout = db.get('SELECT title FROM hangout_activities WHERE id = ?', [row.hangoutId]);

    const msg = `LOVOON SAFETY ALERT: ${user?.name || 'A user'} has not checked in after their hangout "${hangout?.title || 'Unknown'}". Please contact them.`;
    sendSMS(row.guardianPhone, msg);
    db.run('UPDATE safe_checkins SET status = ? WHERE id = ?', ['alerted', checkinId]);

    res.json({ success: true, alerted: true });
  });

  return router;
};
