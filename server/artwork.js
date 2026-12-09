import fs from 'node:fs';
import path from 'node:path';

function makePosterSvg({ title, tag, c1, c2, c3, motif }) {
  const safeTitle = String(title).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeTag = String(tag).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const motifs = {
    concert: `
      <circle cx="900" cy="180" r="240" fill="${c3}" fill-opacity="0.28"/>
      <circle cx="260" cy="540" r="200" fill="${c2}" fill-opacity="0.35"/>
      <path d="M0 490 Q 240 360 480 470 T 960 430 T 1200 480 L 1200 720 L 0 720 Z" fill="rgba(255,255,255,0.12)"/>
      <path d="M0 550 Q 300 440 600 540 T 1200 510 L 1200 720 L 0 720 Z" fill="rgba(15,23,42,0.28)"/>
      <g stroke="rgba(255,255,255,0.35)" stroke-width="4" fill="none">
        <circle cx="920" cy="230" r="70"/><circle cx="920" cy="230" r="115"/><circle cx="920" cy="230" r="160"/>
      </g>
    `,
    festival: `
      <polygon points="160,620 420,240 680,620" fill="${c3}" fill-opacity="0.3"/>
      <polygon points="480,620 760,180 1040,620" fill="rgba(255,255,255,0.18)"/>
      <circle cx="600" cy="150" r="95" fill="#FDE047" fill-opacity="0.85"/>
      <circle cx="220" cy="180" r="28" fill="rgba(255,255,255,0.5)"/>
      <circle cx="980" cy="130" r="42" fill="rgba(255,255,255,0.4)"/>
    `,
    conference: `
      <g stroke="rgba(255,255,255,0.18)" stroke-width="2">
        <line x1="120" y1="0" x2="120" y2="720"/><line x1="360" y1="0" x2="360" y2="720"/>
        <line x1="600" y1="0" x2="600" y2="720"/><line x1="840" y1="0" x2="840" y2="720"/>
        <line x1="1080" y1="0" x2="1080" y2="720"/>
        <line x1="0" y1="180" x2="1200" y2="180"/><line x1="0" y1="360" x2="1200" y2="360"/>
        <line x1="0" y1="540" x2="1200" y2="540"/>
      </g>
      <rect x="760" y="130" width="280" height="280" rx="48" fill="${c3}" fill-opacity="0.35" transform="rotate(14 900 270)"/>
      <circle cx="880" cy="300" r="110" fill="rgba(255,255,255,0.22)"/>
    `,
    exhibition: `
      <rect x="140" y="110" width="260" height="340" rx="24" fill="rgba(255,255,255,0.18)"/>
      <rect x="460" y="160" width="260" height="340" rx="24" fill="${c3}" fill-opacity="0.36"/>
      <rect x="780" y="90" width="260" height="340" rx="24" fill="rgba(255,255,255,0.25)"/>
      <circle cx="590" cy="330" r="78" fill="#FFF" fill-opacity="0.38"/>
    `,
    sports: `
      <ellipse cx="880" cy="360" rx="340" ry="200" fill="none" stroke="rgba(255,255,255,0.25)" stroke-width="18"/>
      <ellipse cx="880" cy="360" rx="230" ry="130" fill="none" stroke="${c3}" stroke-opacity="0.6" stroke-width="14"/>
      <path d="M120 580 L 420 140 L 520 140 L 220 580 Z" fill="rgba(255,255,255,0.16)"/>
      <path d="M290 580 L 590 140 L 660 140 L 360 580 Z" fill="${c3}" fill-opacity="0.28"/>
    `,
    other: `
      <circle cx="850" cy="220" r="190" fill="${c3}" fill-opacity="0.32"/>
      <rect x="180" y="140" width="220" height="220" rx="60" fill="rgba(255,255,255,0.18)" transform="rotate(-12 290 250)"/>
      <circle cx="380" cy="500" r="150" fill="rgba(255,255,255,0.14)"/>
    `,
  };

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720" width="1200" height="720">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="55%" stop-color="${c2}"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
    <linearGradient id="overlay" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="rgba(15,23,42,0.05)"/>
      <stop offset="100%" stop-color="rgba(15,23,42,0.68)"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="720" fill="url(#bg)"/>
  ${motifs[motif] || motifs.other}
  <rect width="1200" height="720" fill="url(#overlay)"/>
  <rect x="72" y="72" width="${Math.max(160, safeTag.length * 14 + 48)}" height="44" rx="22" fill="rgba(255,255,255,0.2)"/>
  <text x="96" y="101" font-family="system-ui, -apple-system, sans-serif" font-size="20" font-weight="700" fill="#ffffff" letter-spacing="1.5">${safeTag.toUpperCase()}</text>
  <text x="72" y="590" font-family="system-ui, -apple-system, sans-serif" font-size="56" font-weight="800" fill="#ffffff">${safeTitle}</text>
  <text x="72" y="642" font-family="system-ui, -apple-system, sans-serif" font-size="24" font-weight="500" fill="rgba(255,255,255,0.78)">EVENTLY VERIFIED EXPERIENCE</text>
</svg>`;
}

export function ensurePosterAssets(uploadsDir) {
  const postersDir = path.join(uploadsDir, 'posters');
  fs.mkdirSync(postersDir, { recursive: true });

  const specs = [
    { file: 'neon-pulse.svg', title: 'Neon Pulse Arena Tour', tag: 'Live Concert', c1: '#ff2e63', c2: '#7c3aed', c3: '#f59e0b', motif: 'concert' },
    { file: 'neon-pulse-2.svg', title: 'Main Stage & Light Show', tag: 'Stage Preview', c1: '#7c3aed', c2: '#2563eb', c3: '#ec4899', motif: 'concert' },
    { file: 'neon-pulse-3.svg', title: 'VIP Skybox Lounge', tag: 'VIP Experience', c1: '#ec4899', c2: '#be185d', c3: '#fbbf24', motif: 'concert' },
    { file: 'solstice-fest.svg', title: 'Solstice Music & Arts', tag: '3-Day Festival', c1: '#f97316', c2: '#db2777', c3: '#fde047', motif: 'festival' },
    { file: 'solstice-fest-2.svg', title: 'Sunset Meadow Stage', tag: 'Outdoor Grounds', c1: '#eab308', c2: '#ea580c', c3: '#f43f5e', motif: 'festival' },
    { file: 'ai-summit.svg', title: 'FutureCraft AI Summit', tag: 'Tech Conference', c1: '#0ea5e9', c2: '#4f46e5', c3: '#22d3ee', motif: 'conference' },
    { file: 'ai-summit-2.svg', title: 'Keynote Auditorium', tag: 'Main Hall', c1: '#312e81', c2: '#0284c7', c3: '#38bdf8', motif: 'conference' },
    { file: 'lumina-art.svg', title: 'Lumina: Light & Motion', tag: 'Immersive Art', c1: '#14b8a6', c2: '#6366f1', c3: '#f472b6', motif: 'exhibition' },
    { file: 'lumina-art-2.svg', title: 'Sculpture Pavilion', tag: 'Gallery Wing', c1: '#8b5cf6', c2: '#0d9488', c3: '#fcd34d', motif: 'exhibition' },
    { file: 'city-derby.svg', title: 'Metro FC Championship', tag: 'Championship', c1: '#10b981', c2: '#0369a1', c3: '#a3e635', motif: 'sports' },
    { file: 'city-derby-2.svg', title: 'Stadium Fan Zone', tag: 'Matchday', c1: '#059669', c2: '#1d4ed8', c3: '#facc15', motif: 'sports' },
    { file: 'night-market.svg', title: 'Twilight Culinary Market', tag: 'Food & Culture', c1: '#f43f5e', c2: '#f59e0b', c3: '#fb7185', motif: 'other' },
    { file: 'symphony-jazz.svg', title: 'Rooftop Jazz Sessions', tag: 'Acoustic Live', c1: '#6366f1', c2: '#ec4899', c3: '#fbbf24', motif: 'concert' },
    { file: 'design-week.svg', title: 'Nordic Design Expo', tag: 'Exhibition', c1: '#ec4899', c2: '#8b5cf6', c3: '#2dd4bf', motif: 'exhibition' },
    { file: 'marathon.svg', title: 'Harbor Half Marathon', tag: 'Athletics', c1: '#06b6d4', c2: '#3b82f6', c3: '#34d399', motif: 'sports' },
    { file: 'pottery-lab.svg', title: 'Botanical Clay Workshop', tag: 'Workshop', c1: '#d97706', c2: '#b45309', c3: '#34d399', motif: 'other' },
    { file: 'indie-fest.svg', title: 'Riverfront Indie Fest', tag: 'Music Festival', c1: '#8b5cf6', c2: '#f43f5e', c3: '#fde047', motif: 'festival' },
    { file: 'climate-forum.svg', title: 'CleanTech Builders Forum', tag: 'Conference', c1: '#059669', c2: '#0f766e', c3: '#38bdf8', motif: 'conference' },
  ];

  for (const spec of specs) {
    const dest = path.join(postersDir, spec.file);
    if (!fs.existsSync(dest)) {
      fs.writeFileSync(dest, makePosterSvg(spec), 'utf8');
    }
  }
}
