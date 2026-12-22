/**
 * Generates PNG app icons from the SVG calendar icon.
 *
 * Run: node scripts/generate-icons.mjs
 * Requires: sharp (npm install --save-dev sharp)
 *
 * Re-run this script whenever the brand icon (src/app/icon.svg) changes.
 */
import sharp from 'sharp';
import { mkdirSync } from 'fs';

const TEAL = '#268596';
const TEAL_DARK = '#1f6377';
const WHITE = '#ffffff';

function calendarSvg(canvasSize, calendarScale) {
  // The calendar elements are defined in a 24×24 coordinate space.
  // calendarScale: 1.0 for standard icons, 0.7 for maskable (keeps within circular safe zone).
  const cx = 12;
  const cy = 12;
  const transform = calendarScale !== 1
    ? `transform="translate(${cx},${cy}) scale(${calendarScale}) translate(${-cx},${-cy})"`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${canvasSize}" height="${canvasSize}">
  <rect width="24" height="24" fill="${TEAL}"/>
  <g ${transform}>
    <rect x="3" y="4" width="18" height="18" rx="3" fill="${TEAL}"/>
    <rect x="3" y="4" width="18" height="6" rx="3" fill="${TEAL_DARK}"/>
    <rect x="7" y="2" width="2" height="4" rx="1" fill="${WHITE}"/>
    <rect x="15" y="2" width="2" height="4" rx="1" fill="${WHITE}"/>
    <rect x="7" y="13" width="2" height="2" rx="0.5" fill="${WHITE}"/>
    <rect x="11" y="13" width="2" height="2" rx="0.5" fill="${WHITE}"/>
    <rect x="15" y="13" width="2" height="2" rx="0.5" fill="${WHITE}"/>
    <rect x="7" y="17" width="2" height="2" rx="0.5" fill="${WHITE}"/>
    <rect x="11" y="17" width="2" height="2" rx="0.5" fill="${WHITE}"/>
    <rect x="15" y="17" width="2" height="2" rx="0.5" fill="${WHITE}"/>
  </g>
</svg>`;
}

const icons = [
  // Standard icons: calendar at full scale (1.0); solid teal background bleeds to edge.
  { size: 192,  file: 'public/icons/icon-192.png',          scale: 1.0 },
  { size: 512,  file: 'public/icons/icon-512.png',          scale: 1.0 },
  // Maskable: calendar scaled to 70% so it stays within Android's circular safe zone (40% radius).
  { size: 512,  file: 'public/icons/icon-maskable-512.png', scale: 0.7 },
  // Apple touch icon (180×180, standard scale).
  { size: 180,  file: 'public/icons/apple-touch-icon.png',  scale: 1.0 },
];

mkdirSync('public/icons', { recursive: true });

for (const { size, file, scale } of icons) {
  // Render at 512 for quality, then resize to target size.
  const svgBuffer = Buffer.from(calendarSvg(512, scale));
  await sharp(svgBuffer)
    .resize(size, size, { fit: 'fill' })
    .png({ compressionLevel: 9, quality: 100 })
    .toFile(file);
  console.log(`✓ ${file} (${size}×${size})`);
}

console.log('\nAll icons generated in public/icons/');
