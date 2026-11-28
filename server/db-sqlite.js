/**
 * db-sqlite.js — Lovoon SQLite v2 database layer
 * Uses sql.js (pure-JS SQLite, no native build deps)
 * Persists to server/data/lovoon.db (binary)
 */

const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_PATH = path.join(__dirname, 'data', 'lovoon.db');

// ─── Schema ───────────────────────────────────────────────────────────────────
const SCHEMA = `
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;

-- ── Users ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  age             INTEGER,
  gender          TEXT,
  bio             TEXT DEFAULT '',
  avatarUrl       TEXT DEFAULT '',
  voiceIntroUrl   TEXT DEFAULT '',
  lat             REAL DEFAULT 0,
  lng             REAL DEFAULT 0,
  interests       TEXT DEFAULT '[]',       -- JSON array
  memeDna         TEXT DEFAULT '{}',       -- JSON object
  vibeTags        TEXT DEFAULT '[]',       -- JSON array
  reliabilityScore REAL DEFAULT 1.0,
  showUpCount     INTEGER DEFAULT 0,
  inviteCount     INTEGER DEFAULT 0,
  isVerified      INTEGER DEFAULT 0,
  isCompanion     INTEGER DEFAULT 0,
  companionRate   REAL DEFAULT 0,
  companionBio    TEXT DEFAULT '',
  premiumUntil    TEXT DEFAULT NULL,       -- ISO date string
  referralCode    TEXT UNIQUE,
  referralClaimedBy TEXT DEFAULT NULL,
  deviceHash      TEXT DEFAULT NULL,
  role            TEXT DEFAULT 'user',     -- user | moderator | super_admin
  isSuspended     INTEGER DEFAULT 0,
  createdAt       TEXT DEFAULT (datetime('now'))
);

-- ── Device Registrations (1 account per device) ───────────────────────────────
CREATE TABLE IF NOT EXISTS device_registrations (
  id          TEXT PRIMARY KEY,
  deviceHash  TEXT UNIQUE NOT NULL,
  userId      TEXT NOT NULL,
  platform    TEXT,                       -- android | ios
  registeredAt TEXT DEFAULT (datetime('now')),
  bannedAt    TEXT DEFAULT NULL,
  FOREIGN KEY (userId) REFERENCES users(id)
);

-- ── Video Verification Sessions ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS verification_sessions (
  id              TEXT PRIMARY KEY,
  userId          TEXT NOT NULL,
  challenge       TEXT NOT NULL,          -- JSON: { movements, sentence }
  expiresAt       TEXT NOT NULL,
  status          TEXT DEFAULT 'pending', -- pending | passed | failed
  failReason      TEXT DEFAULT NULL,
  createdAt       TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (userId) REFERENCES users(id)
);

-- ── Memes ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS memes (
  id          TEXT PRIMARY KEY,
  uploadedBy  TEXT NOT NULL,
  r2Key       TEXT,
  mediaUrl    TEXT NOT NULL,
  caption     TEXT DEFAULT '',
  tags        TEXT DEFAULT '[]',          -- JSON array
  cityPack    TEXT DEFAULT NULL,
  sizeBytes   INTEGER DEFAULT 0,
  likes       INTEGER DEFAULT 0,
  dislikes    INTEGER DEFAULT 0,
  isActive    INTEGER DEFAULT 1,
  createdAt   TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (uploadedBy) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS user_meme_swipes (
  userId    TEXT NOT NULL,
  memeId    TEXT NOT NULL,
  direction TEXT NOT NULL,                -- like | dislike
  swipedAt  TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (userId, memeId)
);

-- ── Matches ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS matches (
  id        TEXT PRIMARY KEY,
  userA     TEXT NOT NULL,
  userB     TEXT NOT NULL,
  createdAt TEXT DEFAULT (datetime('now')),
  UNIQUE(userA, userB)
);

CREATE TABLE IF NOT EXISTS profile_likes (
  fromUser  TEXT NOT NULL,
  toUser    TEXT NOT NULL,
  likedAt   TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (fromUser, toUser)
);

-- ── Messages ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS messages (
  id          TEXT PRIMARY KEY,
  matchId     TEXT,
  hangoutId   TEXT,
  senderId    TEXT NOT NULL,
  content     TEXT NOT NULL,
  sentAt      TEXT DEFAULT (datetime('now'))
);

-- ── Hangout Activities ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS hangout_activities (
  id            TEXT PRIMARY KEY,
  hostId        TEXT NOT NULL,
  title         TEXT NOT NULL,
  description   TEXT DEFAULT '',
  category      TEXT NOT NULL,
  intent        TEXT DEFAULT 'social',    -- social | dating | friendship
  lat           REAL DEFAULT 0,
  lng           REAL DEFAULT 0,
  locationLabel TEXT DEFAULT '',
  date          TEXT NOT NULL,
  time          TEXT NOT NULL,
  capacity      INTEGER DEFAULT 4,
  spotsLeft     INTEGER DEFAULT 4,
  coverUrl      TEXT DEFAULT '',
  tags          TEXT DEFAULT '[]',
  bringAPlusOne INTEGER DEFAULT 0,
  tonightOnly   INTEGER DEFAULT 0,
  status        TEXT DEFAULT 'open',      -- open | full | cancelled | completed
  isFeatured    INTEGER DEFAULT 0,
  createdAt     TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (hostId) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS hangout_participants (
  hangoutId TEXT NOT NULL,
  userId    TEXT NOT NULL,
  joinedAt  TEXT DEFAULT (datetime('now')),
  status    TEXT DEFAULT 'joined',        -- joined | pending | declined
  PRIMARY KEY (hangoutId, userId)
);

CREATE TABLE IF NOT EXISTS hangout_invitations (
  id          TEXT PRIMARY KEY,
  hangoutId   TEXT NOT NULL,
  fromUser    TEXT NOT NULL,
  toUser      TEXT NOT NULL,
  status      TEXT DEFAULT 'pending',
  sentAt      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS saved_hangouts (
  userId    TEXT NOT NULL,
  hangoutId TEXT NOT NULL,
  savedAt   TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (userId, hangoutId)
);

-- ── Referrals ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS referrals (
  id              TEXT PRIMARY KEY,
  referrerId      TEXT NOT NULL,
  newUserId       TEXT NOT NULL,
  referralCode    TEXT NOT NULL,
  referrerBonus   INTEGER DEFAULT 2,      -- days of premium
  newUserBonus    INTEGER DEFAULT 1,
  grantedAt       TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (referrerId) REFERENCES users(id),
  FOREIGN KEY (newUserId) REFERENCES users(id)
);

-- ── Promo Coupons ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS promo_coupons (
  id              TEXT PRIMARY KEY,
  code            TEXT UNIQUE NOT NULL,
  premiumDays     INTEGER DEFAULT 7,
  maxRedemptions  INTEGER DEFAULT 1,
  redemptionCount INTEGER DEFAULT 0,
  assignedToUserId TEXT DEFAULT NULL,
  expiresAt       TEXT DEFAULT NULL,
  status          TEXT DEFAULT 'active',  -- active | exhausted | disabled
  createdBy       TEXT NOT NULL,
  createdAt       TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS coupon_redemptions (
  id          TEXT PRIMARY KEY,
  couponId    TEXT NOT NULL,
  userId      TEXT NOT NULL,
  deviceHash  TEXT NOT NULL,
  redeemedAt  TEXT DEFAULT (datetime('now')),
  UNIQUE(couponId, userId),
  UNIQUE(couponId, deviceHash)
);

-- ── Safe Check-In ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS safe_checkins (
  id            TEXT PRIMARY KEY,
  userId        TEXT NOT NULL,
  hangoutId     TEXT NOT NULL,
  guardianPhone TEXT NOT NULL,
  status        TEXT DEFAULT 'pending',   -- pending | confirmed | alerted
  scheduledAt   TEXT NOT NULL,
  createdAt     TEXT DEFAULT (datetime('now'))
);

-- ── Vibe Tags ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS vibe_tag_awards (
  id          TEXT PRIMARY KEY,
  fromUser    TEXT NOT NULL,
  toUser      TEXT NOT NULL,
  tag         TEXT NOT NULL,
  hangoutId   TEXT,
  awardedAt   TEXT DEFAULT (datetime('now'))
);

-- ── Safety ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS blocked_users (
  blockerId   TEXT NOT NULL,
  blockedId   TEXT NOT NULL,
  blockedAt   TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (blockerId, blockedId)
);

CREATE TABLE IF NOT EXISTS safety_reports (
  id          TEXT PRIMARY KEY,
  reporterId  TEXT NOT NULL,
  targetId    TEXT NOT NULL,
  targetType  TEXT DEFAULT 'user',        -- user | meme | hangout
  reason      TEXT NOT NULL,
  details     TEXT DEFAULT '',
  status      TEXT DEFAULT 'open',        -- open | reviewed | resolved | dismissed
  resolution  TEXT DEFAULT NULL,
  reviewedBy  TEXT DEFAULT NULL,
  createdAt   TEXT DEFAULT (datetime('now'))
);

-- ── Admin ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id          TEXT PRIMARY KEY,
  adminId     TEXT NOT NULL,
  action      TEXT NOT NULL,
  targetType  TEXT,
  targetId    TEXT,
  details     TEXT DEFAULT '{}',
  createdAt   TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS app_settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updatedAt TEXT DEFAULT (datetime('now'))
);

-- ── Default Settings ──────────────────────────────────────────────────────────
INSERT OR IGNORE INTO app_settings (key, value) VALUES
  ('maintenanceMode', 'false'),
  ('verificationRequired', 'false'),
  ('tonightFilterEnabled', 'true'),
  ('maxHangoutCapacity', '12'),
  ('referralReferrerDays', '2'),
  ('referralNewUserDays', '1'),
  ('couponDefaultDays', '7');

-- ── Indexes ───────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_users_referralCode ON users(referralCode);
CREATE INDEX IF NOT EXISTS idx_device_hash ON device_registrations(deviceHash);
CREATE INDEX IF NOT EXISTS idx_hangouts_date ON hangout_activities(date);
CREATE INDEX IF NOT EXISTS idx_hangouts_status ON hangout_activities(status);
CREATE INDEX IF NOT EXISTS idx_memes_active ON memes(isActive);
CREATE INDEX IF NOT EXISTS idx_reports_status ON safety_reports(status);
CREATE INDEX IF NOT EXISTS idx_coupons_code ON promo_coupons(code);
`;

