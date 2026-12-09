import { hashPassword, generateCode, signQrPayload } from './auth.js';

function isoOffset({ days = 0, hours = 19, durationHours = 3 }) {
  const base = new Date();
  base.setHours(hours, 0, 0, 0);
  base.setDate(base.getDate() + days);
  const end = new Date(base.getTime() + durationHours * 3600 * 1000);
  return {
    start: base.toISOString(),
    end: end.toISOString(),
  };
}

export function seedDatabaseIfEmpty(db) {
  const existing = db.prepare('SELECT COUNT(*) AS cnt FROM users').get();
  if (existing.cnt > 0) return;

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, organizer_name, organizer_bio, organizer_website, organizer_verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const demoPass = hashPassword('Evently123!');

  const alexId = insertUser.run(
    'Alex Rivera',
    'alex@evently.demo',
    demoPass,
    'attendee',
    null,
    null,
    null,
    0
  ).lastInsertRowid;

  const mayaId = insertUser.run(
    'Maya Lin',
    'maya@sonicwave.demo',
    demoPass,
    'organizer',
    'SonicWave Live',
    'Curating high-voltage arena concerts, rooftop acoustic nights, and multi-stage music festivals across North America since 2018.',
    'https://sonicwavelive.example.com',
    1
  ).lastInsertRowid;

  const julianId = insertUser.run(
    'Julian Vance',
    'julian@civicpulse.demo',
    demoPass,
    'organizer',
    'CivicPulse Experiences',
    'Producers of flagship technology conferences, contemporary art exhibitions, and city-wide cultural showcases.',
    'https://civicpulse.example.com',
    1
  ).lastInsertRowid;

  const priyaId = insertUser.run(
    'Priya Nair',
    'priya@peakathletics.demo',
    demoPass,
    'organizer',
    'Peak Athletics & Community',
    'Championship city matches, coastal half-marathons, culinary night markets, and creative neighborhood workshops.',
    'https://peakathletics.example.com',
    1
  ).lastInsertRowid;

  const insertEvent = db.prepare(`
    INSERT INTO events (
      slug, organizer_id, title, subtitle, description, category,
      venue_name, address, city, country, start_date, end_date,
      cover_image, is_featured, allow_cancellation, cancellation_deadline_hours,
      status, highlights_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)
  `);

  const insertImage = db.prepare(`
    INSERT INTO event_images (event_id, image_url, caption, sort_order)
    VALUES (?, ?, ?, ?)
  `);

  const insertTier = db.prepare(`
    INSERT INTO ticket_tiers (event_id, name, description, price_cents, total_quantity, remaining_quantity, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const eventsData = [
    {
      slug: 'neon-pulse-arena-tour-nyc',
      organizerId: mayaId,
      title: 'Neon Pulse: World Arena Tour',
      subtitle: 'Holographic stage production with special guest Kairo & The Echoes',
      description:
        'Experience an electrifying three-hour audiovisual spectacle featuring 360-degree laser arrays, spatial surround sound, and live synth-pop performances. Doors open 90 minutes before showtime with immersive lobby installations and merch pop-ups.',
      category: 'concerts',
      venueName: 'Skyline Arena',
      address: '450 West 33rd Street',
      city: 'New York',
      dates: isoOffset({ days: 0, hours: 20, durationHours: 3 }),
      cover: '/uploads/posters/neon-pulse.svg',
      images: [
        { url: '/uploads/posters/neon-pulse.svg', caption: 'Main Arena Stage Concept' },
        { url: '/uploads/posters/neon-pulse-2.svg', caption: '360° Laser & Spatial Lighting' },
        { url: '/uploads/posters/neon-pulse-3.svg', caption: 'VIP Skybox Hospitality Lounge' },
      ],
      featured: 1,
      allowCancel: 1,
      cancelHours: 12,
      highlights: ['360° Holographic Stage', 'Doors Open 6:30 PM', 'Mobile QR Entry Only', 'Accessible Seating Available'],
      tiers: [
        { name: 'Upper Bowl', desc: 'Reserved upper-tier seating with panoramic stage view', price: 4900, total: 120, rem: 34 },
        { name: 'Floor Standing GA', desc: 'General admission standing right in front of the main stage', price: 8900, total: 200, rem: 8 },
        { name: 'VIP Skybox Pass', desc: 'Private lounge, express lane entry, complimentary welcome drink', price: 18500, total: 40, rem: 5 },
      ],
    },
    {
      slug: 'solstice-music-arts-festival-austin',
      organizerId: mayaId,
      title: 'Solstice Music & Arts Festival',
      subtitle: '40+ indie, electronic, and soul artists across 4 riverside stages',
      description:
        'Gather along the riverfront for a sun-soaked weekend celebrating live music, large-scale kinetic sculptures, local craft food trucks, and sunset DJ sets. Re-entry is included with wristband scan at the gate.',
      category: 'festivals',
      venueName: 'Zilker Riverfront Park',
      address: '2100 Barton Springs Rd',
      city: 'Austin',
      dates: isoOffset({ days: 3, hours: 13, durationHours: 9 }),
      cover: '/uploads/posters/solstice-fest.svg',
      images: [
        { url: '/uploads/posters/solstice-fest.svg', caption: 'Festival Grounds & Main Stages' },
        { url: '/uploads/posters/solstice-fest-2.svg', caption: 'Sunset Meadow Stage' },
      ],
      featured: 1,
      allowCancel: 1,
      cancelHours: 24,
      highlights: ['4 Live Stages', 'Artisan Food Village', 'All-Ages Friendly', 'Free Hydration Stations'],
      tiers: [
        { name: 'Single-Day Pass', desc: 'Full access to all 4 stages and art installations', price: 6500, total: 400, rem: 142 },
        { name: 'Weekend VIP Pass', desc: 'Shaded viewing decks, air-conditioned lounges & fast-track gates', price: 16000, total: 100, rem: 19 },
      ],
    },
    {
      slug: 'futurecraft-ai-product-summit-sf',
      organizerId: julianId,
      title: 'FutureCraft AI & Product Summit',
      subtitle: '2 days of hands-on engineering workshops, keynotes & founder roundtables',
      description:
        'Join 1,500 builders, designers, and AI researchers shaping next-generation software. Includes morning coffee bar, chef-curated networking lunch, interactive hardware demo booths, and recorded session access.',
      category: 'conferences',
      venueName: 'Moscone West Pavilion',
      address: '800 Howard Street',
      city: 'San Francisco',
      dates: isoOffset({ days: 5, hours: 9, durationHours: 8 }),
      cover: '/uploads/posters/ai-summit.svg',
      images: [
        { url: '/uploads/posters/ai-summit.svg', caption: 'FutureCraft Main Summit' },
        { url: '/uploads/posters/ai-summit-2.svg', caption: 'Keynote Auditorium' },
      ],
      featured: 1,
      allowCancel: 1,
      cancelHours: 48,
      highlights: ['35+ Industry Speakers', 'Hands-On Labs', 'Catered Lunch Included', 'Certificate of Attendance'],
      tiers: [
        { name: 'Student / Indie Builder', desc: 'Full conference access for students and solo founders', price: 7500, total: 150, rem: 28 },
        { name: 'Standard Conference Pass', desc: 'All keynotes, breakout tracks, and expo floor', price: 24900, total: 300, rem: 112 },
        { name: 'Executive & Workshop VIP', desc: 'Front-row seating, speaker dinner, and private workshops', price: 49900, total: 50, rem: 11 },
      ],
    },
    {
      slug: 'lumina-light-motion-exhibition-chicago',
      organizerId: julianId,
      title: 'Lumina: Light, Sound & Motion',
      subtitle: 'Interactive digital art gallery spanning 12 sensory rooms',
      description:
        'Step inside projected waterfalls, responsive laser corridors, and spatial sound chambers crafted by 18 international digital artists. Timed entry keeps gallery rooms uncrowded for photography and reflection.',
      category: 'exhibitions',
      venueName: 'River North Art Foundry',
      address: '720 N Franklin St',
      city: 'Chicago',
      dates: isoOffset({ days: 2, hours: 11, durationHours: 6 }),
      cover: '/uploads/posters/lumina-art.svg',
      images: [
        { url: '/uploads/posters/lumina-art.svg', caption: 'Interactive Light Gallery' },
        { url: '/uploads/posters/lumina-art-2.svg', caption: 'Sculpture & Sound Pavilion' },
      ],
      featured: 1,
      allowCancel: 1,
      cancelHours: 12,
      highlights: ['12 Interactive Rooms', 'Timed Crowd-Free Entry', 'Photography Welcome', 'Family Friendly'],
      tiers: [
        { name: 'Timed General Entry', desc: 'Includes full access to all 12 sensory rooms', price: 2800, total: 180, rem: 64 },
        { name: 'After-Hours Curator Tour', desc: 'Small-group evening walkthrough with lead curator', price: 5400, total: 30, rem: 4 },
      ],
    },
    {
      slug: 'metro-fc-championship-derby-miami',
      organizerId: priyaId,
      title: 'Metro FC vs. Harbor United — Cup Final',
      subtitle: 'Winner-takes-all championship match under the stadium lights',
      description:
        'Witness the fiercest rivalry of the season as Metro FC hosts Harbor United for the Championship Cup. Pre-match fan zone opens 2 hours early with live music, street food, and player warmups.',
      category: 'sports',
      venueName: 'Bayfront National Stadium',
      address: '1400 Biscayne Way',
      city: 'Miami',
      dates: isoOffset({ days: 6, hours: 19, durationHours: 3 }),
      cover: '/uploads/posters/city-derby.svg',
      images: [
        { url: '/uploads/posters/city-derby.svg', caption: 'Championship Night Pitch' },
        { url: '/uploads/posters/city-derby-2.svg', caption: 'Pre-Match Fan Zone' },
      ],
      featured: 1,
      allowCancel: 0,
      cancelHours: 0,
      highlights: ['Cup Final Match', 'Fan Zone Opens 5 PM', 'Halftime Fireworks', 'Non-Refundable Ticket'],
      tiers: [
        { name: 'Supporters North Stand', desc: 'High-energy supporters section behind the goal', price: 3500, total: 500, rem: 87 },
        { name: 'Sideline Club Seat', desc: 'Padded midfield seats with club concourse access', price: 11500, total: 120, rem: 16 },
      ],
    },
    {
      slug: 'twilight-culinary-night-market-seattle',
      organizerId: priyaId,
      title: 'Twilight Culinary & Makers Night Market',
      subtitle: '50+ street food stalls, vinyl DJs, and local craft creators',
      description:
        'Explore the vibrant Waterfront Pier transformed into an open-air night market. Sample handmade dumplings, wood-fired tacos, artisan desserts, and browse ceramics and prints from neighborhood makers.',
      category: 'other',
      venueName: 'Pier 66 Waterfront Plaza',
      address: '2225 Alaskan Way',
      city: 'Seattle',
      dates: isoOffset({ days: 1, hours: 17, durationHours: 5 }),
      cover: '/uploads/posters/night-market.svg',
      images: [{ url: '/uploads/posters/night-market.svg', caption: 'Waterfront Night Market' }],
      featured: 0,
      allowCancel: 1,
      cancelHours: 6,
      highlights: ['Free General RSVP', '50+ Local Vendors', 'Live Vinyl DJs', 'Pet Friendly'],
      tiers: [
        { name: 'Free Community RSVP', desc: 'Complimentary entry pass (pay as you taste inside)', price: 0, total: 600, rem: 215 },
        { name: 'Tasting Flight Bundle', desc: 'Includes 5 signature tasting vouchers + tote bag', price: 3200, total: 100, rem: 22 },
      ],
    },
    {
      slug: 'rooftop-jazz-candlelight-sessions-nyc',
      organizerId: mayaId,
      title: 'Rooftop Jazz & Candlelight Sessions',
      subtitle: 'Intimate skyline sunset performance by the Marcus Cole Quartet',
      description:
        'Unwind 22 stories above Midtown as the Marcus Cole Quartet performs modern jazz classics and original compositions surrounded by warm candlelight and panoramic city views.',
      category: 'concerts',
      venueName: 'The Conservatory Rooftop',
      address: '310 Madison Ave, Penthouse',
      city: 'New York',
      dates: isoOffset({ days: 4, hours: 19, durationHours: 3 }),
      cover: '/uploads/posters/symphony-jazz.svg',
      images: [{ url: '/uploads/posters/symphony-jazz.svg', caption: 'Skyline Rooftop Stage' }],
      featured: 0,
      allowCancel: 1,
      cancelHours: 24,
      highlights: ['Intimate 120-Seat Venue', 'Full Cocktail & Mocktail Bar', '21+ Event'],
      tiers: [
        { name: 'Cocktail Table Seat', desc: 'Reserved table seating with skyline backdrop', price: 4500, total: 80, rem: 14 },
        { name: 'Front Row & Wine Flight', desc: 'Stage-side table with curated tasting flight', price: 8500, total: 24, rem: 3 },
      ],
    },
    {
      slug: 'nordic-design-architecture-expo-boston',
      organizerId: julianId,
      title: 'Nordic Design & Architecture Expo',
      subtitle: 'Sustainable materials, modular furniture & studio showcases',
      description:
        'Discover breakthrough industrial design, sustainable timber architecture, and tactile homeware from 60+ studios. Features live craft demonstrations and open portfolio reviews.',
      category: 'exhibitions',
      venueName: 'Seaport Design Center',
      address: '200 Seaport Blvd',
      city: 'Boston',
      dates: isoOffset({ days: 9, hours: 10, durationHours: 7 }),
      cover: '/uploads/posters/design-week.svg',
      images: [{ url: '/uploads/posters/design-week.svg', caption: 'Expo Main Hall' }],
      featured: 0,
      allowCancel: 1,
      cancelHours: 24,
      highlights: ['60+ Design Studios', 'Live Prototyping Demos', 'Free Entry Day Pass'],
      tiers: [
        { name: 'Expo Day Pass', desc: 'Full access to exhibition booths and talks', price: 0, total: 350, rem: 180 },
        { name: 'Pro Networking Badge', desc: 'Includes lounge access and studio directory', price: 4200, total: 80, rem: 35 },
      ],
    },
    {
      slug: 'harbor-half-marathon-los-angeles',
      organizerId: priyaId,
      title: 'Pacific Harbor Half Marathon & 5K',
      subtitle: 'Scenic coastal course with finisher medals & beachside festival',
      description:
        'Run along palm-lined oceanfront boulevards at sunrise. Every registered runner receives a chipped timing bib, breathable finisher tee, medal, and access to the post-race recovery village.',
      category: 'sports',
      venueName: 'Santa Monica Ocean Park',
      address: '1600 Ocean Front Walk',
      city: 'Los Angeles',
      dates: isoOffset({ days: 14, hours: 7, durationHours: 5 }),
      cover: '/uploads/posters/marathon.svg',
      images: [{ url: '/uploads/posters/marathon.svg', caption: 'Coastal Half Marathon Route' }],
      featured: 0,
      allowCancel: 1,
      cancelHours: 72,
      highlights: ['USATF Certified Course', 'Finisher Medal & Tee', 'Pacers & Aid Stations'],
      tiers: [
        { name: '5K Fun Run Entry', desc: 'Official bib, tee, and finisher medal', price: 3900, total: 300, rem: 95 },
        { name: 'Half Marathon Entry', desc: '13.1-mile timed coastal course + VIP recovery tent', price: 7900, total: 400, rem: 120 },
      ],
    },
    {
      slug: 'botanical-clay-ceramics-workshop-sf',
      organizerId: priyaId,
      title: 'Botanical Clay & Glazing Workshop',
      subtitle: 'Hands-on pottery evening with organic herbal tea & kiln firing',
      description:
        'Learn hand-building and botanical imprinting techniques with master ceramicist Elena Cho. All clay, tools, glazes, and final kiln firing are included — pick up your finished pieces in 2 weeks.',
      category: 'other',
      venueName: 'Mission Sunlit Studio',
      address: '2940 16th Street, Suite 2B',
      city: 'San Francisco',
      dates: isoOffset({ days: 7, hours: 18, durationHours: 3 }),
      cover: '/uploads/posters/pottery-lab.svg',
      images: [{ url: '/uploads/posters/pottery-lab.svg', caption: 'Hands-On Ceramics Bench' }],
      featured: 0,
      allowCancel: 1,
      cancelHours: 24,
      highlights: ['All Materials Included', 'Beginner Friendly', 'Small Group (16 Max)'],
      tiers: [
        { name: 'Studio Seat (All Supplies)', desc: 'Includes clay, tools, glazing, and firing for 2 pieces', price: 5800, total: 16, rem: 6 },
      ],
    },
    {
      slug: 'riverfront-indie-fest-past-chicago',
      organizerId: mayaId,
      title: 'Autumn Acoustic & Indie Showcase',
      subtitle: 'Intimate evening of folk, shoegaze, and acoustic storytellers',
      description:
        'A celebrated autumn gathering along the riverwalk featuring five rising indie bands, warm cider bars, and vinyl listening booths.',
      category: 'festivals',
      venueName: 'Lincoln Hall Pavilion',
      address: '2424 N Lincoln Ave',
      city: 'Chicago',
      dates: isoOffset({ days: -12, hours: 18, durationHours: 5 }),
      cover: '/uploads/posters/indie-fest.svg',
      images: [{ url: '/uploads/posters/indie-fest.svg', caption: 'Riverwalk Autumn Stage' }],
      featured: 0,
      allowCancel: 1,
      cancelHours: 24,
      highlights: ['5 Live Bands', 'Vinyl Listening Booths'],
      tiers: [
        { name: 'General Admission', desc: 'Full evening admission', price: 3800, total: 150, rem: 12 },
      ],
    },
  ];

  const createdEvents = [];
  for (const ev of eventsData) {
    const eventId = Number(
      insertEvent.run(
        ev.slug,
        ev.organizerId,
        ev.title,
        ev.subtitle,
        ev.description,
        ev.category,
        ev.venueName,
        ev.address,
        ev.city,
        'USA',
        ev.dates.start,
        ev.dates.end,
        ev.cover,
        ev.featured,
        ev.allowCancel,
        ev.cancelHours,
        JSON.stringify(ev.highlights)
      ).lastInsertRowid
    );

    ev.images.forEach((img, idx) => {
      insertImage.run(eventId, img.url, img.caption, idx);
    });

    const tierIds = [];
    ev.tiers.forEach((t, idx) => {
      const tid = Number(insertTier.run(eventId, t.name, t.desc, t.price, t.total, t.rem, idx).lastInsertRowid);
      tierIds.push({ id: tid, ...t });
    });

    createdEvents.push({ id: eventId, slug: ev.slug, tierIds });
  }

  // Seed 1 upcoming booking & 1 past booking for demo attendee Alex Rivera so dashboard & check-in feel alive
  const insertBooking = db.prepare(`
    INSERT INTO bookings (booking_code, user_id, event_id, status, total_cents, attendee_name, attendee_email)
    VALUES (?, ?, ?, 'confirmed', ?, ?, ?)
  `);
  const insertTicket = db.prepare(`
    INSERT INTO tickets (booking_id, event_id, ticket_tier_id, user_id, ticket_code, qr_payload, holder_name, status, checked_in_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const neonEvent = createdEvents[0];
  const upcomingBookingId = Number(
    insertBooking.run('EVB-DEMO-2026', alexId, neonEvent.id, 17800, 'Alex Rivera', 'alex@evently.demo').lastInsertRowid
  );
  for (const holder of ['Alex Rivera', 'Jordan Kim']) {
    const tCode = generateCode('EVT');
    insertTicket.run(
      upcomingBookingId,
      neonEvent.id,
      neonEvent.tierIds[1].id,
      alexId,
      tCode,
      signQrPayload(tCode, neonEvent.id),
      holder,
      'valid',
      null
    );
  }

  // Also seed a checked-in attendee on Maya's Jazz event and a past booking for Alex
  const pastEvent = createdEvents[createdEvents.length - 1];
  const pastBookingId = Number(
    insertBooking.run('EVB-PAST-9012', alexId, pastEvent.id, 3800, 'Alex Rivera', 'alex@evently.demo').lastInsertRowid
  );
  const pastTicketCode = generateCode('EVT');
  insertTicket.run(
    pastBookingId,
    pastEvent.id,
    pastEvent.tierIds[0].id,
    alexId,
    pastTicketCode,
    signQrPayload(pastTicketCode, pastEvent.id),
    'Alex Rivera',
    'checked_in',
    pastEvent.dates ? pastEvent.dates.start : new Date(Date.now() - 86400000 * 12).toISOString()
  );

  // Seed another attendee booking on Neon Pulse so Organizer Studio shows realistic registration stats
  const guestUserId = Number(
    insertUser.run('Samira Patel', 'samira@example.com', demoPass, 'attendee', null, null, null, 0).lastInsertRowid
  );
  const samiraBookingId = Number(
    insertBooking.run('EVB-VIP-4410', guestUserId, neonEvent.id, 18500, 'Samira Patel', 'samira@example.com').lastInsertRowid
  );
  const samiraCode = generateCode('EVT');
  insertTicket.run(
    samiraBookingId,
    neonEvent.id,
    neonEvent.tierIds[2].id,
    guestUserId,
    samiraCode,
    signQrPayload(samiraCode, neonEvent.id),
    'Samira Patel',
    'valid',
    null
  );
}
