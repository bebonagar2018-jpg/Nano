'use strict';
// Sector icons (inline SVG, stroke = currentColor). Used as safe default thumbnails: they never reveal a business.
const P = {
  food: 'M5 8h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5V8z M17 9h2a2 2 0 0 1 0 4h-2 M7 3v2 M11 3v2',
  retail: 'M4 9l1-5h14l1 5 M4 9h16v11H4z M9 20v-6h6v6',
  services: 'M14.5 6.5a4 4 0 0 0 5 5L10 21a2.1 2.1 0 0 1-3-3l9.5-9.5z',
  manufacturing: 'M3 20V10l6 4V10l6 4V5h3v15z',
  trading: 'M4 8l8-4 8 4v8l-8 4-8-4z M4 8l8 4 8-4 M12 12v8',
  health: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  education: 'M2 9l10-5 10 5-10 5z M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5',
  digital: 'M3 5h18v11H3z M8 20h8 M12 16v4',
  dormant: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 13h7 M9 17h7',
};
const icon = (slug, size = 28) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[slug] || P.services}"/></svg>`;
module.exports = { icon };
