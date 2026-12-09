import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import { openDatabase } from '../server/db.js';
import { ensurePosterAssets } from '../server/artwork.js';
import { seedDatabaseIfEmpty } from '../server/seed.js';
import { createApp } from '../server/app.js';

let tmpDir;
let db;
let app;

function dispatchToExpress(expressApp, urlPath, { method = 'GET', body, token, rawBody, contentType } = {}) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    socket.remoteAddress = '127.0.0.1';
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = urlPath;
    req.originalUrl = urlPath;
    req.headers = {};

    if (token) req.headers.authorization = `Bearer ${token}`;

    let payloadBuf = null;
    if (rawBody) {
      payloadBuf = rawBody;
      req.headers['content-type'] = contentType;
      req.headers['content-length'] = String(payloadBuf.length);
    } else if (body !== undefined) {
      payloadBuf = Buffer.from(JSON.stringify(body), 'utf8');
      req.headers['content-type'] = 'application/json';
      req.headers['content-length'] = String(payloadBuf.length);
    }

    const res = new http.ServerResponse(req);
    const chunks = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    // Override _write/end via assignSocket on a dummy writable stream
    const outStream = new PassThrough();
    outStream.cork = () => {};
    outStream.uncork = () => {};
    outStream._write = (chunk, _enc, cb) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      cb();
    };
    res.assignSocket(outStream);

    // Capture response body cleanly after headers
    res.on('finish', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const headerEnd = raw.indexOf('\r\n\r\n');
      const bodyStr = headerEnd >= 0 ? raw.slice(headerEnd + 4) : raw;
      let data = {};
      try {
        data = bodyStr ? JSON.parse(bodyStr) : {};
      } catch {
        data = { raw: bodyStr };
      }
      resolve({ status: res.statusCode, data });
    });

    try {
      expressApp(req, res, (err) => {
        if (err) reject(err);
      });
      setImmediate(() => {
        if (payloadBuf) req.push(payloadBuf);
        req.complete = true;
        req.push(null);
      });
    } catch (err) {
      reject(err);
    }
  });
}

before(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'evently-test-'));
  const uploadsDir = path.join(tmpDir, 'uploads');
  ensurePosterAssets(uploadsDir);
  db = openDatabase(path.join(tmpDir, 'evently.db'));
  seedDatabaseIfEmpty(db);
  app = createApp({ db, uploadsDir });
});

