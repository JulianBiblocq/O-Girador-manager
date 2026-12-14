/**
 * Générateur d'avatars xylogravure Cordel variés en SVG data-URI pour les 20 membres Démo.
 * Zéro dépendance externe, contraste gravure sur bois et motifs distincts par pupitre/membre.
 */

const PALETTES = [
  { bg: '#f4ecd8', accent: '#c05621', ink: '#181716' },
  { bg: '#efe4c8', accent: '#2d6a4f', ink: '#181716' },
  { bg: '#f6ead4', accent: '#8b2a1a', ink: '#181716' },
  { bg: '#ece1c6', accent: '#1d4e89', ink: '#181716' },
  { bg: '#f3e5c3', accent: '#7c4d12', ink: '#181716' },
  { bg: '#f0e7d5', accent: '#5a3d7a', ink: '#181716' }
];

const MOTIFS = [
  (accent) => `<circle cx="60" cy="40" r="18" fill="${accent}" opacity="0.22"/><path d="M60 16 L64 26 L74 26 L66 32 L69 42 L60 36 L51 42 L54 32 L46 26 L56 26 Z" fill="${accent}" stroke="#181716" stroke-width="2"/>`,
  (accent) => `<path d="M22 44 Q41 26 60 44 Q79 62 98 44" fill="none" stroke="${accent}" stroke-width="4"/><path d="M22 56 Q41 38 60 56 Q79 74 98 56" fill="none" stroke="#181716" stroke-width="2" stroke-dasharray="4 3"/>`,
  (accent) => `<rect x="36" y="20" width="48" height="34" rx="4" fill="${accent}" opacity="0.22" stroke="#181716" stroke-width="2.5"/><path d="M40 20 L52 54 M68 20 L80 54 M52 20 L40 54 M80 20 L68 54" stroke="#181716" stroke-width="2"/>`,
  (accent) => `<polygon points="60,16 82,38 60,60 38,38" fill="${accent}" opacity="0.25" stroke="#181716" stroke-width="2.5"/><circle cx="60" cy="38" r="7" fill="${accent}" stroke="#181716" stroke-width="2"/>`,
  (accent) => `<path d="M44 22 C36 34 36 46 44 56 C56 52 62 46 62 39 C62 32 56 26 44 22 Z" fill="${accent}" stroke="#181716" stroke-width="2"/><circle cx="76" cy="30" r="5" fill="#181716"/><circle cx="82" cy="46" r="3" fill="${accent}"/>`,
  (accent) => `<path d="M30 52 L60 18 L90 52 Z" fill="${accent}" opacity="0.22" stroke="#181716" stroke-width="2.5"/><line x1="60" y1="18" x2="60" y2="52" stroke="#181716" stroke-width="2" stroke-dasharray="3 2"/>`
];

function hashSeed(input) {
  let hash = 0;
  const str = String(input || 'cordel');
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/**
 * Construit un portrait SVG xylogravure unique à partir du nom et de l'identifiant du membre.
 */
export function buildDemoXyloAvatarDataUri(prenom = '', nom = '', seedKey = '') {
  const hash = hashSeed(`${seedKey}_${prenom}_${nom}`);
  const palette = PALETTES[hash % PALETTES.length];
  const motifFn = MOTIFS[(hash >> 2) % MOTIFS.length];
  const initials = `${(prenom || 'M').trim().charAt(0)}${(nom || '').trim().charAt(0)}`.toUpperCase();
  const dashOffset = (hash % 7) + 2;

  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">',
    `<rect width="120" height="120" fill="${palette.bg}"/>`,
    `<rect x="6" y="6" width="108" height="108" rx="8" fill="none" stroke="${palette.ink}" stroke-width="3"/>`,
    `<rect x="12" y="12" width="96" height="96" rx="5" fill="none" stroke="${palette.accent}" stroke-width="2" stroke-dasharray="6 ${dashOffset}"/>`,
    motifFn(palette.accent),
    `<rect x="24" y="68" width="72" height="32" rx="4" fill="${palette.ink}"/>`,
    `<text x="60" y="91" text-anchor="middle" font-family="Georgia,serif" font-size="22" font-weight="900" letter-spacing="2" fill="${palette.bg}">${initials}</text>`,
    '</svg>'
  ].join('');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
