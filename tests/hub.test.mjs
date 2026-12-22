// Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { extract, goodName, nameProblem, parseDate, splitFrontMatter } from '../hub.mjs';
import '../assets/markdown.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { render } = globalThis.HubMarkdown;

function hub() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-'));
  for (const f of ['hub.mjs', 'hub.config.json', 'templates', 'assets']) fs.cpSync(path.join(REPO, f), path.join(dir, f), { recursive: true });
  const run = (...a) => { const r = spawnSync(process.execPath, ['hub.mjs', ...a], { cwd: dir, encoding: 'utf8', env: { ...process.env, HUB_ROOT: '' } }); return { code: r.status, out: r.stdout + r.stderr }; };
  const put = (f, t) => { const p = path.join(dir, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); };
  const read = f => fs.readFileSync(path.join(dir, f), 'utf8');
  const data = (f = 'hub-data.js') => JSON.parse(read(`assets/${f}`).replace(/^[\s\S]*?= /, '').replace(/;\s*$/, ''));
  return { dir, run, put, read, data };
}

test('dates', () => {
  assert.equal(parseDate('2026-3-9'), '2026-03-09');
  assert.equal(parseDate('9 March 2026'), '2026-03-09');
  assert.equal(parseDate('Mar 9, 2026'), '2026-03-09');
  assert.equal(parseDate('2026-02-30'), null);
  assert.equal(parseDate('09/03/2026'), null, 'ambiguous order is refused');
});

test('details block accepts several list styles and Windows line ends', () => {
  const f = t => splitFrontMatter(t).meta;
  assert.deepEqual(f('---\ntags: [a, "b c"]\n---\n').tags, ['a', 'b c']);
  assert.deepEqual(f('---\ntags:\n  - a\n  - b\n---\n').tags, ['a', 'b']);
  assert.equal(f('---\nsummary: Two: parts\n---\n').summary, 'Two: parts');
  assert.equal(f('---\nsummary: >\n  one\n  two\n---\n').summary.trim(), 'one two');
});

test('decisions and actions', () => {
  const r = extract('## Decisions made\n- [00:01:00] Yes\n- None recorded\n## Next steps\n- [ ] Do it (owner: Sam, due: 9 March 2026)\n- [x] Done (small)\n## Other\n- no');
  assert.equal(r.decisions.length, 1);
  assert.deepEqual(r.actions, [{ text: 'Do it', done: false, owner: 'Sam', due: '2026-03-09' }, { text: 'Done (small)', done: true }]);
});

test('file names', () => {
  assert.equal(goodName('note', '2026-01-02', 'Budget (FINAL) v2', '.md'), '2026-01-02-budget.md');
  assert.equal(goodName('topic', '2026-01-02', 'Data quality', '.md'), 'data-quality.md');
  assert.equal(nameProblem('note', '2026-01-02-budget.md'), '');
  for (const n of ['budget.md', '2026-01-02-Budget.md', '2026-01-02-budget-final.md', '2026-01-02 budget.md']) assert.ok(nameProblem('note', n), n);
});

