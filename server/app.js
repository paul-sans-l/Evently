import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { withImmediateTransaction } from './db.js';
import {
  SESSION_COOKIE_NAME,
  generateCode,
  generateSessionToken,
  getAuthUser,
  hashPassword,
  signQrPayload,
  verifyPassword,
  verifyQrPayload,
} from './auth.js';

const CATEGORIES = ['concerts', 'festivals', 'conferences', 'exhibitions', 'sports', 'other'];

function slugify(text) {
  return (
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'event'
  );
}

class HttpError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 14 * 24 * 60 * 60 * 1000,
  });
}

function formatEventRow(db, row) {
  if (!row) return null;
  const tiers = db
    .prepare(
      `SELECT id, event_id, name, description, price_cents, total_quantity, remaining_quantity, sales_paused, sort_order
       FROM ticket_tiers WHERE event_id = ? ORDER BY sort_order ASC, id ASC`
    )
    .all(row.id)
    .map((t) => ({
      id: t.id,
      eventId: t.event_id,
      name: t.name,
      description: t.description,
      priceCents: t.price_cents,
      totalQuantity: t.total_quantity,
      remainingQuantity: t.remaining_quantity,
      salesPaused: Boolean(t.sales_paused),
    }));

  const images = db
    .prepare(
      `SELECT id, image_url, caption, sort_order FROM event_images WHERE event_id = ? ORDER BY sort_order ASC, id ASC`
    )
    .all(row.id)
    .map((img) => ({
      id: img.id,
      url: img.image_url,
      caption: img.caption,
    }));

  const activeTiers = tiers.filter((t) => !t.salesPaused);
  const prices = (activeTiers.length ? activeTiers : tiers).map((t) => t.priceCents);
  const minPriceCents = prices.length ? Math.min(...prices) : 0;
  const maxPriceCents = prices.length ? Math.max(...prices) : 0;
  const totalRemaining = tiers.reduce((acc, t) => acc + (t.salesPaused ? 0 : t.remainingQuantity), 0);
  const totalCapacity = tiers.reduce((acc, t) => acc + t.totalQuantity, 0);

  let highlights = [];
  try {
    highlights = JSON.parse(row.highlights_json || '[]');
  } catch {
    highlights = [];
  }

  return {
    id: row.id,
    slug: row.slug,
    organizerId: row.organizer_id,
    organizerName: row.organizer_name || row.user_name,
    organizerBio: row.organizer_bio || '',
    organizerWebsite: row.organizer_website || '',
    organizerVerified: Boolean(row.organizer_verified),
    title: row.title,
    subtitle: row.subtitle,
    description: row.description,
    category: row.category,
    venueName: row.venue_name,
    address: row.address,
    city: row.city,
    country: row.country,
    startDate: row.start_date,
    endDate: row.end_date,
    coverImage: row.cover_image,
    isFeatured: Boolean(row.is_featured),
    allowCancellation: Boolean(row.allow_cancellation),
    cancellationDeadlineHours: row.cancellation_deadline_hours,
    status: row.status,
    highlights,
    tiers,
    images: images.length ? images : [{ id: 0, url: row.cover_image, caption: row.title }],
    minPriceCents,
    maxPriceCents,
    totalRemaining,
    totalCapacity,
    ticketsSold: Math.max(0, totalCapacity - tiers.reduce((acc, t) => acc + t.remainingQuantity, 0)),
    createdAt: row.created_at,
  };
}

function getCancellationStatus(booking, event, tickets) {
  if (booking.status === 'cancelled') {
    return { canCancel: false, reason: 'This booking is already cancelled.' };
  }
  if (!event.allow_cancellation) {
    return { canCancel: false, reason: 'This event has a non-refundable ticket policy.' };
  }
  if (tickets.some((t) => t.status === 'checked_in')) {
    return { canCancel: false, reason: 'Cannot cancel after a ticket has been checked in.' };
  }
  const startMs = new Date(event.start_date).getTime();
  const cutoffMs = startMs - (event.cancellation_deadline_hours || 0) * 3600 * 1000;
  if (Date.now() > startMs) {
    return { canCancel: false, reason: 'Event has already started or ended.' };
  }
  if (Date.now() > cutoffMs) {
    return {
      canCancel: false,
      reason: `Cancellations closed ${event.cancellation_deadline_hours}h before the event.`,
    };
  }
  return { canCancel: true, reason: null };
}