// ─── Seed Data ────────────────────────────────────────────────────────────────
const SEED = `
INSERT OR IGNORE INTO users (id, name, age, gender, bio, lat, lng, interests, memeDna, isVerified, referralCode, role, premiumUntil) VALUES
  ('u1','Aanya Sharma',24,'female','Coffee addict & meme queen ☕',28.6139,77.2090,'["coffee","music","comedy"]','{"humor":0.9,"wholesome":0.6,"dark":0.1}',1,'LOVOON-AANY','user',NULL),
  ('u2','Rohan Mehta',26,'male','Hiking, photography, bad puns 📸',28.7041,77.1025,'["hiking","photography","gaming"]','{"humor":0.7,"relatable":0.8,"dark":0.2}',1,'LOVOON-ROHA','user',NULL),
  ('u3','Priya Nair',23,'female','Bookworm by day, dancer by night 💃',19.0760,72.8777,'["reading","dance","travel"]','{"wholesome":0.9,"humor":0.5}',1,'LOVOON-PRIY','user',NULL),
  ('u4','Kabir Singh',28,'male','Startup life + good vibes only 🚀',12.9716,77.5946,'["startup","tech","fitness"]','{"humor":0.6,"dark":0.3,"relatable":0.7}',1,'LOVOON-KABI','user',NULL),
  ('u5','Meera Joshi',25,'female','Plant mom & weekend chef 🌿',28.5355,77.3910,'["cooking","fitness","travel"]','{"wholesome":0.95,"humor":0.4}',1,'LOVOON-MEER','super_admin',NULL);

INSERT OR IGNORE INTO hangout_activities (id, hostId, title, description, category, intent, lat, lng, locationLabel, date, time, capacity, spotsLeft, tags, tonightOnly) VALUES
  ('h1','u1','Chai & Chit-Chat','Casual chai meetup at Connaught Place','Food & Drinks','social',28.6315,77.2167,'CP Central Lawn','2026-12-05','17:00',6,4,'["chai","lowkey"]',0),
  ('h2','u2','Golden Hour Hike','Sunset hike to Tughlaqabad Fort','Outdoor','social',28.5097,77.2581,'Tughlaqabad Fort','2026-12-07','15:30',8,5,'["hiking","fitness","outdoors"]',0),
  ('h3','u3','Open Mic Night','Creative writing & poetry jam','Arts & Culture','friendship',28.6448,77.2167,'LTG Auditorium','2026-12-10','19:00',20,14,'["creative","openmic"]',0),
  ('h4','u4','Startup Mixer','Network with other founders & makers','Networking','social',12.9716,77.5946,'91springboard Koramangala','2026-12-08','18:00',30,20,'["startup","tech"]',0),
  ('h5','u5','Brunch Roulette','Mystery location brunch — location revealed 1hr before','Food & Drinks','social',28.5355,77.3910,'TBA','2026-12-06','10:30',5,3,'["brunch","surprise"]',0);

INSERT OR IGNORE INTO memes (id, uploadedBy, mediaUrl, caption, tags, likes, dislikes) VALUES
  ('m1','u1','https://placehold.co/400x400/FAF8F5/F2483B?text=Meme1','When the chai hits different ☕','["relatable","daily"]',142,8),
  ('m2','u2','https://placehold.co/400x400/FAF8F5/141413?text=Meme2','POV: You just remembered the meeting','["work","relatable"]',89,12),
  ('m3','u3','https://placehold.co/400x400/CCF35A/141413?text=Meme3','Introvert starter pack','["wholesome","introvert"]',234,5),
  ('m4','u4','https://placehold.co/400x400/2563EB/FAF8F5?text=Meme4','Startup life in one picture','["startup","dark"]',78,19),
  ('m5','u5','https://placehold.co/400x400/FAF8F5/F2483B?text=Meme5','Plant moms know the vibe 🌿','["wholesome","plants"]',311,2);
`;

