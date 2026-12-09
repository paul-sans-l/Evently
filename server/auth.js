import crypto from 'node:crypto';

const QR_SECRET = process.env.EVENTLY_QR_SECRET || 'evently-local-qr-signing-secret-v1';
export const SESSION_COOKIE_NAME = 'evently_session';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function generateCode(prefix) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return `${prefix}-${out.slice(0, 4)}-${out.slice(4)}`;
}

export function signQrPayload(ticketCode, eventId) {
  const data = `EVT1:${eventId}:${ticketCode}`;
  const sig = crypto
    .createHmac('sha256', QR_SECRET)
    .update(data)
    .digest('hex')
    .slice(0, 16)
    .toUpperCase();
  return `${data}:${sig}`;
}

export function verifyQrPayload(input) {
  const trimmed = String(input || '').trim();
  if (!trimmed) return { valid: false, reason: 'Empty QR code' };

  // Support either full signed QR payload (EVT1:<eventId>:<ticketCode>:<sig>) or raw ticket code (EVT-XXXX-XXXX)
  if (trimmed.startsWith('EVT1:')) {
    const parts = trimmed.split(':');
    if (parts.length !== 4) {
      return { valid: false, reason: 'Malformed QR payload' };
    }
    const [, eventIdStr, ticketCode, sig] = parts;
    const expected = signQrPayload(ticketCode, eventIdStr);
    const expectedSig = expected.split(':')[3];
    if (sig.toUpperCase() !== expectedSig) {
      return { valid: false, reason: 'Invalid QR signature' };
    }
    return { valid: true, ticketCode, eventId: Number(eventIdStr), signed: true };
  }

  // Raw ticket code lookup fallback (manual entry at gate)
  return { valid: true, ticketCode: trimmed.toUpperCase(), eventId: null, signed: false };
}

export function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    cookies[key] = val;
  }
  return cookies;
}

export function getAuthUser(db, req) {
  const cookies = parseCookies(req.headers.cookie);
  const authHeader = req.headers.authorization;
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const token = bearer || cookies[SESSION_COOKIE_NAME];
  if (!token) return null;

  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.organizer_name, u.organizer_bio,
              u.organizer_website, u.organizer_verified, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token);

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    organizerName: row.organizer_name,
    organizerBio: row.organizer_bio,
    organizerWebsite: row.organizer_website,
    organizerVerified: Boolean(row.organizer_verified),
    createdAt: row.created_at,
  };
}