test('Markdown never runs HTML or script links', () => {
  const h = render('<img src=x onerror=alert(1)>\n\n[a](javascript:alert(1)) [b](java\tscript:x) ![c](data:text/html,x)\n\n`<b>`').html;
  assert.ok(!/<img src=x|(href|src)="\s*(java|data)/i.test(h), h);
});

test('Markdown blocks', () => {
  const h = render('# A\n- one\n  - two\n\n1. x\n2. y\n\n| a | b |\n|---|---|\n| 1 | `p\\|q` |\n\nsnake_case_name **bold**').html;
  assert.match(h, /<li>one<ul><li>two<\/li><\/ul><\/li>/);
  assert.match(h, /<ol start="1"><li>x<\/li><li>y<\/li><\/ol>/);
  assert.match(h, /<th>a<\/th>/);
  assert.match(h, /snake_case_name <strong>bold<\/strong>/);
});

test('new item: unfilled placeholders are errors, filled ones pass', () => {
  const h = hub();
  assert.equal(h.run('new', 'recording', 'Weekly call', '--topic', 'integrations', '--date', '2026-01-05').code, 0);
  assert.equal(h.run('build').code, 1);
  const f = 'content/recordings/2026-01-05-weekly-call.md';
  h.put(f, h.read(f).replace(/\[\[fill:.*\]\]/g, 'None recorded'));
  const r = h.run('build');
  assert.match(r.out, /No problems found/); assert.equal(r.code, 0);
});

test('mistakes give a fix, and a bad file does not break the build', () => {
  const h = hub();
  assert.match(h.run('new', 'note', 'X', '--topic', 'nope').out, /FIX: use one of/);
  assert.match(h.run('new', 'note', 'X', '--wrong', 'a').out, /Unknown option/);
  h.put('content/notes/2026-01-01-broken.md', '---\ntitle: Broken\nno end');
  h.put('content/notes/2026-01-01-plain.md', '# Just text\n\nHello');
  h.run('build');
  assert.equal(h.data().items.length, 2);
  assert.ok(h.data().items.some(i => i.title === 'Just text'));
});

test('private titles and text never reach the public file', () => {
  const h = hub();
  h.put('private/notes/2026-01-01-secret-plan.md', '---\ntitle: Secret plan\ntopic: hidden-topic\nrelated: [missing-secret]\nsummary: x\n---\nzebra');
  h.put('content/notes/2026-01-01-open.md', '---\ntitle: Open\ntopic: integrations\nrelated: [2026-01-01-secret-plan]\nsummary: x\n---\nhi');
  const ext = fs.mkdtempSync(path.join(os.tmpdir(), 'src-')); fs.writeFileSync(path.join(ext, 'Old Note.md'), '# Walrus\n');
  h.put('hub.local.json', JSON.stringify({ sources: [{ path: ext, type: 'note' }, { path: '../not-here' }] }));
  h.run('build');
  assert.ok(!/secret|zebra|hidden|walrus|not-here/i.test(h.read('assets/hub-data.js')));
  assert.equal(h.data('hub-data.private.js').items.length, 2);
});

test('import names the file, keeps the original, and adds details for other formats', () => {
  const h = hub();
  h.put('in/My Report FINAL.html', '<title>Budget &amp; plan</title><p>Hi</p>');
  h.put('in/2026-02-03 Chat.txt', 'Some text');
  h.run('import', 'in/My Report FINAL.html', '--topic', 'integrations', '--date', '2026-02-01');
  h.run('import', 'in/2026-02-03 Chat.txt', '--topic', 'data quality');
  assert.ok(fs.existsSync(path.join(h.dir, 'content/docs/2026-02-01-budget-and-plan.html.meta.md')));
  assert.ok(fs.existsSync(path.join(h.dir, 'content/notes/2026-02-03-chat.md')));
  assert.ok(fs.existsSync(path.join(h.dir, 'in/My Report FINAL.html')));
});

test('tidy renames files and keeps links', () => {
  const h = hub();
  h.put('content/notes/My Note.md', '---\ntitle: My note\ndate: 2026-01-04\ntopic: integrations\nsummary: s\n---\n');
  h.put('content/notes/2026-01-05-other.md', '---\ntitle: Other\ntopic: integrations\nrelated: [my-note]\nsummary: s\n---\nSee [it](My%20Note.md)');
  assert.match(h.run('tidy').out, /WOULD RENAME/);
  assert.ok(fs.existsSync(path.join(h.dir, 'content/notes/My Note.md')));
  assert.match(h.run('tidy', '--apply').out, /No problems found/);
  const o = h.read('content/notes/2026-01-05-other.md');
  assert.match(o, /related: \[2026-01-04-my-note\]/); assert.match(o, /\]\(2026-01-04-my-note\.md\)/);
});

test('export makes one file with the font inside', () => {
  const h = hub();
  h.run('new', 'doc', 'Plan', '--topic', 'integrations', '--date', '2026-01-02');
  assert.match(h.read('content/docs/2026-01-02-plan.html'), /url\(\.\.\/\.\.\/assets\/fonts\/inter\.woff2\)/);
  assert.equal(h.run('export', '2026-01-02-plan').code, 0);
  const out = h.read('exports/2026-01-02-plan.html');
  assert.match(out, /url\(data:font\/woff2;base64,/); assert.ok(!out.includes('../../assets'));
  assert.equal(h.run('export', 'nope').code, 1);
});