// ─── Database class ────────────────────────────────────────────────────────────
class LovoonDB {
  constructor() {
    this._db = null;
    this._SQL = null;
  }

  async init() {
    if (this._db) return this;

    this._SQL = await initSqlJs();

    // Load existing DB file or create fresh
    if (fs.existsSync(DB_PATH)) {
      const fileBuffer = fs.readFileSync(DB_PATH);
      this._db = new this._SQL.Database(fileBuffer);
    } else {
      fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
      this._db = new this._SQL.Database();
    }

    this._db.run(SCHEMA);
    this._db.run(SEED);
    this._persist();
    return this;
  }

  _persist() {
    const data = this._db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  }

  // ── Helpers ────────────────────────────────────────────────────────────────
  run(sql, params = []) {
    this._db.run(sql, params);
    this._persist();
  }

  get(sql, params = []) {
    const stmt = this._db.prepare(sql);
    stmt.bind(params);
    if (stmt.step()) {
      const row = stmt.getAsObject();
      stmt.free();
      return row;
    }
    stmt.free();
    return null;
  }

  all(sql, params = []) {
    const stmt = this._db.prepare(sql);
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows;
  }

  genId() {
    return crypto.randomUUID();
  }

  // Parse JSON fields that are stored as strings
  parseUser(u) {
    if (!u) return null;
    return {
      ...u,
      interests: this._parse(u.interests, []),
      memeDna: this._parse(u.memeDna, {}),
      vibeTags: this._parse(u.vibeTags, []),
      isVerified: Boolean(u.isVerified),
      isCompanion: Boolean(u.isCompanion),
      isSuspended: Boolean(u.isSuspended),
      bringAPlusOne: Boolean(u.bringAPlusOne),
    };
  }

