#!/usr/bin/env node
// Knowledge hub command line. Needs Node 18 or later and nothing else.
// Run `node hub.mjs help` for the commands.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = process.env.HUB_ROOT ? path.resolve(process.env.HUB_ROOT) : path.dirname(fileURLToPath(import.meta.url));
const at = (...p) => path.join(ROOT, ...p);
const TYPES = { recording: 'recordings', note: 'notes', doc: 'docs', topic: 'topics' };
const TYPE_WORDS = {
  recording: 'recording', recordings: 'recording', video: 'recording', meeting: 'recording', transcript: 'recording', 'recording summary': 'recording',
  note: 'note', notes: 'note', doc: 'doc', docs: 'doc', document: 'doc', documents: 'doc', html: 'doc', topic: 'topic', topics: 'topic',
};
const TEXT = new Set(['.md', '.markdown', '.txt']);
const HTML = new Set(['.html', '.htm']);
const FILES = new Set(['.pdf', '.docx', '.pptx', '.xlsx', '.doc', '.ppt', '.xls', '.csv']);
const FILL = '[[fill:';
const SKIP_DIRS = new Set(['node_modules', 'assets', 'images', 'img', 'dist']);

// ---------- small helpers ----------
export const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ')
  .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
const posix = p => p.split(path.sep).join('/');
const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const readText = f => fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
class UserError extends Error {}

function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  try { return JSON.parse(readText(file)); }
  catch (e) { throw new UserError(`${path.basename(file)} is not valid JSON: ${e.message}\nFIX: correct that file. Look for a missing or extra comma.`); }
}

export function parseDate(v) {
  const s = String(v || '').trim();
  let y, m, d, x;
  if ((x = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/))) [y, m, d] = [+x[1], +x[2], +x[3]];
  else {
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    if ((x = s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})$/i))) [y, m, d] = [+x[3], months.indexOf(x[2].toLowerCase()) + 1, +x[1]];
    else if ((x = s.match(/^([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i))) [y, m, d] = [+x[3], months.indexOf(x[1].toLowerCase()) + 1, +x[2]];
  }
  if (!y || !m || !d) return null;
  const t = new Date(y, m - 1, d);
  return t.getMonth() === m - 1 && t.getDate() === d ? localDate(t) : null;
}