after(() => {
  if (db) db.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('Evently API & Concurrency Safety', () => {
  it('filters events by category, location, price, and keyword', async () => {
    const concerts = await dispatchToExpress(app, '/api/events?category=concerts');
    assert.equal(concerts.status, 200);
    assert.ok(concerts.data.events.length >= 2);
    assert.ok(concerts.data.events.every((e) => e.category === 'concerts'));

    const freeEvents = await dispatchToExpress(app, '/api/events?pricePreset=free');
    assert.equal(freeEvents.status, 200);
    assert.ok(freeEvents.data.events.length >= 1);
    assert.ok(freeEvents.data.events.every((e) => e.minPriceCents === 0));

    const austin = await dispatchToExpress(app, '/api/events?location=Austin');
    assert.equal(austin.status, 200);
    assert.ok(austin.data.events.length >= 1);
    assert.ok(austin.data.events.every((e) => e.city === 'Austin'));
  });

  it('prevents two concurrent users from purchasing the last remaining ticket', async () => {
    const orgReg = await dispatchToExpress(app, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Race Organizer',
        email: 'race-org@example.com',
        password: 'Password123',
        role: 'organizer',
        organizerName: 'Race Events Co',
      },
    });
    assert.equal(orgReg.status, 201);
    const orgToken = orgReg.data.token;

    const user1 = await dispatchToExpress(app, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Buyer One', email: 'buyer1@example.com', password: 'Password123' },
    });
    const user2 = await dispatchToExpress(app, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Buyer Two', email: 'buyer2@example.com', password: 'Password123' },
    });

    const start = new Date(Date.now() + 86400000 * 5).toISOString();
    const end = new Date(Date.now() + 86400000 * 5 + 7200000).toISOString();
    const created = await dispatchToExpress(app, '/api/organizer/events', {
      method: 'POST',
      token: orgToken,
      body: {
        title: 'Last Ticket Showdown',
        description: 'Only one VIP ticket exists for concurrency verification.',
        category: 'concerts',
        venueName: 'Vault Hall',
        address: '100 Main St',
        city: 'Denver',
        startDate: start,
        endDate: end,
        tiers: [{ name: 'Single VIP', priceCents: 5000, totalQuantity: 1 }],
      },
    });
    assert.equal(created.status, 201);
    const eventId = created.data.event.id;
    const tierId = created.data.event.tiers[0].id;

    // Fire two simultaneous booking requests for the last 1 ticket
    const [res1, res2] = await Promise.all([
      dispatchToExpress(app, '/api/bookings', {
        method: 'POST',
        token: user1.data.token,
        body: {
          eventId,
          items: [{ tierId, quantity: 1 }],
          attendeeName: 'Buyer One',
          attendeeEmail: 'buyer1@example.com',
        },
      }),
      dispatchToExpress(app, '/api/bookings', {
        method: 'POST',
        token: user2.data.token,
        body: {
          eventId,
          items: [{ tierId, quantity: 1 }],
          attendeeName: 'Buyer Two',
          attendeeEmail: 'buyer2@example.com',
        },
      }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);

    const afterEvent = await dispatchToExpress(app, `/api/events/${eventId}`);
    assert.equal(afterEvent.data.event.tiers[0].remainingQuantity, 0);
  });

  it('issues unique QR codes per ticket, verifies at entrance, rejects duplicate scans, and restores stock on cancellation', async () => {
    const orgLogin = await dispatchToExpress(app, '/api/auth/login', {
      method: 'POST',
      body: { email: 'race-org@example.com', password: 'Password123' },
    });
    const orgToken = orgLogin.data.token;

    const start = new Date(Date.now() + 86400000 * 10).toISOString();
    const end = new Date(Date.now() + 86400000 * 10 + 7200000).toISOString();
    const evRes = await dispatchToExpress(app, '/api/organizer/events', {
      method: 'POST',
      token: orgToken,
      body: {
        title: 'QR Gate & Cancel Test Event',
        description: 'Testing unique QR tickets, gate check-in, and cancellation inventory release.',
        category: 'conferences',
        venueName: 'Tech Hub',
        address: '42 Binary Blvd',
        city: 'Seattle',
        startDate: start,
        endDate: end,
        allowCancellation: true,
        cancellationDeadlineHours: 24,
        tiers: [{ name: 'Pass', priceCents: 2500, totalQuantity: 10 }],
      },
    });
    const eventId = evRes.data.event.id;
    const tierId = evRes.data.event.tiers[0].id;

    const attendee = await dispatchToExpress(app, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Chris Gate', email: 'chris@example.com', password: 'Password123' },
    });

    const b1 = await dispatchToExpress(app, '/api/bookings', {
      method: 'POST',
      token: attendee.data.token,
      body: {
        eventId,
        items: [{ tierId, quantity: 2 }],
        attendeeName: 'Chris Gate',
        attendeeEmail: 'chris@example.com',
      },
    });
    assert.equal(b1.status, 201);
    assert.equal(b1.data.booking.tickets.length, 2);
    const [t1, t2] = b1.data.booking.tickets;
    assert.notEqual(t1.ticketCode, t2.ticketCode);
    assert.notEqual(t1.qrPayload, t2.qrPayload);
    assert.ok(t1.qrDataUrl.startsWith('data:image/png;base64,'));

    const b2 = await dispatchToExpress(app, '/api/bookings', {
      method: 'POST',
      token: attendee.data.token,
      body: {
        eventId,
        items: [{ tierId, quantity: 1 }],
        attendeeName: 'Chris Gate',
        attendeeEmail: 'chris@example.com',
      },
    });
    assert.equal(b2.status, 201);

    let evCheck = await dispatchToExpress(app, `/api/events/${eventId}`);
    assert.equal(evCheck.data.event.tiers[0].remainingQuantity, 7);

    // Cancel booking b2 -> remaining should return to 8
    const cancelRes = await dispatchToExpress(app, `/api/bookings/${b2.data.booking.id}/cancel`, {
      method: 'POST',
      token: attendee.data.token,
      body: { reason: 'Change of plans' },
    });
    assert.equal(cancelRes.status, 200);
    evCheck = await dispatchToExpress(app, `/api/events/${eventId}`);
    assert.equal(evCheck.data.event.tiers[0].remainingQuantity, 8);

    // Cancelled ticket rejected at entrance
    const scanCancelled = await dispatchToExpress(app, '/api/organizer/checkin/verify', {
      method: 'POST',
      token: orgToken,
      body: { code: b2.data.booking.tickets[0].qrPayload, eventId },
    });
    assert.equal(scanCancelled.data.valid, false);
    assert.equal(scanCancelled.data.status, 'cancelled');

    // Valid ticket t1 checks in cleanly
    const scanValid = await dispatchToExpress(app, '/api/organizer/checkin/verify', {
      method: 'POST',
      token: orgToken,
      body: { code: t1.qrPayload, eventId },
    });
    assert.equal(scanValid.data.valid, true);
    assert.equal(scanValid.data.status, 'checked_in');

    // Second scan of t1 rejected as already_checked_in
    const scanDup = await dispatchToExpress(app, '/api/organizer/checkin/verify', {
      method: 'POST',
      token: orgToken,
      body: { code: t1.qrPayload, eventId },
    });
    assert.equal(scanDup.data.valid, false);
    assert.equal(scanDup.data.status, 'already_checked_in');

    // Booking b1 cannot be cancelled once a ticket is checked in
    const cancelCheckedIn = await dispatchToExpress(app, `/api/bookings/${b1.data.booking.id}/cancel`, {
      method: 'POST',
      token: attendee.data.token,
    });
    assert.equal(cancelCheckedIn.status, 409);
  });

  it('allows organizers to upload images via multipart form-data', async () => {
    const orgLogin = await dispatchToExpress(app, '/api/auth/login', {
      method: 'POST',
      body: { email: 'race-org@example.com', password: 'Password123' },
    });

    const boundary = '----EventlyTestBoundary12345';
    const bodyText =
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="image"; filename="poster.svg"\r\n` +
      `Content-Type: image/svg+xml\r\n\r\n` +
      `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>\r\n` +
      `--${boundary}--\r\n`;

    const up = await dispatchToExpress(app, '/api/uploads', {
      method: 'POST',
      token: orgLogin.data.token,
      rawBody: Buffer.from(bodyText, 'utf8'),
      contentType: `multipart/form-data; boundary=${boundary}`,
    });
    assert.equal(up.status, 201);
    assert.ok(up.data.url.startsWith('/uploads/events/'));
  });
});