  parseHangout(h) {
    if (!h) return null;
    return {
      ...h,
      tags: this._parse(h.tags, []),
      bringAPlusOne: Boolean(h.bringAPlusOne),
      tonightOnly: Boolean(h.tonightOnly),
      isFeatured: Boolean(h.isFeatured),
      capacity: Number(h.capacity),
      spotsLeft: Number(h.spotsLeft),
    };
  }

  parseMeme(m) {
    if (!m) return null;
    return {
      ...m,
      tags: this._parse(m.tags, []),
      isActive: Boolean(m.isActive),
      likes: Number(m.likes),
      dislikes: Number(m.dislikes),
      sizeBytes: Number(m.sizeBytes),
    };
  }

  _parse(val, fallback) {
    try { return JSON.parse(val); } catch { return fallback; }
  }

  // ── Premium helpers ────────────────────────────────────────────────────────
  addPremiumDays(userId, days) {
    const user = this.get('SELECT premiumUntil FROM users WHERE id = ?', [userId]);
    const base = user?.premiumUntil ? new Date(user.premiumUntil) : new Date();
    if (base < new Date()) base.setTime(Date.now());
    base.setDate(base.getDate() + days);
    this.run('UPDATE users SET premiumUntil = ? WHERE id = ?', [base.toISOString(), userId]);
    return base.toISOString();
  }

  isPremium(userId) {
    const user = this.get('SELECT premiumUntil FROM users WHERE id = ?', [userId]);
    if (!user?.premiumUntil) return false;
    return new Date(user.premiumUntil) > new Date();
  }
}

// Singleton
let _instance = null;
async function getDB() {
  if (!_instance) {
    _instance = new LovoonDB();
    await _instance.init();
  }
  return _instance;
}

module.exports = { LovoonDB, getDB };