async function attachQrToTickets(tickets) {
  return Promise.all(
    tickets.map(async (t) => {
      const qrDataUrl = await QRCode.toDataURL(t.qrPayload, {
        width: 240,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      return { ...t, qrDataUrl };
    })
  );
}

export function createApp({ db, uploadsDir, distDir }) {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  const eventUploadsDir = path.join(uploadsDir, 'events');
  fs.mkdirSync(eventUploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir));

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, eventUploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
      const safeExt = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext) ? ext : '.png';
      cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`);
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (file.mimetype?.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new HttpError(400, 'Only image files (PNG, JPG, WebP, SVG, GIF) are allowed.'));
      }
    },
  });

  // Attach user to req if logged in
  app.use((req, _res, next) => {
    req.user = getAuthUser(db, req);
    next();
  });

  function requireAuth(req, _res, next) {
    if (!req.user) return next(new HttpError(401, 'Please sign in to continue.'));
    next();
  }

  function requireOrganizer(req, _res, next) {
    if (!req.user) return next(new HttpError(401, 'Please sign in to continue.'));
    if (req.user.role !== 'organizer') {
      return next(new HttpError(403, 'Organizer account required for this action.'));
    }
    next();
  }

  // --- HEALTH ---
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, time: new Date().toISOString() });
  });

  // --- AUTH ---
  app.get('/api/auth/me', (req, res) => {
    res.json({ user: req.user });
  });

  app.post('/api/auth/register', (req, res, next) => {
    try {
      const { name, email, password, role = 'attendee', organizerName, organizerBio, organizerWebsite } = req.body || {};
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanName = String(name || '').trim();

      if (!cleanName || cleanName.length < 2) throw new HttpError(400, 'Please enter your full name.');
      if (!cleanEmail || !cleanEmail.includes('@')) throw new HttpError(400, 'Please enter a valid email address.');
      if (!password || String(password).length < 6) {
        throw new HttpError(400, 'Password must be at least 6 characters.');
      }

      const finalRole = role === 'organizer' ? 'organizer' : 'attendee';
      if (finalRole === 'organizer' && !String(organizerName || '').trim()) {
        throw new HttpError(400, 'Please enter an organizer or brand name.');
      }

      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
      if (existing) throw new HttpError(409, 'An account with this email already exists.');

      const passHash = hashPassword(String(password));
      const token = generateSessionToken();
      const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

      const userId = withImmediateTransaction(db, () => {
        const resInsert = db
          .prepare(
            `INSERT INTO users (name, email, password_hash, role, organizer_name, organizer_bio, organizer_website, organizer_verified)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            cleanName,
            cleanEmail,
            passHash,
            finalRole,
            finalRole === 'organizer' ? String(organizerName).trim() : null,
            finalRole === 'organizer' ? String(organizerBio || '').trim() : null,
            finalRole === 'organizer' ? String(organizerWebsite || '').trim() : null,
            finalRole === 'organizer' ? 1 : 0
          );
        const uid = Number(resInsert.lastInsertRowid);
        db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, uid, expiresAt);
        return uid;
      });

      setSessionCookie(res, token);
      const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
      res.status(201).json({
        token,
        user: {
          id: userRow.id,
          name: userRow.name,
          email: userRow.email,
          role: userRow.role,
          organizerName: userRow.organizer_name,
          organizerBio: userRow.organizer_bio,
          organizerWebsite: userRow.organizer_website,
          organizerVerified: Boolean(userRow.organizer_verified),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/login', (req, res, next) => {
    try {
      const { email, password } = req.body || {};
      const cleanEmail = String(email || '').trim().toLowerCase();
      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
      if (!user || !verifyPassword(String(password || ''), user.password_hash)) {
        throw new HttpError(401, 'Invalid email or password.');
      }

      const token = generateSessionToken();
      const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, user.id, expiresAt);

      setSessionCookie(res, token);
      res.json({
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          organizerName: user.organizer_name,
          organizerBio: user.organizer_bio,
          organizerWebsite: user.organizer_website,
          organizerVerified: Boolean(user.organizer_verified),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    const cookieHeader = req.headers.cookie || '';
    const match = cookieHeader.match(new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`));
    if (match) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(decodeURIComponent(match[1]));
    }
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.json({ ok: true });
  });

  app.post('/api/auth/upgrade-organizer', requireAuth, (req, res, next) => {
    try {
      const { organizerName, organizerBio = '', organizerWebsite = '' } = req.body || {};
      const cleanOrgName = String(organizerName || '').trim();
      if (!cleanOrgName || cleanOrgName.length < 2) {
        throw new HttpError(400, 'Please provide your organization or brand name.');
      }
      db.prepare(
        `UPDATE users
         SET role = 'organizer', organizer_name = ?, organizer_bio = ?, organizer_website = ?, organizer_verified = 1
         WHERE id = ?`
      ).run(cleanOrgName, String(organizerBio).trim(), String(organizerWebsite).trim(), req.user.id);

      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
      res.json({
        user: {
          id: updated.id,
          name: updated.name,
          email: updated.email,
          role: updated.role,
          organizerName: updated.organizer_name,
          organizerBio: updated.organizer_bio,
          organizerWebsite: updated.organizer_website,
          organizerVerified: Boolean(updated.organizer_verified),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // --- EVENTS DISCOVERY ---
  app.get('/api/events', (req, res, next) => {
    try {
      const {
        q = '',
        category = 'all',
        location = '',
        datePreset = 'upcoming',
        dateFrom = '',
        dateTo = '',
        pricePreset = 'all',
        minPrice = '',
        maxPrice = '',
        sort = 'soonest',
      } = req.query;

      const rows = db
        .prepare(
          `SELECT e.*, u.name AS user_name, u.organizer_name, u.organizer_bio, u.organizer_website, u.organizer_verified
           FROM events e
           JOIN users u ON u.id = e.organizer_id
           WHERE e.status = 'published'`
        )
        .all();

      const allFormatted = rows.map((r) => formatEventRow(db, r));
      const now = new Date();
      const startOfToday = new Date(now);
      startOfToday.setHours(0, 0, 0, 0);

      const cities = [...new Set(allFormatted.map((e) => e.city))].sort();
      const categoryCounts = {};
      for (const cat of CATEGORIES) {
        categoryCounts[cat] = allFormatted.filter(
          (e) => e.category === cat && new Date(e.endDate) >= startOfToday
        ).length;
      }

      let filtered = allFormatted;

      // Keyword search
      const query = String(q).trim().toLowerCase();
      if (query) {
        filtered = filtered.filter((e) =>
          [e.title, e.subtitle, e.description, e.venueName, e.city, e.organizerName, e.category]
            .join(' ')
            .toLowerCase()
            .includes(query)
        );
      }

      // Category
      if (category && category !== 'all') {
        filtered = filtered.filter((e) => e.category === category);
      }

      // Location
      const loc = String(location).trim().toLowerCase();
      if (loc && loc !== 'all') {
        filtered = filtered.filter(
          (e) => e.city.toLowerCase().includes(loc) || e.venueName.toLowerCase().includes(loc)
        );
      }

      // Date filtering
      if (dateFrom) {
        const fromMs = new Date(dateFrom).getTime();
        if (!Number.isNaN(fromMs)) {
          filtered = filtered.filter((e) => new Date(e.startDate).getTime() >= fromMs);
        }
      }
      if (dateTo) {
        const toDate = new Date(dateTo);
        toDate.setHours(23, 59, 59, 999);
        if (!Number.isNaN(toDate.getTime())) {
          filtered = filtered.filter((e) => new Date(e.startDate).getTime() <= toDate.getTime());
        }
      }

      if (!dateFrom && !dateTo) {
        if (datePreset === 'upcoming') {
          filtered = filtered.filter((e) => new Date(e.endDate).getTime() >= startOfToday.getTime());
        } else if (datePreset === 'today') {
          const endOfToday = new Date(startOfToday);
          endOfToday.setHours(23, 59, 59, 999);
          filtered = filtered.filter((e) => {
            const s = new Date(e.startDate).getTime();
            return s >= startOfToday.getTime() && s <= endOfToday.getTime();
          });
        } else if (datePreset === 'weekend') {
          const day = startOfToday.getDay(); // 0=Sun..6=Sat
          const daysUntilFri = day <= 5 ? 5 - day : 6;
          const fri = new Date(startOfToday);
          fri.setDate(startOfToday.getDate() + (day === 0 || day === 6 ? 0 : daysUntilFri));
          const sunEnd = new Date(fri);
          const offsetToSun = day === 0 ? 0 : day === 6 ? 1 : 2;
          sunEnd.setDate(fri.getDate() + offsetToSun);
          sunEnd.setHours(23, 59, 59, 999);
          filtered = filtered.filter((e) => {
            const s = new Date(e.startDate).getTime();
            return s >= fri.getTime() && s <= sunEnd.getTime();
          });
        } else if (datePreset === 'month') {
          const monthEnd = new Date(startOfToday);
          monthEnd.setDate(startOfToday.getDate() + 30);
          monthEnd.setHours(23, 59, 59, 999);
          filtered = filtered.filter((e) => {
            const s = new Date(e.startDate).getTime();
            return s >= startOfToday.getTime() && s <= monthEnd.getTime();
          });
        } else if (datePreset === 'past') {
          filtered = filtered.filter((e) => new Date(e.endDate).getTime() < startOfToday.getTime());
        }
      }

      // Price filtering (based on event's lowest ticket price)
      if (pricePreset === 'free') {
        filtered = filtered.filter((e) => e.minPriceCents === 0);
      } else if (pricePreset === 'under25') {
        filtered = filtered.filter((e) => e.minPriceCents > 0 && e.minPriceCents <= 2500);
      } else if (pricePreset === '25to75') {
        filtered = filtered.filter((e) => e.minPriceCents >= 2500 && e.minPriceCents <= 7500);
      } else if (pricePreset === 'over75') {
        filtered = filtered.filter((e) => e.minPriceCents > 7500);
      }

      if (minPrice !== '') {
        const minCents = Number(minPrice) * 100;
        if (!Number.isNaN(minCents)) filtered = filtered.filter((e) => e.minPriceCents >= minCents);
      }
      if (maxPrice !== '') {
        const maxCents = Number(maxPrice) * 100;
        if (!Number.isNaN(maxCents)) filtered = filtered.filter((e) => e.minPriceCents <= maxCents);
      }

      // Sorting
      if (sort === 'price_asc') {
        filtered.sort((a, b) => a.minPriceCents - b.minPriceCents);
      } else if (sort === 'price_desc') {
        filtered.sort((a, b) => b.minPriceCents - a.minPriceCents);
      } else if (sort === 'popular') {
        filtered.sort((a, b) => b.ticketsSold - a.ticketsSold);
      } else {
        filtered.sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
      }

      res.json({
        events: filtered,
        facets: { cities, categoryCounts },
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/events/:idOrSlug', (req, res, next) => {
    try {
      const param = req.params.idOrSlug;
      const isNumeric = /^\d+$/.test(param);
      const row = db
        .prepare(
          `SELECT e.*, u.name AS user_name, u.organizer_name, u.organizer_bio, u.organizer_website, u.organizer_verified
           FROM events e
           JOIN users u ON u.id = e.organizer_id
           WHERE ${isNumeric ? 'e.id = ?' : 'e.slug = ?'}`
        )
        .get(isNumeric ? Number(param) : param);

      if (!row) throw new HttpError(404, 'Event not found.');
      if (row.status === 'draft' && (!req.user || req.user.id !== row.organizer_id)) {
        throw new HttpError(404, 'Event not found.');
      }

      const event = formatEventRow(db, row);
      const otherRows = db
        .prepare(
          `SELECT e.*, u.name AS user_name, u.organizer_name, u.organizer_bio, u.organizer_website, u.organizer_verified
           FROM events e
           JOIN users u ON u.id = e.organizer_id
           WHERE e.organizer_id = ? AND e.id != ? AND e.status = 'published'
           ORDER BY e.start_date ASC LIMIT 3`
        )
        .all(row.organizer_id, row.id);

      res.json({
        event,
        organizerEvents: otherRows.map((r) => formatEventRow(db, r)),
      });
    } catch (err) {
      next(err);
    }
  });

  // --- BOOKINGS (ATOMIC & CONCURRENCY-SAFE) ---
  app.post('/api/bookings', requireAuth, async (req, res, next) => {
    try {
      const { eventId, items, attendeeName, attendeeEmail, holderNames = [] } = req.body || {};
      const cleanName = String(attendeeName || req.user.name || '').trim();
      const cleanEmail = String(attendeeEmail || req.user.email || '').trim();

      if (!eventId) throw new HttpError(400, 'eventId is required.');
      if (!Array.isArray(items) || items.length === 0) {
        throw new HttpError(400, 'Select at least one ticket to book.');
      }
      if (!cleanName || !cleanEmail) {
        throw new HttpError(400, 'Attendee name and email are required.');
      }

      // Normalize and validate items (combine duplicate tierIds if any)
      const grouped = new Map();
      for (const item of items) {
        const tierId = Number(item.tierId);
        const qty = Number(item.quantity);
        if (!Number.isInteger(tierId) || tierId <= 0) throw new HttpError(400, 'Invalid ticket tier.');
        if (!Number.isInteger(qty) || qty <= 0 || qty > 20) {
          throw new HttpError(400, 'Quantity per tier must be between 1 and 20.');
        }
        grouped.set(tierId, (grouped.get(tierId) || 0) + qty);
      }

      const bookingResult = withImmediateTransaction(db, () => {
        const event = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(eventId));
        if (!event || event.status !== 'published') {
          throw new HttpError(404, 'Event is not available for booking.');
        }
        if (new Date(event.end_date).getTime() < Date.now()) {
          throw new HttpError(400, 'This event has already ended.');
        }

        let totalCents = 0;
        const purchasedLines = [];

        // Deterministic sort order by tierId to avoid any lock ordering issues
        const sortedEntries = [...grouped.entries()].sort((a, b) => a[0] - b[0]);

        for (const [tierId, qty] of sortedEntries) {
          const tier = db
            .prepare('SELECT * FROM ticket_tiers WHERE id = ? AND event_id = ?')
            .get(tierId, event.id);
          if (!tier) {
            throw new HttpError(404, `Ticket tier #${tierId} does not belong to this event.`);
          }
          if (tier.sales_paused) {
            throw new HttpError(409, `Sales for "${tier.name}" are currently paused by the organizer.`);
          }

          // Atomic conditional decrement inside BEGIN IMMEDIATE transaction
          const updateRes = db
            .prepare(
              `UPDATE ticket_tiers
               SET remaining_quantity = remaining_quantity - ?
               WHERE id = ? AND event_id = ? AND sales_paused = 0 AND remaining_quantity >= ?`
            )
            .run(qty, tierId, event.id, qty);

          if (updateRes.changes !== 1) {
            const latest = db.prepare('SELECT remaining_quantity, name FROM ticket_tiers WHERE id = ?').get(tierId);
            const rem = latest ? latest.remaining_quantity : 0;
            throw new HttpError(
              409,
              rem === 0
                ? `"${tier.name}" is sold out.`
                : `Only ${rem} ticket(s) remaining for "${tier.name}".`
            );
          }

          totalCents += tier.price_cents * qty;
          purchasedLines.push({ tier, qty });
        }

        const bookingCode = generateCode('EVB');
        const bookingInsert = db
          .prepare(
            `INSERT INTO bookings (booking_code, user_id, event_id, status, total_cents, attendee_name, attendee_email)
             VALUES (?, ?, ?, 'confirmed', ?, ?, ?)`
          )
          .run(bookingCode, req.user.id, event.id, totalCents, cleanName, cleanEmail);

        const bookingId = Number(bookingInsert.lastInsertRowid);
        const insertTicket = db.prepare(
          `INSERT INTO tickets (booking_id, event_id, ticket_tier_id, user_id, ticket_code, qr_payload, holder_name, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'valid')`
        );

        const createdTickets = [];
        let holderCursor = 0;
        for (const { tier, qty } of purchasedLines) {
          for (let i = 0; i < qty; i++) {
            const ticketCode = generateCode('EVT');
            const qrPayload = signQrPayload(ticketCode, event.id);
            const holderName = String(holderNames[holderCursor] || cleanName).trim() || cleanName;
            holderCursor++;

            const tRes = insertTicket.run(
              bookingId,
              event.id,
              tier.id,
              req.user.id,
              ticketCode,
              qrPayload,
              holderName
            );
            createdTickets.push({
              id: Number(tRes.lastInsertRowid),
              bookingId,
              eventId: event.id,
              ticketTierId: tier.id,
              tierName: tier.name,
              priceCents: tier.price_cents,
              ticketCode,
              qrPayload,
              holderName,
              status: 'valid',
              checkedInAt: null,
            });
          }
        }

        const bookingRow = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
        return { bookingRow, event, createdTickets };
      });

      const ticketsWithQr = await attachQrToTickets(bookingResult.createdTickets);
      res.status(201).json({
        booking: {
          id: bookingResult.bookingRow.id,
          bookingCode: bookingResult.bookingRow.booking_code,
          status: bookingResult.bookingRow.status,
          totalCents: bookingResult.bookingRow.total_cents,
          attendeeName: bookingResult.bookingRow.attendee_name,
          attendeeEmail: bookingResult.bookingRow.attendee_email,
          confirmationSentAt: bookingResult.bookingRow.confirmation_sent_at,
          createdAt: bookingResult.bookingRow.created_at,
          event: {
            id: bookingResult.event.id,
            slug: bookingResult.event.slug,
            title: bookingResult.event.title,
            venueName: bookingResult.event.venue_name,
            address: bookingResult.event.address,
            city: bookingResult.event.city,
            startDate: bookingResult.event.start_date,
            endDate: bookingResult.event.end_date,
            coverImage: bookingResult.event.cover_image,
            allowCancellation: Boolean(bookingResult.event.allow_cancellation),
            cancellationDeadlineHours: bookingResult.event.cancellation_deadline_hours,
          },
          tickets: ticketsWithQr,
        },
        confirmationMessage: `Confirmation receipt & QR passes issued for ${bookingResult.bookingRow.attendee_email}`,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/bookings', requireAuth, async (req, res, next) => {
    try {
      const rows = db
        .prepare(
          `SELECT b.*, e.slug, e.title AS event_title, e.category, e.venue_name, e.address, e.city,
                  e.start_date, e.end_date, e.cover_image, e.allow_cancellation, e.cancellation_deadline_hours
           FROM bookings b
           JOIN events e ON e.id = b.event_id
           WHERE b.user_id = ?
           ORDER BY b.created_at DESC, b.id DESC`
        )
        .all(req.user.id);

      const nowMs = Date.now();
      const bookings = await Promise.all(
        rows.map(async (b) => {
          const rawTickets = db
            .prepare(
              `SELECT t.*, tt.name AS tier_name, tt.price_cents
               FROM tickets t
               JOIN ticket_tiers tt ON tt.id = t.ticket_tier_id
               WHERE t.booking_id = ?
               ORDER BY t.id ASC`
            )
            .all(b.id)
            .map((t) => ({
              id: t.id,
              bookingId: t.booking_id,
              eventId: t.event_id,
              ticketTierId: t.ticket_tier_id,
              tierName: t.tier_name,
              priceCents: t.price_cents,
              ticketCode: t.ticket_code,
              qrPayload: t.qr_payload,
              holderName: t.holder_name,
              status: t.status,
              checkedInAt: t.checked_in_at,
            }));

          const tickets = await attachQrToTickets(rawTickets);
          const cancelInfo = getCancellationStatus(b, b, tickets);
          const isPast = new Date(b.end_date).getTime() < nowMs;
          const bucket = b.status === 'cancelled' ? 'cancelled' : isPast ? 'past' : 'upcoming';

          return {
            id: b.id,
            bookingCode: b.booking_code,
            status: b.status,
            bucket,
            totalCents: b.total_cents,
            attendeeName: b.attendee_name,
            attendeeEmail: b.attendee_email,
            confirmationSentAt: b.confirmation_sent_at,
            cancelledAt: b.cancelled_at,
            cancellationReason: b.cancellation_reason,
            createdAt: b.created_at,
            canCancel: cancelInfo.canCancel,
            cancelDisabledReason: cancelInfo.reason,
            event: {
              id: b.event_id,
              slug: b.slug,
              title: b.event_title,
              category: b.category,
              venueName: b.venue_name,
              address: b.address,
              city: b.city,
              startDate: b.start_date,
              endDate: b.end_date,
              coverImage: b.cover_image,
              allowCancellation: Boolean(b.allow_cancellation),
              cancellationDeadlineHours: b.cancellation_deadline_hours,
            },
            tickets,
          };
        })
      );

      res.json({ bookings });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/bookings/:id/cancel', requireAuth, (req, res, next) => {
    try {
      const bookingId = Number(req.params.id);
      const { reason = 'Cancelled by attendee' } = req.body || {};

      const updated = withImmediateTransaction(db, () => {
        const booking = db
          .prepare('SELECT * FROM bookings WHERE id = ? AND user_id = ?')
          .get(bookingId, req.user.id);
        if (!booking) throw new HttpError(404, 'Booking not found.');

        const event = db.prepare('SELECT * FROM events WHERE id = ?').get(booking.event_id);
        const tickets = db.prepare('SELECT * FROM tickets WHERE booking_id = ?').all(bookingId);

        const cancelInfo = getCancellationStatus(booking, event, tickets);
        if (!cancelInfo.canCancel) {
          throw new HttpError(409, cancelInfo.reason);
        }

        db.prepare(
          `UPDATE bookings
           SET status = 'cancelled', cancelled_at = datetime('now'), cancellation_reason = ?
           WHERE id = ?`
        ).run(String(reason).slice(0, 200), bookingId);

        db.prepare(`UPDATE tickets SET status = 'cancelled' WHERE booking_id = ?`).run(bookingId);

        // Return inventory per tier
        const tierCounts = new Map();
        for (const t of tickets) {
          tierCounts.set(t.ticket_tier_id, (tierCounts.get(t.ticket_tier_id) || 0) + 1);
        }
        for (const [tierId, qty] of tierCounts.entries()) {
          db.prepare(
            `UPDATE ticket_tiers
             SET remaining_quantity = MIN(total_quantity, remaining_quantity + ?)
             WHERE id = ?`
          ).run(qty, tierId);
        }

        return db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
      });

      res.json({
        ok: true,
        booking: {
          id: updated.id,
          bookingCode: updated.booking_code,
          status: updated.status,
          cancelledAt: updated.cancelled_at,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // --- IMAGE UPLOAD ---
  app.post('/api/uploads', requireOrganizer, upload.single('image'), (req, res, next) => {
    try {
      if (!req.file) throw new HttpError(400, 'Please choose an image file to upload.');
      res.status(201).json({
        url: `/uploads/events/${req.file.filename}`,
        filename: req.file.filename,
      });
    } catch (err) {
      next(err);
    }
  });

  // --- ORGANIZER STUDIO ---
  app.get('/api/organizer/events', requireOrganizer, (req, res, next) => {
    try {
      const rows = db
        .prepare(
          `SELECT e.*, u.name AS user_name, u.organizer_name, u.organizer_bio, u.organizer_website, u.organizer_verified
           FROM events e
           JOIN users u ON u.id = e.organizer_id
           WHERE e.organizer_id = ?
           ORDER BY e.start_date ASC, e.id DESC`
        )
        .all(req.user.id);

      const events = rows.map((r) => {
        const formatted = formatEventRow(db, r);
        const stats = db
          .prepare(
            `SELECT
               COUNT(CASE WHEN status IN ('valid', 'checked_in') THEN 1 END) AS activeTickets,
               COUNT(CASE WHEN status = 'checked_in' THEN 1 END) AS checkedInCount,
               COUNT(CASE WHEN status = 'cancelled' THEN 1 END) AS cancelledTickets
             FROM tickets WHERE event_id = ?`
          )
          .get(r.id);
        const revRow = db
          .prepare(
            `SELECT COALESCE(SUM(total_cents), 0) AS revenueCents,
                    COUNT(*) AS bookingCount
             FROM bookings WHERE event_id = ? AND status = 'confirmed'`
          )
          .get(r.id);

        return {
          ...formatted,
          stats: {
            activeTickets: stats.activeTickets || 0,
            checkedInCount: stats.checkedInCount || 0,
            cancelledTickets: stats.cancelledTickets || 0,
            revenueCents: revRow.revenueCents || 0,
            confirmedBookings: revRow.bookingCount || 0,
          },
        };
      });

      res.json({ events });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/organizer/events', requireOrganizer, (req, res, next) => {
    try {
      const {
        title,
        subtitle = '',
        description,
        category,
        venueName,
        address,
        city,
        country = 'USA',
        startDate,
        endDate,
        coverImage,
        images = [],
        highlights = [],
        allowCancellation = true,
        cancellationDeadlineHours = 24,
        status = 'published',
        tiers = [],
      } = req.body || {};

      if (!title || String(title).trim().length < 3) throw new HttpError(400, 'Event title is required.');
      if (!description || String(description).trim().length < 10) {
        throw new HttpError(400, 'Please provide a descriptive event overview.');
      }
      if (!CATEGORIES.includes(category)) throw new HttpError(400, 'Invalid event category.');
      if (!venueName || !address || !city) throw new HttpError(400, 'Venue name, address, and city are required.');
      if (!startDate || !endDate) throw new HttpError(400, 'Start and end date/time are required.');
      if (new Date(endDate).getTime() <= new Date(startDate).getTime()) {
        throw new HttpError(400, 'End time must be after start time.');
      }
      if (!Array.isArray(tiers) || tiers.length === 0) {
        throw new HttpError(400, 'Add at least one ticket tier.');
      }

      const fallbackPoster = `/uploads/posters/${
        category === 'concerts'
          ? 'neon-pulse.svg'
          : category === 'festivals'
            ? 'solstice-fest.svg'
            : category === 'conferences'
              ? 'ai-summit.svg'
              : category === 'exhibitions'
                ? 'lumina-art.svg'
                : category === 'sports'
                  ? 'city-derby.svg'
                  : 'night-market.svg'
      }`;

      const finalCover = String(coverImage || images[0]?.url || fallbackPoster).trim();
      const baseSlug = slugify(title);
      const uniqueSlug = `${baseSlug}-${crypto.randomBytes(3).toString('hex')}`;

      const eventId = withImmediateTransaction(db, () => {
        const insertEv = db
          .prepare(
            `INSERT INTO events (
              slug, organizer_id, title, subtitle, description, category,
              venue_name, address, city, country, start_date, end_date,
              cover_image, is_featured, allow_cancellation, cancellation_deadline_hours,
              status, highlights_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`
          )
          .run(
            uniqueSlug,
            req.user.id,
            String(title).trim(),
            String(subtitle).trim(),
            String(description).trim(),
            category,
            String(venueName).trim(),
            String(address).trim(),
            String(city).trim(),
            String(country).trim() || 'USA',
            new Date(startDate).toISOString(),
            new Date(endDate).toISOString(),
            finalCover,
            allowCancellation ? 1 : 0,
            Math.max(0, Number(cancellationDeadlineHours) || 0),
            status === 'draft' ? 'draft' : 'published',
            JSON.stringify(Array.isArray(highlights) ? highlights.filter(Boolean) : [])
          );

        const eid = Number(insertEv.lastInsertRowid);

        const gallery = Array.isArray(images) && images.length > 0 ? images : [{ url: finalCover, caption: title }];
        const insertImg = db.prepare(
          'INSERT INTO event_images (event_id, image_url, caption, sort_order) VALUES (?, ?, ?, ?)'
        );
        gallery.forEach((img, idx) => {
          const url = typeof img === 'string' ? img : img?.url;
          if (url) insertImg.run(eid, url, typeof img === 'string' ? '' : img.caption || '', idx);
        });

        const insertTier = db.prepare(
          `INSERT INTO ticket_tiers (event_id, name, description, price_cents, total_quantity, remaining_quantity, sales_paused, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        tiers.forEach((t, idx) => {
          const totalQty = Math.max(1, parseInt(t.totalQuantity, 10) || 50);
          const priceCents = Math.max(0, Math.round(Number(t.priceCents ?? Math.round((Number(t.price) || 0) * 100))));
          insertTier.run(
            eid,
            String(t.name || `Tier ${idx + 1}`).trim(),
            String(t.description || '').trim(),
            priceCents,
            totalQty,
            totalQty,
            t.salesPaused ? 1 : 0,
            idx
          );
        });

        return eid;
      });

      const created = db
        .prepare(
          `SELECT e.*, u.name AS user_name, u.organizer_name, u.organizer_bio, u.organizer_website, u.organizer_verified
           FROM events e JOIN users u ON u.id = e.organizer_id WHERE e.id = ?`
        )
        .get(eventId);
      res.status(201).json({ event: formatEventRow(db, created) });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/organizer/events/:id', requireOrganizer, (req, res, next) => {
    try {
      const eventId = Number(req.params.id);
      const existing = db.prepare('SELECT * FROM events WHERE id = ? AND organizer_id = ?').get(eventId, req.user.id);
      if (!existing) throw new HttpError(404, 'Event not found in your organizer account.');

      const body = req.body || {};
      withImmediateTransaction(db, () => {
        db.prepare(
          `UPDATE events SET
             title = ?, subtitle = ?, description = ?, category = ?,
             venue_name = ?, address = ?, city = ?, start_date = ?, end_date = ?,
             cover_image = ?, allow_cancellation = ?, cancellation_deadline_hours = ?,
             status = ?, highlights_json = ?, updated_at = datetime('now')
           WHERE id = ?`
        ).run(
          String(body.title ?? existing.title).trim(),
          String(body.subtitle ?? existing.subtitle).trim(),
          String(body.description ?? existing.description).trim(),
          CATEGORIES.includes(body.category) ? body.category : existing.category,
          String(body.venueName ?? existing.venue_name).trim(),
          String(body.address ?? existing.address).trim(),
          String(body.city ?? existing.city).trim(),
          body.startDate ? new Date(body.startDate).toISOString() : existing.start_date,
          body.endDate ? new Date(body.endDate).toISOString() : existing.end_date,
          String(body.coverImage ?? existing.cover_image).trim(),
          body.allowCancellation !== undefined ? (body.allowCancellation ? 1 : 0) : existing.allow_cancellation,
          body.cancellationDeadlineHours !== undefined
            ? Math.max(0, Number(body.cancellationDeadlineHours) || 0)
            : existing.cancellation_deadline_hours,
          ['published', 'draft', 'cancelled'].includes(body.status) ? body.status : existing.status,
          body.highlights !== undefined
            ? JSON.stringify(Array.isArray(body.highlights) ? body.highlights : [])
            : existing.highlights_json,
          eventId
        );

        if (Array.isArray(body.images)) {
          db.prepare('DELETE FROM event_images WHERE event_id = ?').run(eventId);
          const insImg = db.prepare(
            'INSERT INTO event_images (event_id, image_url, caption, sort_order) VALUES (?, ?, ?, ?)'
          );
          body.images.forEach((img, idx) => {
            const url = typeof img === 'string' ? img : img?.url;
            if (url) insImg.run(eventId, url, typeof img === 'string' ? '' : img.caption || '', idx);
          });
        }

        if (Array.isArray(body.tiers)) {
          for (let idx = 0; idx < body.tiers.length; idx++) {
            const t = body.tiers[idx];
            const totalQty = Math.max(1, parseInt(t.totalQuantity, 10) || 1);
            const priceCents = Math.max(
              0,
              Math.round(Number(t.priceCents ?? Math.round((Number(t.price) || 0) * 100)))
            );

            if (t.id) {
              const cur = db
                .prepare('SELECT * FROM ticket_tiers WHERE id = ? AND event_id = ?')
                .get(Number(t.id), eventId);
              if (cur) {
                const sold = cur.total_quantity - cur.remaining_quantity;
                if (totalQty < sold) {
                  throw new HttpError(
                    400,
                    `Cannot set "${cur.name}" capacity to ${totalQty}; ${sold} tickets are already sold.`
                  );
                }
                const newRemaining = totalQty - sold;
                db.prepare(
                  `UPDATE ticket_tiers
                   SET name = ?, description = ?, price_cents = ?, total_quantity = ?,
                       remaining_quantity = ?, sales_paused = ?, sort_order = ?
                   WHERE id = ?`
                ).run(
                  String(t.name || cur.name).trim(),
                  String(t.description ?? cur.description).trim(),
                  priceCents,
                  totalQty,
                  newRemaining,
                  t.salesPaused ? 1 : 0,
                  idx,
                  cur.id
                );
                continue;
              }
            }

            db.prepare(
              `INSERT INTO ticket_tiers (event_id, name, description, price_cents, total_quantity, remaining_quantity, sales_paused, sort_order)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(
              eventId,
              String(t.name || `Tier ${idx + 1}`).trim(),
              String(t.description || '').trim(),
              priceCents,
              totalQty,
              totalQty,
              t.salesPaused ? 1 : 0,
              idx
            );
          }
        }
      });

      const updated = db
        .prepare(
          `SELECT e.*, u.name AS user_name, u.organizer_name, u.organizer_bio, u.organizer_website, u.organizer_verified
           FROM events e JOIN users u ON u.id = e.organizer_id WHERE e.id = ?`
        )
        .get(eventId);
      res.json({ event: formatEventRow(db, updated) });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/organizer/events/:id/attendees', requireOrganizer, (req, res, next) => {
    try {
      const eventId = Number(req.params.id);
      const event = db.prepare('SELECT * FROM events WHERE id = ? AND organizer_id = ?').get(eventId, req.user.id);
      if (!event) throw new HttpError(404, 'Event not found.');

      const tickets = db
        .prepare(
          `SELECT t.id, t.ticket_code, t.qr_payload, t.holder_name, t.status, t.checked_in_at, t.created_at,
                  tt.name AS tier_name, tt.price_cents,
                  b.booking_code, b.attendee_email, b.attendee_name, b.status AS booking_status
           FROM tickets t
           JOIN ticket_tiers tt ON tt.id = t.ticket_tier_id
           JOIN bookings b ON b.id = t.booking_id
           WHERE t.event_id = ?
           ORDER BY t.created_at DESC, t.id DESC`
        )
        .all(eventId)
        .map((t) => ({
          id: t.id,
          ticketCode: t.ticket_code,
          qrPayload: t.qr_payload,
          holderName: t.holder_name,
          status: t.status,
          checkedInAt: t.checked_in_at,
          createdAt: t.created_at,
          tierName: t.tier_name,
          priceCents: t.price_cents,
          bookingCode: t.booking_code,
          attendeeEmail: t.attendee_email,
          attendeeName: t.attendee_name,
          bookingStatus: t.booking_status,
        }));

      res.json({ tickets });
    } catch (err) {
      next(err);
    }
  });

  // --- ENTRANCE QR CHECK-IN ---
  app.post('/api/organizer/checkin/verify', requireOrganizer, (req, res, next) => {
    try {
      const { code, eventId = null, dryRun = false } = req.body || {};
      const parsed = verifyQrPayload(code);
      if (!parsed.valid) {
        return res.json({
          valid: false,
          status: 'invalid',
          message: parsed.reason || 'Invalid QR ticket.',
        });
      }

      const result = withImmediateTransaction(db, () => {
        const ticket = db
          .prepare(
            `SELECT t.*, tt.name AS tier_name, e.title AS event_title, e.organizer_id, e.venue_name,
                    b.booking_code, b.attendee_email, b.status AS booking_status
             FROM tickets t
             JOIN ticket_tiers tt ON tt.id = t.ticket_tier_id
             JOIN events e ON e.id = t.event_id
             JOIN bookings b ON b.id = t.booking_id
             WHERE t.ticket_code = ? OR t.qr_payload = ?`
          )
          .get(parsed.ticketCode, String(code || '').trim());

        if (!ticket) {
          return {
            valid: false,
            status: 'not_found',
            message: `No ticket found matching "${parsed.ticketCode}".`,
          };
        }

        if (ticket.organizer_id !== req.user.id) {
          return {
            valid: false,
            status: 'unauthorized_event',
            message: 'This ticket belongs to an event hosted by another organizer.',
          };
        }

        if (eventId && Number(eventId) !== ticket.event_id) {
          return {
            valid: false,
            status: 'wrong_event',
            message: `Ticket is for "${ticket.event_title}", not the currently selected event.`,
          };
        }

        if (parsed.eventId && parsed.eventId !== ticket.event_id) {
          return {
            valid: false,
            status: 'tampered',
            message: 'QR event mismatch detected.',
          };
        }

        const ticketSummary = {
          id: ticket.id,
          ticketCode: ticket.ticket_code,
          holderName: ticket.holder_name,
          attendeeEmail: ticket.attendee_email,
          bookingCode: ticket.booking_code,
          tierName: ticket.tier_name,
          eventId: ticket.event_id,
          eventTitle: ticket.event_title,
          venueName: ticket.venue_name,
          status: ticket.status,
          checkedInAt: ticket.checked_in_at,
        };

        if (ticket.status === 'cancelled' || ticket.booking_status === 'cancelled') {
          return {
            valid: false,
            status: 'cancelled',
            message: 'Access denied — this ticket was cancelled.',
            ticket: ticketSummary,
          };
        }

        if (ticket.status === 'checked_in') {
          return {
            valid: false,
            status: 'already_checked_in',
            message: `Already checked in at ${new Date(ticket.checked_in_at).toLocaleString()}.`,
            ticket: ticketSummary,
          };
        }

        if (!dryRun) {
          const checkTime = new Date().toISOString();
          const upd = db
            .prepare(
              `UPDATE tickets
               SET status = 'checked_in', checked_in_at = ?, checked_in_by = ?
               WHERE id = ? AND status = 'valid'`
            )
            .run(checkTime, req.user.id, ticket.id);

          if (upd.changes !== 1) {
            return {
              valid: false,
              status: 'already_checked_in',
              message: 'Ticket was already checked in concurrently.',
              ticket: ticketSummary,
            };
          }
          ticketSummary.status = 'checked_in';
          ticketSummary.checkedInAt = checkTime;
        }

        return {
          valid: true,
          status: dryRun ? 'valid' : 'checked_in',
          message: dryRun
            ? 'Ticket is valid and ready for entrance check-in.'
            : `Welcome, ${ticket.holder_name}! Checked in successfully.`,
          ticket: ticketSummary,
        };
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // --- SERVE BUILT FRONTEND IN PRODUCTION ---
  if (distDir && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api|\/uploads).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Error handler
  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    if (status >= 500) {
      console.error('[Evently Server Error]', err);
    }
    res.status(status).json({
      error: err.message || 'Internal server error',
      details: err.details || undefined,
    });
  });

  return app;
}
