// Draws the "by psyclone" badge: the header cyclone, side on, in one line of text.
// Run `node scripts/mark.mjs` after a change, then copy by-psyclone*.svg to the other sites.
import { writeFileSync } from 'node:fs';

const TAU = Math.PI * 2;
const [H, CY, PITCH, R] = [28, 14.5, 8.6, 38];
const [CYCLE, FROM, TO, STEPS] = [9, 0.4, 4.2, 36]; // seconds: whirl from 0.4 to 4.2, then rest
const [GREEN, BLUE, GREY] = ['#7ee787', '#6cc7f5', '#93a0b0'];
const n = (v) => +v.toFixed(1);
const ease = (x) => x * x * x * (x * (6 * x - 15) + 10);
const clamp = (x) => Math.min(1, Math.max(0, x));
// How far into the whirl: 0 at rest, 1 at full speed.
const whirl = (x, power) => Math.max(0, Math.sin(Math.PI * x)) ** power;

function draw({ by, moving }) {
  const W = by ? 126 : 98;
  const CX = by ? 77 : 49;
  const css = [];
  const text = [];

  // The resting pose is in attributes, so the word still reads if styles are blocked.
  function glyph(id, ch, fill, rest, pose) {
    const [x, y, s, o] = rest;
    if (!moving && !o) return;
    text.push(`<text id="${id}" fill="${fill}" transform="translate(${n(x)} ${n(y)}) scale(${s})" opacity="${o}">${ch.replace('<', '&lt;').replace('>', '&gt;')}</text>`);
    if (!moving) return;
    const key = ([kx, ky, ks, ko]) => `{transform:translate(${n(kx)}px,${n(ky)}px) scale(${n(ks)});opacity:${n(ko)}}`;
    const keys = Array.from({ length: STEPS + 1 }, (_, k) => {
      const at = FROM + ((TO - FROM) * k) / STEPS;
      return `${n((at / CYCLE) * 100)}%${key(pose(k / STEPS))}`;
    });
    css.push(`@keyframes ${id}{0%,100%${key(rest)}${keys.join('')}}#${id}{animation:${id} ${CYCLE}s linear infinite}`);
  }

  [...'{}<>/;*#~$'].forEach((ch, i) => {
    const radius = R * (0.8 + ((i * 37) % 50) / 100);
    glyph(`s${i}`, ch, i % 3 ? BLUE : GREY, [CX, CY, 0.8, 0], (u) => {
      const angle = i * 2.399963 + TAU * (3 + (i % 2)) * ease(u);
      const depth = Math.sin(angle);
      return [CX + Math.cos(angle) * radius, CY + depth * 5, 0.8 + depth * 0.2, whirl(u, 0.7) * (0.2 + (depth + 1) * 0.36)];
    });
  });

  // At rest the word sits on the front of the ring. As it spins up, the letters fan out all the way round.
  [...'psyclone'].forEach((ch, i) => {
    const x = (i - 3.5) * PITCH;
    const home = Math.acos(x / R);
    const spread = Math.PI / 2 + ((3.5 - i) * TAU) / 8;
    glyph(`l${i}`, ch, GREEN, [CX + x, CY, 1, 1], (u) => {
      const v = clamp((u - 0.012 * (7 - i)) / 0.9);
      const w = whirl(v, 0.8);
      const angle = home + (spread - home) * Math.min(1, w * 1.25) + TAU * 2 * ease(v);
      const depth = Math.sin(angle);
      return [CX + Math.cos(angle) * R * (1 + 0.12 * w * Math.sin(i * 2.4)), CY + depth * 4.5 * w, 1 + depth * 0.25 * w, 1 - w + w * (0.22 + (depth + 1) * 0.39)];
    });
  });

  const label = by ? 'by psyclone' : 'psyclone';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${label}">`
    + (moving ? `<style>${css.join('')}@media(prefers-reduced-motion:reduce){*{animation:none!important}}</style>` : '')
    + `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="6" fill="#0a0d12" stroke="#273140"/>`
    + '<g font-family="ui-monospace,Consolas,Menlo,monospace" font-weight="600" font-size="14" text-anchor="middle" dominant-baseline="central">'
    + (by ? `<text x="18" y="${CY}" fill="${GREY}">by</text>` : '')
    + `${text.join('')}</g></svg>\n`;
}

for (const by of [true, false]) {
  for (const moving of [true, false]) {
    const file = `${by ? 'by-' : ''}psyclone${moving ? '' : '-still'}.svg`;
    writeFileSync(new URL(`../public/${file}`, import.meta.url), draw({ by, moving }));
  }
}
