const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');

const LOCAL_UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

function isR2Configured() {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    process.env.R2_BUCKET_NAME
  );
}

function getR2Client() {
  return new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY
    }
  });
}

/**
 * Stores compressed media (WebP memes, avatars, hangout covers, voice clips)
 * in Cloudflare R2 when configured, or falls back to local /uploads for dev/testing.
 */
async function uploadMedia({ buffer, mimeType = 'image/webp', folder = 'memes', extension = 'webp' }) {
  const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 12);
  const key = `${folder}/${Date.now()}_${hash}.${extension}`;

  if (isR2Configured()) {
    const client = getR2Client();
    await client.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Key: key,
        Body: buffer,
        ContentType: mimeType,
        CacheControl: 'public, max-age=31536000, immutable'
      })
    );
    const baseUrl = (process.env.R2_PUBLIC_URL || `https://${process.env.R2_BUCKET_NAME}.r2.dev`).replace(/\/$/, '');
    return {
      provider: 'cloudflare_r2',
      r2Key: key,
      mediaUrl: `${baseUrl}/${key}`,
      sizeBytes: buffer.length,
      mimeType
    };
  }

  // Local fallback for offline/dev testing
  const targetDir = path.join(LOCAL_UPLOADS_DIR, folder);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  const filename = path.basename(key);
  fs.writeFileSync(path.join(targetDir, filename), buffer);

  return {
    provider: 'local_fallback',
    r2Key: key,
    mediaUrl: `/uploads/${folder}/${filename}`,
    sizeBytes: buffer.length,
    mimeType
  };
}

async function deleteMedia(r2Key) {
  if (!r2Key) return;
  if (isR2Configured()) {
    const client = getR2Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Key: r2Key
      })
    );
    return;
  }
  const localPath = path.join(LOCAL_UPLOADS_DIR, r2Key);
  if (fs.existsSync(localPath)) {
    fs.unlinkSync(localPath);
  }
}

module.exports = {
  isR2Configured,
  uploadMedia,
  deleteMedia,
  LOCAL_UPLOADS_DIR
};
