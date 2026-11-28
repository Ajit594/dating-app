/**
 * routes/verification.js
 * POST /api/verification/start  — issue a server-signed challenge (2-min TTL)
 * POST /api/verification/submit — accept result, mark user verified
 *
 * In LOCAL DEV mode (SKIP_VERIFICATION=1) the submit endpoint automatically
 * passes so you can test the full app without a GPU / Whisper server.
 */

const express = require('express');
const router = express.Router();

const HEAD_MOVEMENTS = [
  'Look left', 'Look right', 'Look up', 'Look down',
  'Nod twice', 'Tilt head left', 'Tilt head right',
];
const SENTENCES = [
  'I am a real person using Lovoon today',
  'My name matches my profile and I am here in person',
  'Lovoon helps me meet real people for real hangouts',
  'I agree to be kind and genuine on this platform',
  'This is my only account and I am verifying it now',
];

function pick(arr, n) {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

module.exports = function createVerificationRouter(db) {
  // POST /api/verification/start
  router.post('/start', async (req, res) => {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    const user = db.get('SELECT id, isVerified FROM users WHERE id = ?', [userId]);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.isVerified) return res.json({ alreadyVerified: true });

    const expiresAt = new Date(Date.now() + 2 * 60 * 1000).toISOString();
    const challenge = {
      movements: pick(HEAD_MOVEMENTS, 3),
      sentence: SENTENCES[Math.floor(Math.random() * SENTENCES.length)],
    };

    const sessionId = db.genId();
    db.run(
      `INSERT INTO verification_sessions (id, userId, challenge, expiresAt) VALUES (?, ?, ?, ?)`,
      [sessionId, userId, JSON.stringify(challenge), expiresAt]
    );

    res.json({ sessionId, challenge, expiresAt });
  });

  // POST /api/verification/submit
  router.post('/submit', async (req, res) => {
    const userId = req.userId;
    const { sessionId } = req.body;

    if (!sessionId) return res.status(400).json({ error: 'sessionId required' });

    const session = db.get(
      `SELECT * FROM verification_sessions WHERE id = ? AND userId = ?`,
      [sessionId, userId]
    );
    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (session.status !== 'pending') return res.status(409).json({ error: 'Session already processed' });
    if (new Date(session.expiresAt) < new Date()) {
      db.run(`UPDATE verification_sessions SET status = 'failed', failReason = 'expired' WHERE id = ?`, [sessionId]);
      return res.status(410).json({ error: 'Session expired. Please start a new verification.' });
    }

    // LOCAL DEV: auto-pass
    if (process.env.SKIP_VERIFICATION === '1') {
      db.run(`UPDATE verification_sessions SET status = 'passed' WHERE id = ?`, [sessionId]);
      db.run(`UPDATE users SET isVerified = 1 WHERE id = ?`, [userId]);
      return res.json({ passed: true, message: 'Verification passed (dev mode)' });
    }

    // PRODUCTION: expect { videoAnalysis: { livenessScore, sttMatch, faceMatch, genderConsistency } }
    const { videoAnalysis } = req.body;
    if (!videoAnalysis) {
      return res.status(400).json({ error: 'videoAnalysis payload required in production mode' });
    }

    const { livenessScore = 0, sttMatch = 0, faceMatch = 0, genderConsistency = 0 } = videoAnalysis;

    if (livenessScore < 0.8) {
      db.run(`UPDATE verification_sessions SET status='failed', failReason='liveness' WHERE id=?`, [sessionId]);
      return res.status(422).json({ error: 'Liveness check failed. Please re-record.' });
    }
    if (sttMatch < 0.85) {
      db.run(`UPDATE verification_sessions SET status='failed', failReason='speech' WHERE id=?`, [sessionId]);
      return res.status(422).json({ error: 'Speech did not match the prompt. Please try again.' });
    }
    if (faceMatch < 0.7) {
      db.run(`UPDATE verification_sessions SET status='failed', failReason='face' WHERE id=?`, [sessionId]);
      return res.status(422).json({ error: 'Face did not match your profile photo.' });
    }
    if (genderConsistency < 0.9) {
      // Queue for manual admin review instead of hard fail
      db.run(`UPDATE verification_sessions SET status='pending', failReason='gender_review' WHERE id=?`, [sessionId]);
      return res.json({ passed: false, pendingReview: true, message: 'Under manual review (usually <24h).' });
    }

    db.run(`UPDATE verification_sessions SET status = 'passed' WHERE id = ?`, [sessionId]);
    db.run(`UPDATE users SET isVerified = 1 WHERE id = ?`, [userId]);
    res.json({ passed: true });
  });

  return router;
};
