// Renders the TogoPulse app icons from src/theme/brandMark.js into assets/.
//
//   node scripts/brand/build-icons.js
//
// Needs Playwright with Chromium (`npm i -D playwright && npx playwright install chromium`
// if it is not already on your machine). Outputs:
//   assets/icon.png                     1024 px, iOS / store icon (full bleed; iOS rounds the corners)
//   assets/android-icon-background.png  1024 px, adaptive icon background
//   assets/android-icon-foreground.png  1024 px, adaptive icon foreground (inside the safe zone)
//   assets/android-icon-monochrome.png  1024 px, themed icon (Android 13+), white on transparent
//   assets/favicon.png                  48 px, web
//   assets/brand/play-store-icon-512.png  512 px, the Google Play listing icon
//   assets/brand/togopulse-icon.svg     the icon as SVG, for the store listing and print

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const mark = require('../../src/theme/brandMark');
const { palette } = require('../../src/theme/palette');

const ROOT = path.join(__dirname, '..', '..');
const out = (f) => path.join(ROOT, 'assets', f);
const S = mark.size;
const GOLD = palette.gold.DEFAULT;
const GOLD_DEEP = palette.gold[600];
const RED = palette.scarlet.DEFAULT;

// Forest gradient with the app's kente motif, faint, in gold.
function background({ pattern = true } = {}) {
  const t = 64; // tile
  const h = t / 2;
  return `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${palette.forest[500]}"/>
      <stop offset="0.55" stop-color="${palette.forest[700]}"/>
      <stop offset="1" stop-color="${palette.forest[900]}"/>
    </linearGradient>
    <pattern id="kente" patternUnits="userSpaceOnUse" width="${t}" height="${t}">
      <path d="M0 ${h} L${t / 4} ${t / 4} L${h} ${h} L${(3 * t) / 4} ${t / 4} L${t} ${h}" stroke="${GOLD}" stroke-width="3" fill="none"/>
      <path d="M${h} ${h + 7} L${h + 9} ${h + 16} L${h} ${h + 25} L${h - 9} ${h + 16} Z" fill="${GOLD}"/>
    </pattern>
  </defs>
  <rect width="${S}" height="${S}" fill="url(#bg)"/>
  ${pattern ? `<rect width="${S}" height="${S}" fill="url(#kente)" opacity="0.07"/>` : ''}`;
}

// The mark in colour. `pulse: false` drops the line (tiny sizes).
function colourMark({ pulse = true, shadow = true } = {}) {
  return `
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${GOLD}"/>
      <stop offset="1" stop-color="${GOLD_DEEP}"/>
    </linearGradient>
    <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="14" stdDeviation="18" flood-color="#000" flood-opacity="0.28"/>
    </filter>
  </defs>
  ${pulse ? `<path d="${mark.pulse}" fill="none" stroke="${GOLD}" stroke-width="${mark.pulseWidth}" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
  <g ${shadow ? 'filter="url(#shadow)"' : ''}>
    <path d="${mark.pin}" fill="url(#gold)" stroke="url(#gold)" stroke-width="${mark.pinStroke}" stroke-linejoin="round"/>
    <circle cx="${mark.disc.cx}" cy="${mark.disc.cy}" r="${mark.disc.r}" fill="${RED}"/>
    <path d="${mark.star}" fill="#FFFFFF"/>
  </g>`;
}

// One colour, for Android's themed icons: pin with the disc cut out, star inside.
function monoMark() {
  return `
  <defs>
    <mask id="cut">
      <rect width="${S}" height="${S}" fill="#fff"/>
      <circle cx="${mark.disc.cx}" cy="${mark.disc.cy}" r="${mark.disc.r}" fill="#000"/>
      <path d="${mark.star}" fill="#fff"/>
    </mask>
  </defs>
  <path d="${mark.pulse}" fill="none" stroke="#fff" stroke-width="${mark.pulseWidth}" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="${mark.pin}" fill="#fff" stroke="#fff" stroke-width="${mark.pinStroke}" stroke-linejoin="round" mask="url(#cut)"/>`;
}

const scaled = (inner, k) => `<g transform="translate(${(S * (1 - k)) / 2} ${(S * (1 - k)) / 2}) scale(${k})">${inner}</g>`;
const svg = (body, { rounded = 0 } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${
    rounded ? `<defs><clipPath id="round"><rect width="${S}" height="${S}" rx="${rounded}"/></clipPath></defs><g clip-path="url(#round)">${body}</g>` : body
  }</svg>`;

// Android adaptive icons: launchers mask to as little as the central 66/108 of the canvas.
const SAFE = 0.72;

const ICONS = [
  { file: 'icon.png', px: 1024, svg: svg(background() + colourMark()) },
  // Google Play wants a 32-bit PNG (with alpha) here.
  { file: 'brand/play-store-icon-512.png', px: 512, svg: svg(background() + colourMark()), rgba: true },
  { file: 'android-icon-background.png', px: 1024, svg: svg(background()) },
  { file: 'android-icon-foreground.png', px: 1024, svg: svg(scaled(colourMark(), SAFE)), transparent: true },
  { file: 'android-icon-monochrome.png', px: 1024, svg: svg(scaled(monoMark(), SAFE)), transparent: true },
  // Native splash (app.json → expo-splash-screen): the bare mark, no shadow, on the plugin's forest background.
  { file: 'splash-icon.png', px: 1024, svg: svg(scaled(colourMark({ shadow: false }), mark.splashScale)), transparent: true },
  { file: 'favicon.png', px: 48, svg: svg(background({ pattern: false }) + scaled(colourMark({ pulse: false, shadow: false }), 1.2), { rounded: 220 }), transparent: true },
];

(async () => {
  fs.mkdirSync(out('brand'), { recursive: true });
  fs.writeFileSync(out('brand/togopulse-icon.svg'), `${ICONS[0].svg}\n`);
  const browser = await chromium.launch();
  for (const icon of ICONS) {
    const page = await browser.newPage({ viewport: { width: icon.px, height: icon.px }, deviceScaleFactor: 1 });
    const img = icon.svg.replace(`width="${S}" height="${S}"`, `width="${icon.px}" height="${icon.px}"`);
    if (icon.rgba) {
      // Screenshots of opaque images come out as 24-bit RGB; a canvas always encodes RGBA.
      const dataUrl = await page.evaluate(async (markup) => {
        const el = new Image();
        el.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
        await el.decode();
        const canvas = document.createElement('canvas');
        canvas.width = el.width;
        canvas.height = el.height;
        canvas.getContext('2d').drawImage(el, 0, 0);
        return canvas.toDataURL('image/png');
      }, img);
      fs.writeFileSync(out(icon.file), Buffer.from(dataUrl.split(',')[1], 'base64'));
      await page.close();
      console.log(`assets/${icon.file}`);
      continue;
    }
    await page.setContent(`<html><body style="margin:0;background:transparent">${img}</body></html>`);
    await page.screenshot({ path: out(icon.file), omitBackground: !!icon.transparent, clip: { x: 0, y: 0, width: icon.px, height: icon.px } });
    await page.close();
    console.log(`assets/${icon.file}`);
  }
  await browser.close();
})();
