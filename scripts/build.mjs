// Renders src/ + projects.json into dist/. No dependencies.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (p) => readFile(new URL(p, root), 'utf8');
const data = JSON.parse(await read('src/projects.json'));
const { person, projects, site, asOf } = data;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// "<" must not appear raw inside a <script> block.
const scriptJson = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

const prose = (p) => [p.name, p.line, p.text, p.ai, p.source, p.stack.join(' ')].join(' ');
for (const p of projects) p.tokens = Math.ceil(prose(p).length / 4);
const total = projects.reduce((n, p) => n + p.tokens, 0);

const gitLine = (g) =>
  `${g.commits} ${g.scope ?? (g.commits === 1 ? 'commit' : 'commits')} since ${g.first}, ${g.claude} co-authored with Claude`;

const card = (p) => `
<article class="card${p.image ? '' : ' no-image'}" id="${esc(p.id)}" data-tokens="${p.tokens}">
  <p class="load"><span aria-hidden="true">&gt; </span>load ${esc(p.id)}.md <span class="dim">~${p.tokens} tokens</span>
    <button type="button" class="copy js" data-id="${esc(p.id)}" aria-label="Copy link to ${esc(p.name)}"># copy link</button></p>
  ${p.image ? `<div class="shot">${p.url ? `<a href="${esc(p.url)}">` : ''}<img src="/img/${esc(p.image)}" alt="${esc(p.alt)}" width="960" height="504" loading="lazy" decoding="async">${p.url ? '</a>' : ''}</div>` : ''}
  <div class="body">
    <h2><a href="#${esc(p.id)}">${esc(p.name)}</a></h2>
    <p class="line">${esc(p.line)}</p>
    ${p.text ? `<p class="text">${esc(p.text)}</p>` : ''}
    ${p.redacted ? '<div class="redacted" role="img" aria-label="Redacted"><i></i><i></i><i></i></div>' : ''}
    <p class="ai">${esc(p.ai)}</p>
    ${p.stack.length ? `<ul class="stack" aria-label="Built with">${p.stack.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
    <p class="access ${esc(p.access)}">${esc(p.source)}</p>
    ${p.url || p.repo ? `<p class="links">${[
      p.url && `<a class="main-link" href="${esc(p.url)}">${esc(p.urlLabel)}<span class="sr">: ${esc(p.name)}</span></a>`,
      p.repo && `<a href="${esc(p.repo)}">Source<span class="sr"> for ${esc(p.name)}</span></a>`,
      p.credit && `<a href="${esc(p.credit.url)}">${esc(p.credit.label)}</a>`,
    ].filter(Boolean).join('\n      ')}</p>` : ''}
    ${p.git ? `<p class="git">${esc(gitLine(p.git))}</p>` : ''}
  </div>
</article>`;

const jsonld = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Person', '@id': `${site}/#keith`, name: person.name, jobTitle: person.role,
      url: `${site}/`, sameAs: [person.linkedin, person.github],
    },
    {
      '@type': 'ItemList', name: `Projects by ${person.name}`,
      itemListElement: projects.map((p, i) => ({
        '@type': 'ListItem', position: i + 1,
        item: {
          '@type': 'CreativeWork', '@id': `${site}/#${p.id}`, name: p.name, description: p.line,
          url: p.url ?? `${site}/#${p.id}`,
          [p.credit ? 'contributor' : 'creator']: { '@id': `${site}/#keith` },
          ...(p.credit && { isBasedOn: p.credit.url }),
        },
      })),
    },
  ],
};

const values = {
  site, asOf, total, name: person.name, role: person.role, intro: person.intro,
  linkedin: person.linkedin, github: person.github,
  description: `Portfolio of ${person.name}, ${person.role}: games, tools for kids and apps, all built with AI.`,
};
const raw = { cards: projects.map(card).join('\n'), jsonld: scriptJson(jsonld), data: scriptJson(data) };
const html = (await read('src/template.html')).replace(/\{\{(\w+)\}\}/g, (_, k) => {
  if (k in raw) return raw[k];
  if (k in values) return esc(values[k]);
  throw new Error(`Unknown template value: ${k}`);
});

const llms = [
  `# ${person.name}, ${person.role}`, '', `> ${person.intro}`, '',
  `- LinkedIn: ${person.linkedin}`, `- GitHub: ${person.github}`, '', '## Projects', '',
  ...projects.flatMap((p) => [
    `### ${p.name}`, '', [p.line, p.text].filter(Boolean).join(' '), '', `- ${p.ai}`,
    ...(p.stack.length ? [`- Stack: ${p.stack.join(', ')}`] : []),
    `- ${p.source}`,
    ...(p.url ? [`- Link: ${p.url}`] : []),
    ...(p.repo ? [`- Source: ${p.repo}`] : []),
    ...(p.credit ? [`- ${p.credit.label}: ${p.credit.url}`] : []),
    ...(p.git ? [`- Git, as of ${asOf}: ${gitLine(p.git)}`] : []),
    `- Permalink: ${site}/#${p.id}`, '',
  ]),
].join('\n');

const c = (code, s) => `\x1b[${code}m${s}\x1b[0m`;
const wrap = (s, indent = '  ', width = 74) => s.split(' ').reduce((lines, w) => {
  if ((lines.at(-1) + ' ' + w).length > width) lines.push(indent + w);
  else lines[lines.length - 1] += (lines.at(-1) === indent ? '' : ' ') + w;
  return lines;
}, [indent]).join('\n');
const funnel = ['@#%*+=<>{}[]/\\|;:~@#%*+=<>{}', '%*+=<>{}[]/\\|;:~@#%*', '+=<>{}[]/|;:~', '<>{}[];:', '{}/|', '\\/', '.'];
const ansi = [
  '', ...funnel.map((l, i) => c(i % 2 ? 36 : 32, ' '.repeat(20 - Math.floor(l.length / 2) + (i % 2)) + l)), '',
  '  ' + c('1;32', person.name) + c(2, '  /  ') + c(36, person.role), '',
  wrap(person.intro), '',
  ...projects.flatMap((p) => [
    '  ' + c('1;33', p.name) + '  ' + c(2, `[${p.source}]`), wrap(p.line),
    ...(p.redacted ? ['  ' + c(2, '████████████ ██████ ███████████████')] : []),
    ...(p.url ? ['  ' + c('4;36', p.url)] : []), '',
  ]),
  '  ' + c(32, 'linkedin') + '  ' + person.linkedin, '  ' + c(32, 'github') + '    ' + person.github,
  '  ' + c(32, 'browser') + '   ' + site, '', '',
].join('\n');

const dist = new URL('dist/', root);
await rm(dist, { recursive: true, force: true });
await mkdir(dist);
await cp(new URL('public/', root), dist, { recursive: true });
for (const f of ['styles.css', 'main.js', 'shell.js', 'cyclone.js', '404.html']) await cp(new URL(`src/${f}`, root), new URL(f, dist));
const out = {
  'index.html': html, 'llms.txt': llms, 'curl.txt': ansi,
  'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`,
  'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site}/</loc><lastmod>${asOf}</lastmod></url></urlset>\n`,
  'humans.txt': `/* HUMAN */\n${person.name}, ${person.role}\n${person.linkedin}\n\n/* NOT HUMAN */\nClaude wrote a lot of this. The human chose what to put in its context.\n\n/* SITE */\nOne JSON file, one build script, no framework.\n`,
};
await Promise.all(Object.entries(out).map(([f, s]) => writeFile(new URL(f, dist), s)));
console.log(`Built ${projects.length} projects, ~${total} tokens`);
