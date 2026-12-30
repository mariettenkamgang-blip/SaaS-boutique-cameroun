// Génère les visuels des produits de la boutique de démonstration (SVG).
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve('public/images');
fs.mkdirSync(outDir, { recursive: true });

function pattern(kind, c) {
  let s = '';
  if (kind === 'diamonds') {
    for (let y = -1; y < 14; y++) {
      for (let x = -1; x < 11; x++) {
        const cx = x * 88 + (y % 2 ? 44 : 0);
        const cy = y * 88 + 20;
        const r = 33;
        const fill = (x + y) % 2 ? c.accent : c.accent2;
        s += `<rect x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" rx="6" transform="rotate(45 ${cx} ${cy})" fill="${fill}" opacity="0.9"/>`;
        s += `<circle cx="${cx}" cy="${cy}" r="7" fill="${c.dark}" opacity="0.75"/>`;
      }
    }
  } else if (kind === 'waves') {
    for (let y = -30; y < 1060; y += 58) {
      let d = `M -40 ${y}`;
      for (let x = -40; x < 840; x += 80) d += ' q 20 -30 40 0 t 40 0';
      const col = Math.round(y / 58) % 2 ? c.accent : c.accent2;
      s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="13" stroke-linecap="round" opacity="0.9"/>`;
    }
  } else if (kind === 'dots') {
    for (let y = -1; y < 16; y++) {
      for (let x = -1; x < 12; x++) {
        const cx = x * 76 + (y % 2 ? 38 : 0);
        const cy = y * 72 + 16;
        const col = (x + y) % 2 ? c.accent : c.accent2;
        s += `<circle cx="${cx}" cy="${cy}" r="24" fill="${col}" opacity="0.9"/>`;
        s += `<circle cx="${cx}" cy="${cy}" r="7" fill="${c.dark}" opacity="0.65"/>`;
      }
    }
  } else if (kind === 'stripes') {
    s += `<g transform="rotate(-28 400 500)">`;
    for (let x = -900; x < 1300; x += 62) {
      const col = ((x + 900) / 62) % 2 === 0 ? c.accent : c.accent2;
      s += `<rect x="${x}" y="-300" width="24" height="1600" fill="${col}" opacity="0.88"/>`;
    }
    s += `</g>`;
  } else if (kind === 'circles') {
    const rings = [430, 340, 250, 160, 80];
    rings.forEach((r, i) => {
      const col = i % 2 ? c.accent : c.accent2;
      s += `<circle cx="410" cy="470" r="${r}" fill="none" stroke="${col}" stroke-width="26" opacity="0.85"/>`;
    });
    s += `<circle cx="410" cy="470" r="42" fill="${c.dark}" opacity="0.8"/>`;
    s += `<circle cx="120" cy="900" r="150" fill="${c.accent2}" opacity="0.35"/>`;
  } else if (kind === 'chevrons') {
    for (let y = -40; y < 1080; y += 76) {
      let d = `M -60 ${y}`;
      for (let x = -60; x < 880; x += 80) d += ' l 40 44 l 40 -44';
      const col = Math.round(y / 76) % 2 ? c.accent : c.accent2;
      s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="14" stroke-linejoin="round" opacity="0.9"/>`;
    }
  } else if (kind === 'lozenges') {
    for (let y = -1; y < 12; y++) {
      for (let x = -1; x < 9; x++) {
        const cx = x * 104 + (y % 2 ? 52 : 0);
        const cy = y * 104 + 30;
        const col = (x + y) % 2 ? c.accent : c.accent2;
        s += `<ellipse cx="${cx}" cy="${cy}" rx="38" ry="58" transform="rotate(35 ${cx} ${cy})" fill="${col}" opacity="0.88"/>`;
        s += `<ellipse cx="${cx}" cy="${cy}" rx="14" ry="26" transform="rotate(35 ${cx} ${cy})" fill="${c.dark}" opacity="0.6"/>`;
      }
    }
  } else if (kind === 'grid') {
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 8; x++) {
        const col = (x + y) % 2 ? c.accent : c.accent2;
        s += `<rect x="${x * 100 + 4}" y="${y * 100 + 4}" width="92" height="92" rx="14" fill="${col}" opacity="0.72"/>`;
        s += `<rect x="${x * 100 + 33}" y="${y * 100 + 33}" width="34" height="34" rx="8" fill="${c.dark}" opacity="0.55"/>`;
      }
    }
  }
  return s;
}

const products = [
  { file: 'p1.svg', kind: 'diamonds', bg: ['#F7E8DA', '#E7B38C'], c: { accent: '#C1440E', accent2: '#8C2F0D', dark: '#3F1607' } },
  { file: 'p2.svg', kind: 'waves', bg: ['#0E3B2E', '#1D6B52'], c: { accent: '#E9C46A', accent2: '#F4E3B2', dark: '#06231B' } },
  { file: 'p3.svg', kind: 'dots', bg: ['#1B2A52', '#3C4F8C'], c: { accent: '#F2B5A7', accent2: '#FFE8DC', dark: '#0C1530' } },
  { file: 'p4.svg', kind: 'stripes', bg: ['#E3A008', '#F4CE6A'], c: { accent: '#3B2A12', accent2: '#FFF3D0', dark: '#6B4B12' } },
  { file: 'p5.svg', kind: 'circles', bg: ['#5B2333', '#9C3D5A'], c: { accent: '#F7C9D3', accent2: '#FFE9EF', dark: '#36121D' } },
  { file: 'p6.svg', kind: 'chevrons', bg: ['#0F5E63', '#2A9D8F'], c: { accent: '#F4E9CD', accent2: '#E9D8A6', dark: '#083A3E' } },
  { file: 'p7.svg', kind: 'lozenges', bg: ['#8C1C13', '#C0392B'], c: { accent: '#F6E7D8', accent2: '#FFD9C2', dark: '#4A0E0A' } },
  { file: 'p8.svg', kind: 'grid', bg: ['#223A6B', '#4A6FA5'], c: { accent: '#E9C46A', accent2: '#F6E7C8', dark: '#101F3D' } },
];

for (const p of products) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.bg[0]}"/><stop offset="1" stop-color="${p.bg[1]}"/></linearGradient>
<radialGradient id="vg" cx="50%" cy="42%" r="78%"><stop offset="52%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.4"/></radialGradient>
</defs>
<rect width="800" height="1000" fill="url(#bg)"/>
<g>${pattern(p.kind, p.c)}</g>
<rect width="800" height="1000" fill="url(#vg)"/>
</svg>`;
  fs.writeFileSync(path.join(outDir, p.file), svg);
}

console.log(`Images générées : ${products.length} fichiers dans public/images`);
