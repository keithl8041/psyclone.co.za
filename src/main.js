import { createShell, THEMES } from './shell.js';
import { cyclone } from './cyclone.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const data = JSON.parse($('data').textContent);
const names = data.projects.map((p) => p.name);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const say = (s) => { $('live').textContent = s; };
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
root.classList.add('has-js');

/* Header cyclone: runs only while it can be seen. */
const storm = cyclone($('cyclone'), names, { still: calm });
let seen = true;
const update = () => (seen && !document.hidden ? storm.start() : storm.stop());
new IntersectionObserver(([e]) => { seen = e.isIntersecting; update(); }).observe($('cyclone'));
document.addEventListener('visibilitychange', update);
addEventListener('pointermove', (e) => storm.lean((e.clientX / innerWidth) * 2 - 1), { passive: true });

/* Themes and scanlines */
function setTheme(name) {
  root.dataset.theme = name;
  $('theme-name').textContent = name;
  store.set('theme', name);
  storm.refresh();
}
const nextTheme = () => setTheme(THEMES[(THEMES.indexOf(root.dataset.theme) + 1) % THEMES.length]);
if (THEMES.includes(store.get('theme'))) setTheme(store.get('theme'));
$('btn-theme').addEventListener('click', nextTheme);

function setScan(on) {
  root.classList.toggle('scanlines', on);
  $('btn-scan').setAttribute('aria-pressed', on);
  store.set('scan', on ? '1' : '');
}
if (store.get('scan')) setScan(true);
$('btn-scan').addEventListener('click', () => setScan(!root.classList.contains('scanlines')));

/* /compact, also linkable as ?view=compact */
function setCompact(on) {
  root.classList.toggle('compact', on);
  $('btn-compact').setAttribute('aria-pressed', on);
  const url = new URL(location.href);
  if (on) url.searchParams.set('view', 'compact'); else url.searchParams.delete('view');
  history.replaceState(null, '', url);
  meter();
}
$('btn-compact').addEventListener('click', () => setCompact(!root.classList.contains('compact')));

/* Token view: swaps text nodes for coloured chunks, and puts the originals back. */
let swapped = [];
function setTokens(on) {
  for (const [wrapper, node] of swapped) wrapper.replaceWith(node);
  swapped = [];
  if (on) {
    let n = 0;
    for (const area of document.querySelectorAll('.hero-text, .card')) {
      const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT, (node) =>
        node.data.trim() && !node.parentElement.closest('button, .sr') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      for (const node of nodes) {
        const wrapper = document.createElement('span');
        for (const bit of node.data.match(/\s?\p{L}{1,5}|\s?\p{N}{1,3}|\s?[^\s\p{L}\p{N}]|\s+/gu) ?? []) {
          const span = document.createElement('span');
          span.className = `tok t${n++ % 5}`;
          span.textContent = bit;
          wrapper.append(span);
        }
        node.replaceWith(wrapper);
        swapped.push([wrapper, node]);
      }
    }
  }
  $('btn-tokens').setAttribute('aria-pressed', on);
  $('token-note').hidden = !on;
}
const tokensOn = () => $('btn-tokens').getAttribute('aria-pressed') === 'true';
$('btn-tokens').addEventListener('click', () => setTokens(!tokensOn()));

/* Context meter */
const cards = [...document.querySelectorAll('.card')];
const total = cards.reduce((n, c) => n + Number(c.dataset.tokens), 0);
function meter() {
  const used = Math.round(cards.reduce((n, c) => {
    const box = c.getBoundingClientRect();
    const part = Math.min(1, Math.max(0, (innerHeight - box.top) / (box.height || 1)));
    return n + part * Number(c.dataset.tokens);
  }, 0));
  $('meter-fill').style.width = `${(used / total) * 100}%`;
  $('meter-text').textContent = `context ~${used} / ~${total} tokens`;
}
let queued = false;
const queueMeter = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; meter(); });
};
addEventListener('scroll', queueMeter, { passive: true });
addEventListener('resize', queueMeter);
if (new URLSearchParams(location.search).get('view') === 'compact') setCompact(true);
meter();

/* Copy a project's permanent link */
for (const button of document.querySelectorAll('.copy')) {
  const label = button.textContent;
  button.addEventListener('click', async () => {
    const link = `${data.site}/#${button.dataset.id}`;
    try {
      await navigator.clipboard.writeText(link);
      button.textContent = 'copied';
      say('Link copied');
    } catch {
      button.textContent = link;
      say(`Could not copy. The link is ${link}`);
      return;
    }
    setTimeout(() => { button.textContent = label; }, 1500);
  });
}

/* Shell */
const shell = createShell(data);
const input = $('shell-in');
const out = $('shell-out');
const history_ = [];
let at = 0;

function print(text, className) {
  const line = document.createElement('pre');
  line.textContent = text;
  if (className) line.className = className;
  out.append(line);
  out.scrollTop = out.scrollHeight;
}
function toggleShell(open) {
  $('shell-body').hidden = !open;
  $('shell-toggle').setAttribute('aria-expanded', open);
  if (open) {
    if (!out.childElementCount) print('Welcome to psyclone. Try: help');
    input.focus();
  } else $('shell-toggle').focus();
}
const effects = {
  open: (e) => window.open(e.url, '_blank', 'noopener'),
  theme: (e) => { if (e.name) setTheme(e.name); else { nextTheme(); print(`theme: ${root.dataset.theme}`); } },
  clear: () => out.replaceChildren(),
  close: () => toggleShell(false),
  tokens: () => setTokens(!tokensOn()),
  compact: () => setCompact(!root.classList.contains('compact')),
};
$('shell-toggle').addEventListener('click', () => toggleShell($('shell-body').hidden));
$('shell-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const line = input.value;
  input.value = '';
  print(`$ ${line}`, 'cmd');
  if (line.trim()) history_.push(line);
  at = history_.length;
  const { out: text, effect } = shell.run(line);
  if (text) print(text);
  if (effect) effects[effect.type](effect);
});
input.addEventListener('keydown', (e) => {
  if (e.key === 'Tab' && !e.shiftKey) {
    // Only take over Tab when it completes something, so keyboard users are never trapped.
    const done = shell.complete(input.value);
    if (done !== input.value) { e.preventDefault(); input.value = done; }
  } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && history_.length) {
    e.preventDefault();
    at = Math.min(history_.length, Math.max(0, at + (e.key === 'ArrowUp' ? -1 : 1)));
    input.value = history_[at] ?? '';
  }
});

/* Keys: / or ` opens the shell, Escape closes it, and the Konami code does what it should. */
const KONAMI = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a'.split(' ');
let keys = [];
addEventListener('keydown', (e) => {
  const typing = e.target instanceof HTMLInputElement;
  if (e.key === 'Escape' && !$('shell-body').hidden) toggleShell(false);
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === '/' || e.key === '`') { e.preventDefault(); toggleShell(true); return; }
  keys = [...keys, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-KONAMI.length);
  if (keys.join() === KONAMI.join()) { keys = []; konami(); }
});
function konami() {
  say('Cyclone warning');
  if (document.querySelector('.konami')) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'konami';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const big = cyclone(canvas, names, { count: 1400, full: true, still: calm });
  setTimeout(() => { big.destroy(); canvas.remove(); }, calm ? 1500 : 6000);
}

console.log('%c>_ psyclone', 'color:#7ee787;font:bold 20px monospace');
console.log(`You opened the console, so you are probably the right person to talk to.\n${data.person.linkedin}`);
