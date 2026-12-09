import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const KEY_PATH = path.join(__dirname, '.encryption_key');
const ENC_MAGIC = Buffer.from('CHMSUENC1'); // 9-byte header for AES-256-GCM encrypted files

function getMasterKey() {
  if (process.env.CHMSU_MASTER_KEY) {
    return crypto.createHash('sha256').update(process.env.CHMSU_MASTER_KEY).digest();
  }
  if (fs.existsSync(KEY_PATH)) {
    const hex = fs.readFileSync(KEY_PATH, 'utf8').trim();
    if (hex.length === 64) return Buffer.from(hex, 'hex');
  }
  const generated = crypto.randomBytes(32);
  fs.writeFileSync(KEY_PATH, generated.toString('hex'), { mode: 0o600 });
  return generated;
}

const MASTER_KEY = getMasterKey();

// Password hashing with per-user random salt (scrypt)
export function hashPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plainPassword), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(plainPassword, storedPassword) {
  if (!storedPassword) return false;
  if (storedPassword.startsWith('scrypt$')) {
    const parts = storedPassword.split('$');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    const derived = crypto.scryptSync(String(plainPassword), salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }
  return plainPassword === storedPassword;
}

// Signed HMAC-SHA256 session tokens
export function signSessionToken(payload, ttlSeconds = 60 * 60 * 12) {
  const data = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds
  };
  const encoded = Buffer.from(JSON.stringify(data)).toString('base64url');
  const sig = crypto.createHmac('sha256', MASTER_KEY).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', MASTER_KEY).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

// AES-256-GCM file encryption / decryption at rest
export function encryptBuffer(plainBuffer) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', MASTER_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([ENC_MAGIC, iv, tag, encrypted]);
}

export function decryptBuffer(fileBuffer) {
  if (!fileBuffer || fileBuffer.length < ENC_MAGIC.length + 28) return fileBuffer;
  if (!fileBuffer.subarray(0, ENC_MAGIC.length).equals(ENC_MAGIC)) {
    return fileBuffer; // Legacy unencrypted file
  }
  const offset = ENC_MAGIC.length;
  const iv = fileBuffer.subarray(offset, offset + 12);
  const tag = fileBuffer.subarray(offset + 12, offset + 28);
  const ciphertext = fileBuffer.subarray(offset + 28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', MASTER_KEY, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function encryptFileInPlace(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  const plain = fs.readFileSync(filePath);
  const sha256 = crypto.createHash('sha256').update(plain).digest('hex');
  if (!plain.subarray(0, ENC_MAGIC.length).equals(ENC_MAGIC)) {
    fs.writeFileSync(filePath, encryptBuffer(plain));
  }
  return sha256;
}

export function readDecryptedFile(filePath) {
  const raw = fs.readFileSync(filePath);
  return decryptBuffer(raw);
}
