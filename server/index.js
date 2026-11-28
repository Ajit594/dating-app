/**
 * Lovoon API — index.js  (v2: SQLite + all features)
 * Start: node index.js
 * Health: GET /api/health
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const { getDB } = require('./db-sqlite');

const createAuthRouter = require('./routes/auth');
const createMemesRouter = require('./routes/memes');
const createProfilesRouter = require('./routes/profiles');
const createHangoutsRouter = require('./routes/hangouts');
const createChatsRouter = require('./routes/chats');
const createSafetyRouter = require('./routes/safety');
const createVerificationRouter = require('./routes/verification');
const createReferralsRouter = require('./routes/referrals');
const createCouponsRouter = require('./routes/coupons');
const createAdminRouter = require('./routes/admin');
const createVibesRouter = require('./routes/vibes');
const createCheckinsRouter = require('./routes/checkins');

async function createApp() {
  const db = await getDB();
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '20mb' }));
  app.use(express.urlencoded({ extended: true, limit: '20mb' }));

  // Serve local media uploads (R2 fallback)
  app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

  // ── Auth middleware: read x-user-id header (dev) ──────────────────────────
  const rateBuckets = new Map();
  app.use((req, res, next) => {
    req.userId = req.header('x-user-id') || 'u1';
    if (req.method !== 'GET' && process.env.DISABLE_RATE_LIMIT !== '1') {
      const now = Date.now();
      const bucket = rateBuckets.get(req.userId) || { count: 0, resetAt: now + 60000 };
      if (now > bucket.resetAt) { bucket.count = 0; bucket.resetAt = now + 60000; }
      bucket.count += 1;
      rateBuckets.set(req.userId, bucket);
      if (bucket.count > 120) return res.status(429).json({ error: 'Rate limit exceeded. Please slow down.' });
    }
    next();
  });

  // ── Health ────────────────────────────────────────────────────────────────
  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      service: 'lovoon-api',
      version: '2.0.0',
      db: 'sqlite',
      mediaStorage: process.env.R2_BUCKET_NAME ? 'cloudflare-r2' : 'local-fallback',
    });
  });

  // ── Routes ────────────────────────────────────────────────────────────────
  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/memes', createMemesRouter(db));
  app.use('/api/profiles', createProfilesRouter(db));
  app.use('/api/hangouts', createHangoutsRouter(db));
  app.use('/api/chats', createChatsRouter(db));
  app.use('/api/safety', createSafetyRouter(db));
  app.use('/api/verification', createVerificationRouter(db));
  app.use('/api/referrals', createReferralsRouter(db));
  app.use('/api/coupons', createCouponsRouter(db));
  app.use('/api/admin', createAdminRouter(db));
  app.use('/api/vibes', createVibesRouter(db));
  app.use('/api/checkins', createCheckinsRouter(db));

  // ── 404 ───────────────────────────────────────────────────────────────────
  app.use((req, res) => {
    res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
  });

  // ── Error handler ─────────────────────────────────────────────────────────
  app.use((err, req, res, _next) => {
    console.error('[Lovoon API Error]', err.message);
    res.status(500).json({ error: 'Internal server error', detail: err.message });
  });

  return { app, db };
}

if (require.main === module) {
  const PORT = process.env.PORT || 4000;
  createApp().then(({ app }) => {
    app.listen(PORT, () => {
      console.log(`\n🌟 Lovoon API v2 running on http://localhost:${PORT}`);
      console.log(`   Health: http://localhost:${PORT}/api/health`);
      console.log(`   Media:  ${process.env.R2_BUCKET_NAME ? 'Cloudflare R2' : 'Local /uploads fallback'}`);
      console.log(`   Verification: ${process.env.SKIP_VERIFICATION === '1' ? 'DEV MODE (auto-pass)' : 'Production (video required)'}\n`);
    });
  }).catch(err => {
    console.error('Failed to start Lovoon API:', err);
    process.exit(1);
  });
}

module.exports = { createApp };
