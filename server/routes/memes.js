/**
 * routes/memes.js — SQLite v2
 * GET  /api/memes           — meme feed (unswiped first)
 * POST /api/memes/:id/swipe — like | dislike
 * POST /api/memes/upload    — upload a meme (multer → compress → R2 / local)
 */
const express = require('express');
const multer = require('multer');
const { uploadMedia } = require('../services/mediaStorage');

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB max
  fileFilter(req, file, cb) {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files allowed'));
  },
});

module.exports = function createMemesRouter(db) {
  const router = express.Router();

  // GET /api/memes
  router.get('/', (req, res) => {
    const swiped = db.all(
      'SELECT memeId FROM user_meme_swipes WHERE userId = ?',
      [req.userId]
    ).map(r => r.memeId);

    const swipedSet = new Set(swiped);

    const allMemes = db.all(
      'SELECT m.*, u.name as uploaderName FROM memes m JOIN users u ON u.id = m.uploadedBy WHERE m.isActive = 1 ORDER BY m.createdAt DESC LIMIT 100'
    ).map(m => db.parseMeme(m));

    const unswiped = allMemes.filter(m => !swipedSet.has(m.id));

    res.json({
      memes: unswiped.length > 0 ? unswiped : allMemes,
      unswipedCount: unswiped.length,
      totalCount: allMemes.length,
    });
  });

  // POST /api/memes/:id/swipe  { direction: 'like' | 'dislike' }
  router.post('/:id/swipe', (req, res) => {
    const { direction } = req.body;
    if (!['like', 'dislike'].includes(direction)) {
      return res.status(400).json({ error: "direction must be 'like' or 'dislike'" });
    }

    const meme = db.get('SELECT id, tags FROM memes WHERE id = ?', [req.params.id]);
    if (!meme) return res.status(404).json({ error: 'Meme not found' });

    // Upsert swipe record
    db.run(
      `INSERT INTO user_meme_swipes (userId, memeId, direction)
       VALUES (?, ?, ?)
       ON CONFLICT(userId, memeId) DO UPDATE SET direction = excluded.direction, swipedAt = datetime('now')`,
      [req.userId, req.params.id, direction]
    );

    // Update like/dislike count
    if (direction === 'like') {
      db.run('UPDATE memes SET likes = likes + 1 WHERE id = ?', [req.params.id]);
    } else {
      db.run('UPDATE memes SET dislikes = dislikes + 1 WHERE id = ?', [req.params.id]);
    }

    // Update user Meme DNA
    const user = db.get('SELECT memeDna FROM users WHERE id = ?', [req.userId]);
    const dna = user ? JSON.parse(user.memeDna || '{}') : {};
    const tags = JSON.parse(meme.tags || '[]');
    const delta = direction === 'like' ? 3 : -2;
    tags.forEach(tag => {
      const current = dna[tag] ?? 50;
      dna[tag] = Math.max(10, Math.min(99, current + delta));
    });
    db.run('UPDATE users SET memeDna = ? WHERE id = ?', [JSON.stringify(dna), req.userId]);

    res.json({ success: true, memeDna: dna });
  });

  // POST /api/memes/upload  multipart: file + caption + tags[]
  router.post('/upload', upload.single('file'), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No image file provided' });

    const { caption = '', tags = '[]', cityPack = null } = req.body;
    let parsedTags = [];
    try { parsedTags = JSON.parse(tags); } catch { parsedTags = []; }

    try {
      const result = await uploadMedia({
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
        folder: 'memes',
        extension: req.file.originalname.split('.').pop() || 'jpg',
      });

      const id = db.genId();
      db.run(
        `INSERT INTO memes (id, uploadedBy, r2Key, mediaUrl, caption, tags, cityPack, sizeBytes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, req.userId, result.key || null, result.url, caption.slice(0, 200), JSON.stringify(parsedTags), cityPack, req.file.size]
      );

      const meme = db.get('SELECT * FROM memes WHERE id = ?', [id]);
      res.status(201).json({ meme: db.parseMeme(meme) });
    } catch (err) {
      res.status(500).json({ error: 'Upload failed', detail: err.message });
    }
  });

  return router;
};