const unquote = s => { s = s.trim(); return /^(["']).*\1$/s.test(s) && s.length > 1 ? s.slice(1, -1) : s; };
const asList = v => (Array.isArray(v) ? v : String(v || '').split(',')).map(x => unquote(String(x))).filter(Boolean);
const truthy = v => /^(true|yes|1)$/i.test(String(v || ''));

// Deliberately forgiving: accepts lists as [a, b], "a, b" or "- a" lines, and folded text.
export function parseMeta(block) {
  const meta = {}; let key = null;
  for (const line of block.split('\n')) {
    const kv = line.match(/^([A-Za-z][\w -]*?)\s*:(?:\s+(.*)|\s*)$/);
    if (kv) {
      key = kv[1].trim().toLowerCase().replace(/[ -]/g, '_');
      const v = (kv[2] || '').trim();
      if (/^\[(?!\[).*\]$/.test(v)) meta[key] = v.slice(1, -1).split(',').map(unquote).filter(Boolean);
      else meta[key] = /^[>|][+-]?$/.test(v) ? '' : unquote(v);
    } else if (key && /^\s*-\s+/.test(line)) {
      if (!Array.isArray(meta[key])) meta[key] = meta[key] ? [meta[key]] : [];
      meta[key].push(unquote(line.replace(/^\s*-\s+/, '')));
    } else if (key && /^\s+\S/.test(line) && !Array.isArray(meta[key])) {
      meta[key] = `${meta[key]} ${line.trim()}`.trim();
    }
  }
  return meta;
}

export function splitFrontMatter(text) {
  const m = text.match(/^\s*---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
  if (m) return { meta: parseMeta(m[1]), body: text.slice(m[0].length), has: true };
  return { meta: {}, body: text, has: false, broken: /^\s*---[ \t]*\n[\w -]+:/.test(text) };
}

const decode = s => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
const htmlText = h => decode(h.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|head|svg)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// ---------- file names ----------
// The rule: YYYY-MM-DD-short-title.ext (topic pages have no date). See docs/naming-and-folders.md.
const VERSION_WORD = /-(final|copy|new|latest|draft|v\d+)(?=-|$)/g;
export function goodName(type, date, title, ext) {
  let s = slug(title).replace(/^\d{4}-\d{2}-\d{2}-?/, '').replace(VERSION_WORD, '') || 'untitled';
  if (s.length > 60) s = s.slice(0, 61).replace(/-[^-]*$/, '');
  return (type === 'topic' ? s : `${date}-${s}`) + ext;
}
export function nameProblem(type, name) {
  const base = name.replace(/\.[^.]+$/, '');
  if (type !== 'topic' && !parseDate((base.match(/^\d{4}-\d{2}-\d{2}(?=-)/) || [])[0])) return 'does not start with a date';
  if (!/^[\p{Ll}\p{Lo}\p{N}]+(-[\p{Ll}\p{Lo}\p{N}]+)*$/u.test(base)) return 'has capitals, spaces or symbols';
  if (base.match(VERSION_WORD)) return 'has a version word such as final, copy or v2';
  if (base.length > 75) return 'is too long';
  return '';
}

// ---------- decisions and actions ----------
const DECISION_HEAD = /^(key |main )?decisions?( made| taken| log)?$/i;
const ACTION_HEAD = /^(open |key )?(action items?|actions?|next steps?|to-?dos?|follow[- ]?ups?)$/i;
const NOTHING = /^(none|none (stated|recorded|made|agreed)|no (decisions|actions?)( items)?.*|n\/a|not stated)\.?$/i;

export function extract(body) {
  const decisions = [], actions = []; let mode = null, fence = false, last = null;
  for (const line of body.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; continue; }
    if (fence) continue;
    const h = line.match(/^#{1,6}\s+(.*?)\s*#*$/);
    if (h) {
      const t = h[1].replace(/[*_:]/g, '').trim();
      mode = DECISION_HEAD.test(t) ? 'd' : ACTION_HEAD.test(t) ? 'a' : null; last = null; continue;
    }
    if (!mode) continue;
    const li = line.match(/^(\s*)(?:[-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/);
    if (li && li[1].length < 2) {
      const text = li[3].trim();
      if (!text || NOTHING.test(text)) { last = null; continue; }
      if (mode === 'd') decisions.push(last = { text });
      else actions.push(last = { text, done: /x/i.test(li[2] || '') });
    } else if (last && /^\s+\S/.test(line) && !li) last.text += ' ' + line.trim();
  }
  for (const a of actions) {
    a.text = a.text.replace(/\s*\(([^()]*\b(?:owner|due)\s*:[^()]*)\)\s*\.?\s*$/i, (_, inside) => {
      for (const part of inside.split(/[,;]/)) {
        const kv = part.match(/^\s*(owner|due)\s*:\s*(.+?)\s*$/i);
        if (kv) a[kv[1].toLowerCase()] = kv[2];
      }
      return '';
    });
    if (a.due) a.due = parseDate(a.due) || a.due;
  }
  return { decisions, actions };
}

// ---------- reading the folders ----------
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (e.name.startsWith('.') || e.name.startsWith('~$') || e.name.startsWith('_')) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(full, out); }
    else out.push(full);
  }
  return out;
}

function readItem(file, base, opts, config) {
  const ext = path.extname(file).toLowerCase();
  const isText = TEXT.has(ext), isHtml = HTML.has(ext);
  const rel = posix(path.relative(ROOT, file));
  const problems = [];
  const add = (level, message, fix) => problems.push({ level, message, fix });
  let meta = {}, body = '', text = '', has = false, docTitle = '', scripts = false;

  const sidecar = `${file}.meta.md`;
  if (isText) {
    const r = splitFrontMatter(readText(file));
    ({ meta, body, has } = r);
    if (r.broken) add('error', 'The details block at the top is never closed.', 'Add a line containing only --- after the last "key: value" line.');
  } else {
    if (isHtml) {
      const raw = readText(file);
      const c = raw.slice(0, 5000).match(/<!--\s*hub\s*\n([\s\S]*?)-->/i);
      if (c) { meta = parseMeta(c[1]); has = true; }
      scripts = /<script\b/i.test(raw);
      docTitle = decode((raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').trim();
      text = htmlText(raw).slice(0, 200000);
      if (raw.includes(FILL)) add('error', `The page still contains ${FILL} ...]] placeholders.`, `Replace every ${FILL} ...]] with real text, or delete that section.`);
    }
    if (fs.existsSync(sidecar)) { const r = splitFrontMatter(readText(sidecar)); meta = { ...meta, ...r.meta }; body = r.body; has = true; }
  }

  const folder = posix(path.relative(base, file)).split('/')[0].toLowerCase();
  const said = String(meta.type || '').toLowerCase();
  const fromFolder = Object.keys(TYPES).find(t => TYPES[t] === folder);
  const type = TYPE_WORDS[said] || fromFolder || TYPE_WORDS[opts.type] || (isText ? 'note' : 'doc');
  if (said && !TYPE_WORDS[said]) add('warning', `"${meta.type}" is not a known type, so "${type}" was used.`, 'Set type to one of: recording, note, doc, topic.');

  const name = path.basename(file, path.extname(file));
  const h1 = isText ? (body.match(/^#\s+(.+?)\s*#*$/m) || [])[1] : '';
  const title = meta.title || h1 || docTitle || name.replace(/^\d{4}-\d{2}-\d{2}[-_ ]*/, '').replace(/[-_]+/g, ' ').replace(/^./, c => c.toUpperCase());

  let date = parseDate(meta.date);
  if (meta.date && !date) add('error', `The date "${meta.date}" could not be read.`, 'Write the date as YYYY-MM-DD, for example 2026-03-09.');
  if (!date) date = parseDate((name.match(/^\d{4}-\d{2}-\d{2}/) || [])[0]) || localDate(fs.statSync(file).mtime);

  const known = config.topics.map(t => t.id);
  const topics = asList(meta.topics || meta.topic).map(raw => {
    const s = slug(raw);
    const hit = config.topics.find(t => t.id === s || slug(t.name) === s);
    if (!hit && !raw.includes(FILL)) add('warning', `The topic "${raw}" is not in hub.config.json.`, `Use one of: ${known.join(', ')}. Or add a new one: node hub.mjs add-topic "${raw}"`);
    return hit ? hit.id : s;
  }).filter(Boolean);
  if (type === 'topic' && !topics.length) topics.push(slug(name));
  if (!topics.length) add('warning', 'No topic is set.', `Add a line such as "topic: ${known[0] || 'general'}".`);

  if (!opts.external) {
    const np = nameProblem(type, path.basename(file)), home = `${opts.private ? 'private' : 'content'}/${TYPES[type]}/`;
    if (np) add('warning', `The file name ${np}.`, `Rename it to ${goodName(type, date, title, ext)}. To rename it and keep links working: node hub.mjs tidy --apply`);
    if (!fromFolder) add('warning', 'The file is not in one of the type folders.', `Move it to ${home}`);
    else if (fromFolder !== type) add('warning', `The type is "${type}" but the file is in the ${folder} folder.`, `Move it to ${home} or change its type.`);
  }

  const all = Object.values(meta).flat().join('\n') + '\n' + body;
  if (all.includes(FILL)) add('error', `The file still contains ${FILL} ...]] placeholders.`, `Replace every ${FILL} ...]] with real text. If the source does not say, write "Not stated".`);
  if (!meta.summary) add('warning', 'There is no summary.', isText || isHtml ? 'Add a line "summary: ..." with one or two sentences.' : `Create ${rel}.meta.md with "title", "topic" and "summary" lines between --- lines.`);

  const found = extract(body);
  for (const a of found.actions) if (a.due && !parseDate(a.due)) add('warning', `The due date "${a.due}" could not be read.`, 'Write it as (owner: Name, due: YYYY-MM-DD).');

  let url = posix(path.relative(ROOT, file));
  if (path.isAbsolute(url)) url = pathToFileURL(file).href;
  else url = url.split('/').map(encodeURIComponent).join('/').replace(/%2E%2E/g, '..');

  return {
    id: slug(meta.id || name), type, title: String(title), date, topics, tags: asList(meta.tags).map(t => t.toLowerCase()),
    summary: String(meta.summary || ''), related: asList(meta.related), duration: String(meta.duration || ''), status: String(meta.status || ''),
    video: String(meta.video || meta.source || ''), videoTimeUrl: String(meta.video_time_url || ''),
    format: isText ? 'md' : ext.slice(1), path: url, body: isText || body.trim() ? body.trim() : '', text,
    scripts: scripts || undefined, ...found, sample: truthy(meta.sample), private: !!opts.private, problems, _rel: rel,
  };
}

export function collect() {
  const config = { name: 'Knowledge hub', appearance: 'dark', topics: [], ...readJson(at('hub.config.json'), {}) };
  config.topics = (config.topics || []).map(t => (typeof t === 'string' ? { id: slug(t), name: t } : { ...t, id: slug(t.id || t.name), name: t.name || t.id }));
  const local = readJson(at('hub.local.json'), {});
  const notices = [], items = [], seen = new Set();
  const load = (dir, opts) => {
    for (const f of walk(dir)) {
      const ext = path.extname(f).toLowerCase();
      if (f.endsWith('.meta.md') || /^readme\.md$/i.test(path.basename(f)) || seen.has(f)) continue;
      if (!TEXT.has(ext) && !HTML.has(ext) && !FILES.has(ext)) continue;
      seen.add(f);
      try { items.push(readItem(f, dir, opts, config)); }
      catch (e) { notices.push({ level: 'error', private: opts.private, file: posix(path.relative(ROOT, f)), message: `Could not be read: ${e.message}`, fix: 'Check that the file opens and is saved as UTF-8 text.' }); }
    }
  };
  load(at('content'), { private: false });
  load(at('private'), { private: true });
  for (const s of local.sources || []) {
    const src = typeof s === 'string' ? { path: s } : s;
    const dir = path.resolve(ROOT, src.path || '');
    if (!src.path || !fs.existsSync(dir)) notices.push({ level: 'error', private: true, file: 'hub.local.json', message: `The source folder "${src.path || ''}" does not exist.`, fix: 'Correct the path in hub.local.json.' });
    else load(dir, { private: true, external: true, type: String(src.type || '').toLowerCase() });
  }
  // Same file name twice: keep both, give the later one a numbered id. Public items go first, so their links never change.
  const ids = new Set();
  for (const i of items) { const b = i.id || 'item'; let id = b, n = 2; while (ids.has(id)) id = `${b}-${n++}`; ids.add(i.id = id); }
  const byId = new Map(items.map(i => [i.id, i]));
  for (const i of items) i.related = i.related.map(r => {
    const s = slug(path.basename(r).replace(/\.(md|html?)$/i, ''));
    const hit = byId.get(s) || items.find(o => slug(o.title) === slug(r));
    if (!hit) { i.problems.push({ level: 'warning', message: `The related item "${r}" was not found.`, fix: 'Use the file name of an existing item without its extension, or remove it. List them with: node hub.mjs list' }); return null; }
    if (hit.private && !i.private) { i.problems.push({ level: 'warning', message: 'A public item lists a private item as related. The link was left out.', fix: 'Remove it from "related".' }); return null; }
    return hit.id;
  }).filter(Boolean);
  return { config, items, notices };
}

const problemsOf = ({ items, notices }) => [...notices, ...items.flatMap(i => i.problems.map(p => ({ ...p, file: i._rel, private: i.private })))];

function report(problems, limit = 40) {
  const sorted = [...problems].sort((a, b) => (a.level === 'error' ? 0 : 1) - (b.level === 'error' ? 0 : 1));
  for (const p of sorted.slice(0, limit)) console.log(`${p.level.toUpperCase()}  ${p.file}\n  ${p.message}\n  FIX: ${p.fix}`);
  if (sorted.length > limit) console.log(`... and ${sorted.length - limit} more.`);
  const e = problems.filter(p => p.level === 'error').length;
  console.log(problems.length ? `${e} error(s), ${problems.length - e} warning(s).` : 'No problems found.');
  return e;
}

export function build() {
  const data = collect();
  const clean = ({ _rel, ...i }) => i;
  const pub = data.items.filter(i => !i.private).map(clean), prv = data.items.filter(i => i.private).map(clean);
  const { name, appearance, topics } = data.config;
  const write = (f, v, d) => fs.writeFileSync(at('assets', f), `// Generated by "node hub.mjs build". Do not edit.\nwindow.${v} = ${JSON.stringify(d, null, 1)};\n`);
  fs.mkdirSync(at('assets'), { recursive: true });
  write('hub-data.js', 'HUB_DATA', { config: { name, appearance, topics }, built: localDate(), items: pub });
  const pf = at('assets', 'hub-data.private.js');
  if (prv.length) write('hub-data.private.js', 'HUB_PRIVATE', { items: prv });
  else if (fs.existsSync(pf)) fs.rmSync(pf);
  return { data, pub, prv };
}

// ---------- commands ----------
function parseArgs(argv, allowed) {
  const flags = {}, rest = [];
  for (let i = 0; i < argv.length; i++) {
    const m = argv[i].match(/^--([\w-]+)(?:=(.*))?$/s);
    if (!m) { rest.push(argv[i]); continue; }
    if (!allowed.includes(m[1])) throw new UserError(`Unknown option --${m[1]}.\nFIX: use only ${allowed.map(a => '--' + a).join(', ') || 'no options'}.`);
    if (m[1] === 'private') { flags.private = true; continue; }
    const v = m[2] ?? argv[++i];
    if (v === undefined || (m[2] === undefined && v.startsWith('--'))) throw new UserError(`--${m[1]} needs a value.`);
    flags[m[1]] = v;
  }
  return { flags, rest };
}
const oneLine = s => String(s).replace(/\s+/g, ' ').trim();
const today = f => { if (!f) return localDate(); const d = parseDate(f); if (!d) throw new UserError(`The date "${f}" could not be read.\nFIX: write it as YYYY-MM-DD.`); return d; };
function needType(t) {
  const type = TYPE_WORDS[String(t || '').toLowerCase()];
  if (!type) throw new UserError(`Say what it is: recording, note, doc or topic. You gave "${t || ''}".`);
  return type;
}
function needTopic(t, config) {
  if (!t) return `${FILL} one of ${config.topics.map(x => x.id).join(' / ')}]]`;
  return t.split(',').map(x => {
    const hit = config.topics.find(c => c.id === slug(x) || slug(c.name) === slug(x));
    if (!hit) throw new UserError(`There is no topic "${x.trim()}".\nFIX: use one of: ${config.topics.map(c => c.id).join(', ')}. Or first run: node hub.mjs add-topic "${x.trim()}"`);
    return hit.id;
  }).join(', ');
}
function target(type, date, title, ext, priv) {
  if (!slug(title)) throw new UserError('The title needs at least one letter or number.');
  const f = at(priv ? 'private' : 'content', TYPES[type], goodName(type, date, title, ext));
  if (fs.existsSync(f)) throw new UserError(`${posix(path.relative(ROOT, f))} already exists.\nFIX: edit that file, or choose a different title.`);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  return f;
}
const nextSteps = f => console.log(`CREATED  ${posix(path.relative(ROOT, f))}\nNEXT: 1. Open that file and replace every ${FILL} ...]] with real text.\n      2. Run: node hub.mjs build`);

const commands = {
  new(argv) {
    const { flags, rest } = parseArgs(argv, ['topic', 'date', 'video', 'private']);
    const type = needType(rest[0]), title = oneLine(rest.slice(1).join(' '));
    if (!title) throw new UserError(`Give a title, for example: node hub.mjs new ${type} "Weekly planning call"`);
    const { config } = collect(), date = today(flags.date), topic = type === 'topic' ? slug(title) : needTopic(flags.topic, config);
    const ext = type === 'doc' ? '.html' : '.md';
    const esc = s => (ext === '.html' ? s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : s);
    if (type === 'topic' && !config.topics.some(t => t.id === topic)) commands['add-topic']([title]);
    const f = target(type, date, title, ext, flags.private);
    let t = readText(at('templates', type + ext)).replaceAll('{{title}}', () => esc(title)).replaceAll('{{date}}', date).replaceAll('{{topic}}', () => topic).replaceAll('{{video}}', () => flags.video || '');
    if (ext === '.html') t = t.replace('/*{{theme}}*/', () => readText(at('assets/document.css')));
    fs.writeFileSync(f, t);
    nextSteps(f);
  },
  import(argv) {
    const { flags, rest } = parseArgs(argv, ['topic', 'date', 'title', 'type', 'private']);
    const src = rest[0] && path.resolve(rest[0]);
    if (!src || !fs.existsSync(src) || fs.statSync(src).isDirectory()) throw new UserError(`File not found: ${rest[0] || '(none given)'}\nFIX: give the full path to one file, in quotes. For a whole folder, list it under "sources" in hub.local.json.`);
    const ext = path.extname(src).toLowerCase(), isText = TEXT.has(ext);
    if (!isText && !HTML.has(ext) && !FILES.has(ext)) throw new UserError(`${ext || 'This kind of'} files cannot be added.\nFIX: use one of ${[...TEXT, ...HTML, ...FILES].join(' ')}. For a transcript or video, run "new recording" and write a summary.`);
    const { config } = collect();
    const type = flags.type ? needType(flags.type) : isText ? 'note' : 'doc';
    const raw = isText ? readText(src) : '', fm = splitFrontMatter(raw);
    const name = path.basename(src, path.extname(src));
    const title = oneLine(flags.title || fm.meta.title || (raw.match(/^#\s+(.+)$/m) || [])[1] || (HTML.has(ext) && decode((readText(src).match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '')) || name.replace(/^\d{4}-\d{2}-\d{2}[-_ ]*/, '').replace(/[-_]+/g, ' '));
    const date = today(flags.date || parseDate(fm.meta.date) || (name.match(/^\d{4}-\d{2}-\d{2}/) || [])[0] || localDate(fs.statSync(src).mtime));
    const topic = needTopic(flags.topic, config);
    const f = target(type, date, title, isText ? '.md' : ext, flags.private);
    const head = `---\ntitle: ${title}\ntype: ${type}\ndate: ${date}\ntopic: ${topic}\ntags: []\nsummary: ${FILL} one or two sentences on what this says]]\n---\n`;
    if (isText) fs.writeFileSync(f, fm.has ? raw : `${head}\n${raw}`);
    else { fs.copyFileSync(src, f); fs.writeFileSync(`${f}.meta.md`, head); }
    if (isText && fm.has) console.log('The file already had details at the top. They were kept.');
    nextSteps(isText ? f : `${f}.meta.md`);
    console.log(`The original was not changed: ${rest[0]}`);
  },
  'add-topic'(argv) {
    const name = oneLine(argv.join(' ')), id = slug(name);
    if (!id) throw new UserError('Give a name, for example: node hub.mjs add-topic "Release management"');
    const c = readJson(at('hub.config.json'), {}); c.topics = c.topics || [];
    if (c.topics.some(t => slug(t.id || t.name || t) === id)) return console.log(`The topic "${id}" already exists.`);
    c.topics.push({ id, name });
    fs.writeFileSync(at('hub.config.json'), JSON.stringify(c, null, 2) + '\n');
    console.log(`ADDED TOPIC  ${id}`);
  },
  topics() { for (const t of collect().config.topics) console.log(`${t.id}  (${t.name})`); },
  list() { for (const i of collect().items.sort((a, b) => b.date.localeCompare(a.date))) console.log(`${i.date}  ${i.type.padEnd(9)}  ${i.id}  ${i.title}${i.private ? '  [private]' : ''}`); },
  check() { if (report(problemsOf(collect()))) process.exitCode = 1; },
  build() {
    const { data, pub, prv } = build();
    const errors = report(problemsOf(data));
    console.log(`BUILT  ${pub.length} public and ${prv.length} private item(s). Open or refresh index.html.`);
    if (errors) { console.log('The index works, but fix the errors above and build again.'); process.exitCode = 1; }
  },
  export(argv) {
    const i = collect().items.find(i => i.id === slug(path.basename(argv[0] || '').replace(/\.html?$/i, '')));
    if (!i || !/^html?$/.test(i.format)) throw new UserError(`No HTML document called "${argv[0] || ''}".\nFIX: use the id of a doc from: node hub.mjs list`);
    const font = fs.readFileSync(at('assets/fonts/inter.woff2')).toString('base64'), f = at('exports', path.basename(i._rel));
    fs.mkdirSync(at('exports'), { recursive: true });
    fs.writeFileSync(f, readText(path.resolve(ROOT, i._rel)).replace(/url\([^)]*fonts\/inter\.woff2\)/g, `url(data:font/woff2;base64,${font})`));
    console.log(`EXPORTED  ${posix(path.relative(ROOT, f))}\nThis one file can be emailed or shared. Do not edit it. Edit ${i._rel} and export again.`);
  },
  tidy(argv) {
    if (argv.some(a => a !== '--apply')) throw new UserError('tidy only takes --apply.');
    const apply = argv.includes('--apply'), jobs = [], taken = new Set();
    for (const i of collect().items) {
      const from = path.resolve(ROOT, i._rel), ext = path.extname(from);
      if (!/^(content|private)\//.test(i._rel) || !nameProblem(i.type, path.basename(from))) continue;
      const wanted = goodName(i.type, i.date, i.title, ext.toLowerCase());
      let to = path.join(path.dirname(from), wanted), n = 2;
      while (taken.has(to) || (fs.existsSync(to) && to.toLowerCase() !== from.toLowerCase())) to = path.join(path.dirname(from), wanted.replace(/(\.[^.]+)$/, `-${n++}$1`));
      taken.add(to); jobs.push({ from, to, id: i.id });
    }
    if (!jobs.length) return console.log('All file names follow the rules.');
    for (const j of jobs) console.log(`${apply ? 'RENAMED' : 'WOULD RENAME'}  ${posix(path.relative(ROOT, j.from))}\n  to ${path.basename(j.to)}`);
    if (!apply) return console.log('Nothing was changed. To rename them: node hub.mjs tidy --apply');
    for (const j of jobs) {
      fs.renameSync(j.from, j.to);
      if (fs.existsSync(`${j.from}.meta.md`)) fs.renameSync(`${j.from}.meta.md`, `${j.to}.meta.md`);
    }
    // Keep "related" lists and links between files working.
    for (const f of [...walk(at('content')), ...walk(at('private'))].filter(f => /\.(md|html?)$/i.test(f))) {
      const before = readText(f); let t = before;
      for (const j of jobs) {
        const oldFile = path.basename(j.from), newFile = path.basename(j.to), newId = slug(newFile.replace(/\.[^.]+$/, ''));
        for (const o of new Set([oldFile, encodeURI(oldFile)])) t = t.replace(new RegExp(`(^|[(/"'<])${o.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[)#"'>])`, 'gm'), (_, p) => p + newFile);
        t = t.replace(/^related:.*(?:\n\s*-\s.*)*/m, r => r.replace(/[^\[\],\n]+/g, x => {
          const [, lead, name] = x.match(/^(\s*(?:related:\s*|-\s+)?)(.*)$/s);
          return name.trim() && slug(unquote(name).replace(/\.(md|html?)$/i, '')) === j.id ? lead + newId : x;
        }));
      }
      if (t !== before) fs.writeFileSync(f, t);
    }
    commands.build();
  },
  'remove-samples'() {
    let n = 0;
    for (const i of collect().items.filter(i => i.sample && !i.private)) { fs.rmSync(path.resolve(ROOT, i._rel)); fs.rmSync(path.resolve(ROOT, `${i._rel}.meta.md`), { force: true }); n++; }
    console.log(`REMOVED  ${n} sample item(s).`); commands.build();
  },
  help() {
    console.log(`Knowledge hub

  node hub.mjs new <recording|note|doc|topic> "Title" [--topic id] [--date YYYY-MM-DD] [--video URL] [--private]
  node hub.mjs import "path/to/file" [--topic id] [--type note] [--title "..."] [--date YYYY-MM-DD] [--private]
  node hub.mjs build             check everything and rebuild the index
  node hub.mjs check             check only
  node hub.mjs tidy              show files whose names break the rules (--apply renames them)
  node hub.mjs export <id>       make a single-file copy of an HTML document to share
  node hub.mjs list              list every item with its id
  node hub.mjs topics            list topics
  node hub.mjs add-topic "Name"
  node hub.mjs remove-samples    delete the sample items`);
  },
};

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const [cmd = 'help', ...args] = process.argv.slice(2);
  try {
    if (!Object.hasOwn(commands, cmd)) throw new UserError(`Unknown command "${cmd}".\nFIX: run "node hub.mjs help" to see the commands.`);
    commands[cmd](args);
  } catch (e) {
    if (!(e instanceof UserError)) throw e;
    console.error(`ERROR  ${e.message}`); process.exitCode = 1;
  }
}
