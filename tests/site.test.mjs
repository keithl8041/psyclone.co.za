import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { createShell } from '../src/shell.js';
import worker from '../worker/index.js';

const dist = new URL('../dist/', import.meta.url);
const read = (f) => readFile(new URL(f, dist), 'utf8');
const html = await read('index.html');
const data = JSON.parse(html.match(/id="data">(.*?)<\/script>/s)[1]);
const cards = Object.fromEntries([...html.matchAll(/<article[^>]* id="([^"]+)".*?<\/article>/gs)].map((m) => [m[1], m[0]]));
const textFiles = (await readdir(dist)).filter((f) => /\.(html|txt|js|css|xml|svg)$/.test(f));
const everything = (await Promise.all(textFiles.map(read))).join('\n');

test('shows exactly the ten projects, each with its own anchor', () => {
  assert.deepEqual(Object.keys(cards), ['back-to-the-t', 'directed-by-kids', 'turtlescript', 'holiday-camps',
    'cactus-clans', 'ski-volume', 'pulse', 'swim-sniper', 'dream-city', 'shortbread']);
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.doesNotMatch(html, /\{\{/);
});

test('only links to public repos, and publishes no email address', () => {
  const repos = new Set([...everything.matchAll(/github\.com\/keithl8041\/([\w-]+)/g)].map((m) => m[1]));
  assert.deepEqual([...repos].sort(), ['cactus-clans', 'directedby-kids', 'dream-city', 'pulse', 'squash-game', 'turtlelab']);
  assert.doesNotMatch(everything, /[\w.+-]+@[\w-]+\.[a-z]{2,}|mailto:/i);
});

test('private tools have no outside links', () => {
  for (const id of ['swim-sniper', 'shortbread']) assert.doesNotMatch(cards[id], /href="(?!#)/);
});

test('Shortbread says only what was approved', () => {
  const { tokens, ...entry } = data.projects.find((p) => p.id === 'shortbread');
  assert.deepEqual(entry, {
    id: 'shortbread', name: 'Shortbread', line: "A private crypto trading system.",
    text: '', ai: 'Built with AI.', stack: [], access: 'private', source: 'Private', redacted: true,
  });
});

test('claims open source only where the licence is open source', () => {
  const open = Object.keys(cards).filter((id) => /open source/i.test(cards[id]));
  assert.deepEqual(open, ['back-to-the-t', 'turtlescript', 'pulse']);
});

test('structured data parses and names all projects', () => {
  const ld = JSON.parse(html.match(/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(ld['@graph'][1].itemListElement.length, 10);
});

test('every image exists', async () => {
  const images = await readdir(new URL('img/', dist));
  for (const p of data.projects) if (p.image) assert.ok(images.includes(p.image), p.image);
});

test('every screenshot links to its project', () => {
  for (const p of data.projects) if (p.image) assert.ok(cards[p.id].includes(`<a href="${p.url}"><img src="/img/${p.image}"`), p.id);
});

const { run, complete } = createShell(data);
test('shell commands', () => {
  const expected = {
    help: /list projects/, ls: /^back-to-the-t\.md\n/, 'ls -la': /-rw-------.*shortbread/,
    'cat pulse': /ashik-bekal/, 'cat turtlescript.md': /GPL-3\.0/, 'cat shortbread': /Permission denied/,
    'sudo cat shortbread': /This incident will be reported/, 'cat nope': /No such file/, cat: /which project/,
    'open shortbread': /Permission denied/, 'open swim-sniper': /private/, 'grep cloudflare': /back-to-the-t[\s\S]*cactus-clans/,
    'grep zzz': /nothing matches/, 'git log': /^2027-01-01 {2}Dream City: 1 commit, /, 'git push': /not allowed/,
    whoami: /guest/, 'man keith': /context engineer/, 'man ls': /No manual/, 'rm -rf /': /refusing/, vim: /vim/, exit: /context/,
    'theme pink': /choose from/,
  };
  for (const [line, pattern] of Object.entries(expected)) assert.match(run(line).out, pattern, line);
  assert.deepEqual(run('open ski-volume').effect.type, 'open');
  assert.deepEqual(run('theme amber').effect, { type: 'theme', name: 'amber' });
  assert.equal(run('clear').effect.type, 'clear');
  assert.equal(run('/compact').effect.type, 'compact');
  assert.equal(run('   ').out, '');
});

test('shell survives odd input and never builds HTML', async () => {
  for (const line of ['constructor', '__proto__', 'toString x', '<img src=x onerror=alert(1)>']) {
    assert.match(run(line).out, /command not found/, line);
  }
  assert.doesNotMatch(await read('main.js'), /innerHTML|insertAdjacentHTML|document\.write/);
});

test('shell completion', () => {
  assert.equal(complete('cat tur'), 'cat turtlescript');
  assert.equal(complete('who'), 'whoami');
  assert.equal(complete('theme a'), 'theme amber');
  assert.equal(complete(''), '');
  assert.equal(complete('cat zzz'), 'cat zzz');
});

test('worker redirects, headers and terminal version', async () => {
  const env = { ASSETS: { fetch: async (r) => new Response(new URL(r.url).pathname) } };
  const get = (url, ua = 'Mozilla/5.0') => worker.fetch(new Request(url, { headers: { 'User-Agent': ua } }), env);
  for (const from of ['https://psyclone.co.za/a?b=1', 'http://www.psyclone.co.za/a?b=1']) {
    const r = await get(from);
    assert.equal(r.status, 301);
    assert.equal(r.headers.get('Location'), 'https://www.psyclone.co.za/a?b=1');
  }
  const page = await get('https://www.psyclone.co.za/');
  assert.equal(await page.text(), '/');
  assert.ok(page.headers.get('X-Context-Engineer'));
  const term = await get('http://www.psyclone.co.za/', 'curl/8.0');
  assert.equal(await term.text(), '/curl.txt');
  assert.match(term.headers.get('Content-Type'), /text\/plain/);
  assert.equal(await (await get('https://www.psyclone.co.za/llms.txt', 'curl/8.0')).text(), '/llms.txt');
});

test('the cyclone reuses a small set of font sizes', async () => {
  const fonts = new Set();
  const frames = [];
  const ctx = { setTransform() {}, clearRect() {}, fillText() {}, set font(f) { fonts.add(f); } };
  const stubs = {
    document: { documentElement: {} },
    getComputedStyle: () => ({ getPropertyValue: () => '#fff' }),
    ResizeObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: (f) => frames.push(f),
    cancelAnimationFrame() {},
    devicePixelRatio: 1,
  };
  Object.assign(globalThis, stubs);
  try {
    const { cyclone } = await import('../src/cyclone.js');
    cyclone({ clientWidth: 1400, clientHeight: 620, getContext: () => ctx }, ['pulse']);
    const start = performance.now();
    for (let i = 1; i <= 300; i++) frames.shift()(start + i * 16);
    assert.ok(fonts.size > 1 && fonts.size < 40, `${fonts.size} font sizes`);
  } finally {
    for (const k of Object.keys(stubs)) delete globalThis[k];
  }
});
