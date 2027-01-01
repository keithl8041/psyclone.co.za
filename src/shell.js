// The shell, with no DOM in it so it can be tested in Node.
// run() returns { out, effect }: text to print (always shown as plain text) and an optional action.
export const THEMES = ['dark', 'phosphor', 'amber'];

export function createShell(data) {
  const { person, projects } = data;
  const slug = (s = '') => s.toLowerCase().replace(/\.md$/, '').replace(/^\.\//, '');
  const find = (s) => projects.find((p) => p.id === slug(s));
  const missing = (cmd, s) => `${cmd}: ${s}: No such file or directory`;

  const commands = {
    help: () => [
      'ls [-la]          list projects',
      'cat <project>     read about one',
      'open <project>    open it in a new tab',
      'grep <tech>       find projects by tech',
      'git log           project timeline',
      'whoami            who you are',
      'man keith         who I am',
      'theme [name]      ' + THEMES.join(', '),
      '/compact          one line per project',
      'tokens            token view',
      'clear, exit',
      '',
      'Tab completes. Up and down go through history.',
    ].join('\n'),

    ls: (args) => {
      if (!args.some((a) => /^-\w*l/.test(a))) return projects.map((p) => `${p.id}.md`).join('\n');
      const width = Math.max(...projects.map((p) => String(p.tokens).length));
      return [`total ${projects.length}`, ...projects.map((p) => {
        const mode = p.access === 'private' ? '-rw-------' : '-rw-r--r--';
        return `${mode}  keith  ${String(p.tokens).padStart(width)}  ${p.git?.first ?? '????-??-??'}  ${p.id}.md`;
      })].join('\n');
    },

    cat: (args) => {
      if (!args.length) return 'cat: which project? Try: ls';
      const p = find(args[0]);
      if (!p) return missing('cat', args[0]);
      if (p.redacted) return `cat: ${p.id}.md: Permission denied`;
      return [
        `# ${p.name}`, p.line, p.text, '', p.ai,
        `stack:  ${p.stack.join(', ')}`, `source: ${p.source}`,
        p.url && `link:   ${p.url}`, p.repo && `repo:   ${p.repo}`,
        p.credit && `credit: ${p.credit.label}, ${p.credit.url}`,
      ].filter((l) => l !== undefined && l !== false).join('\n');
    },

    open: (args) => {
      if (!args.length) return 'open: which project? Try: ls';
      const p = find(args[0]);
      if (!p) return missing('open', args[0]);
      if (p.redacted) return `open: ${p.id}.md: Permission denied`;
      if (!p.url) return `open: ${p.name} is private, so there is nothing to open`;
      return { out: `Opening ${p.url}`, effect: { type: 'open', url: p.url } };
    },

    grep: (args) => {
      const q = args.join(' ').replace(/^["']|["']$/g, '').toLowerCase();
      if (!q) return 'usage: grep <tech>, for example: grep cloudflare';
      const hits = projects.flatMap((p) =>
        [p.name, p.line, p.text, p.ai, p.source, p.stack.join(', ')]
          .filter((l) => l.toLowerCase().includes(q)).slice(0, 1).map((l) => `${p.id}.md: ${l}`));
      return hits.length ? hits.join('\n') : `grep: nothing matches ${q}`;
    },

    git: (args) => {
      if (args[0] !== 'log') return `git: '${args[0] ?? ''}' is not allowed here. Try: git log`;
      const dated = projects.filter((p) => p.git).sort((a, b) => b.git.first.localeCompare(a.git.first));
      return [
        ...dated.map((p) => `${p.git.first}  ${p.name}: ${p.git.commits} ${p.git.scope ?? (p.git.commits === 1 ? 'commit' : 'commits')}, ${p.git.claude} with Claude`),
        ...projects.filter((p) => !p.git).map((p) => `????-??-??  ${p.name}: [redacted]`),
        '', `Dates are first commits. Counts as of ${data.asOf}.`,
      ].join('\n');
    },

    whoami: () => 'guest. Curious, and reading a portfolio through a shell. Good sign.',

    man: (args) => {
      if (!args.length) return 'What manual page do you want?';
      if (args[0].toLowerCase() !== 'keith') return `No manual entry for ${args[0]}`;
      return [
        'KEITH(1)                 User Commands                 KEITH(1)', '',
        'NAME', `    keith - ${person.role}`, '',
        'SYNOPSIS', '    keith [--context FILE...] [--ship] IDEA', '',
        'DESCRIPTION', '    Takes an idea, gives an AI the right context, and ships the result.', '',
        'EXAMPLES', `    ${projects.length} of them. See ls(1).`, '',
        'SEE ALSO', `    ${person.linkedin}`, `    ${person.github}`,
      ].join('\n');
    },

    theme: (args) => {
      if (!args.length) return { out: '', effect: { type: 'theme' } };
      const name = args[0].toLowerCase();
      if (!THEMES.includes(name)) return `theme: choose from ${THEMES.join(', ')}`;
      return { out: `theme: ${name}`, effect: { type: 'theme', name } };
    },

    clear: () => ({ out: '', effect: { type: 'clear' } }),
    exit: () => ({ out: 'You can close the shell, but you can never leave the context.', effect: { type: 'close' } }),
    tokens: () => ({ out: 'Toggled token view.', effect: { type: 'tokens' } }),
    '/compact': () => ({ out: 'Toggled compact view.', effect: { type: 'compact' } }),

    vim: () => 'You are now in vim. Only joking: nobody would do that to a visitor.',
    rm: (args) => (args.some((a) => /^-\w*r/.test(a))
      ? 'rm: refusing to remove /: it has commits in it'
      : 'rm: read-only file system'),
    sudo: (args) => (args.length
      ? 'guest is not in the sudoers file. This incident will be reported.'
      : 'usage: sudo <something you should not be doing>'),
  };
  const aliases = { compact: '/compact', '/help': 'help', '?': 'help', quit: 'exit', ':q': 'exit', ':q!': 'exit', vi: 'vim', '/clear': 'clear' };

  function run(line) {
    const [word, ...args] = line.trim().split(/\s+/);
    if (!word) return { out: '' };
    const key = word.toLowerCase();
    const name = Object.hasOwn(aliases, key) ? aliases[key] : key;
    if (!Object.hasOwn(commands, name)) return { out: `${word}: command not found. Try: help` };
    const result = commands[name](args);
    return typeof result === 'string' ? { out: result } : result;
  }

  // Returns the completed line, or the same line if there is nothing to add.
  function complete(line) {
    const parts = line.split(' ');
    const last = parts.at(-1);
    if (!last) return line;
    const first = parts[0].toLowerCase();
    const pool = parts.length === 1 ? Object.keys(commands)
      : first === 'theme' ? THEMES
      : first === 'man' ? ['keith']
      : first === 'git' ? ['log']
      : projects.map((p) => p.id);
    const hits = pool.filter((x) => x.startsWith(last.toLowerCase()));
    if (!hits.length) return line;
    let common = hits[0];
    for (const h of hits) while (!h.startsWith(common)) common = common.slice(0, -1);
    if (common.length <= last.length && hits.length > 1) return line;
    return [...parts.slice(0, -1), common].join(' ');
  }

  return { run, complete };
}
