{
  const { esc, render, inline } = HubMarkdown;
  const data = window.HUB_DATA || { config: { name: 'Knowledge hub', topics: [] }, items: [] };
  const cfg = data.config, $ = s => document.querySelector(s), view = $('#view');
  const all = [...data.items, ...((window.HUB_PRIVATE || {}).items || [])];
  const real = all.filter(i => !i.sample);
  const items = (real.length ? real : all).sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
  const byId = new Map(items.map(i => [i.id, i]));
  const TYPES = { recording: ['Recording', 'Recordings'], note: ['Note', 'Notes'], doc: ['Document', 'Documents'], topic: ['Topic page', 'Topic pages'] };
  const topicName = id => (cfg.topics.find(t => t.id === id) || {}).name || id.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
  const HUES = ['#5e6ad2', '#4cb782', '#f2994a', '#4ea7fc', '#eb5757', '#e5b93c', '#26b5ce', '#b87fe0', '#f38e82', '#95a2b3'];
  const topicIds = [...new Set([...cfg.topics.map(t => t.id), ...items.flatMap(i => i.topics)])];
  const dot = t => `<i class="dot" style="background:${HUES[Math.max(0, topicIds.indexOf(t)) % HUES.length]}"></i>`;
  const svg = d => `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
    recording: svg('<rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2.5"/><path d="M6.75 5.9v4.2L10.2 8z" fill="currentColor"/>'),
    note: svg('<path d="M2.5 4h11M2.5 8h11M2.5 12h6.5"/>'),
    doc: svg('<path d="M9 1.75H4.75a1.5 1.5 0 0 0-1.5 1.5v9.5a1.5 1.5 0 0 0 1.5 1.5h6.5a1.5 1.5 0 0 0 1.5-1.5V5.5zM9 1.75V5.5h3.75"/>'),
    topic: svg('<path d="M8 1.75 14.25 5 8 8.25 1.75 5zM1.75 8 8 11.25 14.25 8M1.75 11 8 14.25 14.25 11"/>'),
    index: svg('<path d="M2 9.5h3.2l1 2h3.6l1-2H14M4 2.75h8L14 9.5v2.75a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V9.5z"/>'),
    decisions: svg('<path d="M8 1.75 14.25 8 8 14.25 1.75 8z"/><path d="m5.8 8 1.6 1.6 2.9-3"/>'),
    open: svg('<circle cx="8" cy="8" r="6"/>'),
    done: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.75" fill="currentColor"/><path d="m5 8.2 2 2 4-4.3" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    add: svg('<path d="M8 3v10M3 8h10"/>'), attention: svg('<path d="M8 2 14.5 13.5h-13zM8 6.5v3M8 11.6v.1"/>'), find: svg('<circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/>'),
  };
  const bar = (title, before = '', end = '') => `<div class="bar">${before}<h1>${esc(title)}</h1>${end}</div>`;
  const state = { q: '', type: '', topic: '', group: 'date', max: 100, done: false };
  const now = new Date(), today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const day = (d, o = { day: 'numeric', month: 'short', year: 'numeric' }) => { const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x).toLocaleDateString('en-GB', o); };
  const isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
  const count = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
  const href = i => `#/item/${encodeURIComponent(i.id)}`;
  const topicLinks = i => i.topics.map(t => `<a class="pill" href="#/topic/${encodeURIComponent(t)}">${dot(t)}${esc(topicName(t))}</a>`).join('');
  for (const i of items) i._s = { title: i.title.toLowerCase(), meta: [i.summary, i.tags.join(' '), i.topics.map(topicName).join(' ')].join(' ').toLowerCase(), text: `${i.body} ${i.text}`.toLowerCase() };
  const decisions = items.flatMap(i => i.decisions.map(d => ({ ...d, item: i })));
  const actions = items.flatMap(i => i.actions.map(a => ({ ...a, item: i }))).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const late = a => !a.done && isDate(a.due) && a.due < today;

  // Turns a time in a recording into a link to that moment.
  function timeLink(i) {
    const v = i.video;
    if (i.videoTimeUrl) return s => i.videoTimeUrl.replace('{seconds}', s);
    if (!/^https?:/i.test(v)) return null;
    let u; try { u = new URL(v); } catch { return null; }
    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(u.hostname)) return s => { u.searchParams.set('t', `${s}s`); return u.href; };
    if (/(^|\.)vimeo\.com$/.test(u.hostname)) return s => { u.hash = `t=${s}s`; return u.href; };
    if (/\.sharepoint\.com$/.test(u.hostname)) return s => { u.searchParams.set('nav', btoa(JSON.stringify({ playbackOptions: { startTimeInSeconds: s } }))); return u.href; };
    return null;
  }
  // Links and images inside a Markdown file are relative to that file.
  const linkFor = i => u => {
    if (/^([a-z][a-z0-9+.-]*:|#|\/)/i.test(u)) return u;
    const [p] = u.split(/[?#]/), key = decodeURIComponent(p.split('/').pop()).replace(/\.(md|markdown|html?)$/i, '').toLowerCase();
    if (/\.(md|markdown|html?)$/i.test(p) && byId.has(key)) return href(byId.get(key));
    return i.path.replace(/[^/]*$/, '') + u;
  };
  const line = (x, linked = true) => inline(x.text, { time: linked ? timeLink(x.item) : null, link: linkFor(x.item) });
  const noTime = t => t.replace(/^\[[\d:]+\]\s*/, '');
  const plain = t => noTime(t).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '');

  const words = () => state.q.toLowerCase().split(/\s+/).filter(Boolean);
  function score(i, w) {
    let n = 0;
    for (const x of w) { const s = (i._s.title.includes(x) ? 10 : 0) + (i._s.meta.includes(x) ? 4 : 0) + (i._s.text.includes(x) ? 1 : 0); if (!s) return 0; n += s; }
    return n;
  }
  function hl(t, w) {
    if (!w.length) return esc(t);
    const re = new RegExp(`(${w.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
    return t.split(re).map((p, k) => (k % 2 ? `<mark>${esc(p)}</mark>` : esc(p))).join('');
  }
  function snippet(i, w) {
    if (!w.length || w.every(x => i._s.title.includes(x) || i.summary.toLowerCase().includes(x))) return '';
    const t = `${i.body} ${i.text}`.replace(/[#*`|]+|\[[ x]\]/g, ' ').replace(/\s+/g, ' '), at = t.toLowerCase().indexOf(w.find(x => t.toLowerCase().includes(x)) ?? '\u0000');
    return at < 0 ? '' : `<p class="hit">${at > 50 ? '… ' : ''}${hl(t.slice(Math.max(0, at - 50), at + 130), w)} …</p>`;
  }
  const row = (i, w = [], full = false) => `<article class="row${full ? ' year' : ''}">${ICON[i.type]}
    <div><span class="sr">${TYPES[i.type][0]}: </span><h3><a href="${href(i)}">${hl(i.title, w)}</a></h3><p>${hl(i.summary, w) || 'No summary yet'}</p>${snippet(i, w)}</div>
    <div class="pills">${i.private ? '<span class="pill plain">Private</span>' : ''}${topicLinks(i)}</div><div class="day">${day(i.date, full ? undefined : { day: 'numeric', month: 'short' })}</div></article>`;
  const group = (name, n) => `<h2 class="group">${esc(name)} <span>${n}</span></h2>`;

  function results() {
    const w = words();
    let list = items.filter(i => (!state.type || i.type === state.type) && (!state.topic || i.topics.includes(state.topic)));
    if (w.length) list = list.map(i => [score(i, w), i]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    if (!list.length) return items.length
      ? `<div class="empty"><h2>Nothing matches</h2><p>Try fewer words, or <button id="clear">show everything</button></p></div>`
      : `<div class="empty"><h2>Your hub is empty</h2><p>See <a href="#/add">how to add your first item</a>.</p></div>`;
    const shown = list.slice(0, state.max), more = list.length > shown.length ? `<p class="more"><button id="more">Show ${Math.min(100, list.length - shown.length)} more of ${list.length - shown.length}</button></p>` : '';
    if (w.length) return `${group('Results', list.length)}${shown.map(i => row(i, w, true)).join('')}${more}`;
    const groups = new Map(), put = (k, i) => groups.set(k, [...(groups.get(k) || []), i]);
    for (const i of shown) {
      if (state.group === 'date') put(day(i.date, { month: 'long', year: 'numeric' }), i);
      else if (state.group === 'type') put(TYPES[i.type][1], i);
      else for (const t of i.topics.length ? i.topics : ['']) put(t ? topicName(t) : 'No topic', i);
    }
    const g = [...groups]; if (state.group !== 'date') g.sort((a, b) => a[0].localeCompare(b[0]));
    return g.map(([k, v]) => `${group(k, v.length)}${v.map(i => row(i, [], state.group !== 'date')).join('')}`).join('') + more;
  }

  const openLi = (a, small) => `<li>${ICON.open}<div><a href="${href(a.item)}">${esc(plain(a.text))}</a>${small ? `<span class="small ${late(a) ? 'late' : ''}">${small}</span>` : ''}</div></li>`;
  function home() {
    const open = actions.filter(a => !a.done), n = t => items.filter(i => !t || i.type === t).length;
    const topics = topicIds.filter(t => items.some(i => i.topics.includes(t)));
    view.innerHTML = `${bar('Index', '', `<div class="find">${ICON.find}<input id="q" type="search" aria-label="Search titles, summaries and full text" placeholder="Search everything" autocomplete="off" value="${esc(state.q)}"><kbd>/</kbd></div>`)}
      ${!real.length && items.length ? '<p class="notice">These are sample items. They disappear when you add your first one. <a href="#/add">How to add</a></p>' : ''}
      <div class="tools"><div class="types" role="group" aria-label="Type">${['', ...Object.keys(TYPES)].filter(t => !t || n(t)).map(t => `<button data-type="${t}" aria-pressed="${state.type === t}">${t ? TYPES[t][1] : 'All'}</button>`).join('')}</div>
        <label>Topic <select id="topic"><option value="">All topics</option>${topics.map(t => `<option value="${esc(t)}"${state.topic === t ? ' selected' : ''}>${esc(topicName(t))}</option>`).join('')}</select></label>
        <label>Group by <select id="group">${[['date', 'Month'], ['topic', 'Topic'], ['type', 'Type']].map(([v, l]) => `<option value="${v}"${state.group === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <div class="home"><div id="list" aria-live="polite">${results()}</div>
      <aside class="margin">
        <section><h2>Open actions</h2><ul>${open.slice(0, 5).map(a => openLi(a, [a.due && (late(a) ? 'Overdue, ' : 'Due ') + (isDate(a.due) ? day(a.due) : esc(a.due)), a.owner && esc(a.owner)].filter(Boolean).join(', '))).join('') || '<li class="muted">None</li>'}</ul>${open.length > 5 ? `<a href="#/actions">All ${open.length} open actions</a>` : ''}</section>
        <section><h2>Latest decisions</h2><ul>${decisions.slice(0, 5).map(d => `<li>${ICON.decisions}<div><a href="${href(d.item)}">${esc(plain(d.text))}</a><span class="small">${day(d.item.date)}</span></div></li>`).join('') || '<li class="muted">None</li>'}</ul>${decisions.length > 5 ? `<a href="#/decisions">All ${decisions.length} decisions</a>` : ''}</section>
      </aside></div>`;
    const draw = () => { $('#list').innerHTML = results(); };
    $('#q').oninput = e => { state.q = e.target.value; state.max = 100; draw(); };
    $('#topic').onchange = e => { state.topic = e.target.value; draw(); };
    $('#group').onchange = e => { state.group = e.target.value; draw(); };
    view.querySelectorAll('[data-type]').forEach(b => { b.onclick = () => { state.type = b.dataset.type; view.querySelectorAll('[data-type]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); }; });
    $('#list').onclick = e => {
      if (e.target.id === 'more') { state.max += 100; draw(); }
      if (e.target.id === 'clear') { Object.assign(state, { q: '', type: '', topic: '' }); home(); $('#q').focus(); }
    };
  }

  function reader(id) {
    const i = byId.get(id); if (!i) return missing();
    const md = i.body ? render(i.body.replace(/^#\s+(.+)\n?/, (m, t) => (t.trim() === i.title ? '' : m)), { time: timeLink(i), link: linkFor(i) }) : { html: '', toc: [] };
    const isPage = /^html?$/.test(i.format), related = [...new Set([...i.related, ...items.filter(o => o.related.includes(i.id)).map(o => o.id)])].map(r => byId.get(r)).filter(Boolean);
    const facts = [['Type', TYPES[i.type][0] + (i.private ? ', private' : '')], ['Date', day(i.date)], ['Topic', topicLinks(i)], ['Length', esc(i.duration)], ['Status', esc(i.status)], ['Tags', i.tags.map(t => `<span class="pill plain">${esc(t)}</span>`).join('')]].filter(f => f[1]);
    const edit = location.protocol === 'file:' ? 'vscode://file' + new URL(i.path, location.href).pathname : '';
    const list = (t, l) => (l.length ? `<h2>${t}</h2><ul>${l.map(o => `<li><a href="${href(o)}">${esc(o.title)}</a></li>`).join('')}</ul>` : '');
    const video = /^https?:/i.test(i.video) ? `<a class="btn main" href="${esc(i.video)}" target="_blank" rel="noopener">Watch the recording</a>` : '';
    const dark = getComputedStyle(root).colorScheme === 'dark' || (!root.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
    const html = md.html.replace(/<span class="box" role="img" aria-label="(Done|Open)"><\/span>/g, (_, w) => `${w === 'Done' ? ICON.done : ICON.open}<span class="sr">${w}: </span>`);
    view.innerHTML = `<div class="bar"><a href="#/">Index</a><span class="muted" aria-hidden="true">›</span><span class="here">${esc(i.title)}</span></div>
      <div class="reader"><article class="paper${isPage ? ' framed' : ''}"><h1${isPage ? ' class="sr"' : ''}>${esc(i.title)}</h1>${i.summary && !isPage ? `<p class="lead">${esc(i.summary)}</p>` : ''}
      ${html ? `<div class="body">${html}</div>` : ''}${isPage ? `<iframe src="${esc(i.path)}#${dark ? 'dark' : 'light'}" title="${esc(i.title)}" sandbox="${i.scripts ? 'allow-scripts' : 'allow-same-origin'} allow-popups"></iframe>` : ''}</article>
      <aside class="props">${video}${i.format !== 'md' ? `<a class="btn main" href="${esc(i.path)}" target="_blank" rel="noopener">${isPage ? 'Open full page' : `Open the ${esc(i.format)} file`}</a>` : ''}${edit ? `<a class="btn" href="${esc(edit)}">Edit in VS Code</a>` : ''}
      <dl>${facts.map(f => `<dt>${f[0]}</dt><dd>${f[1]}</dd>`).join('')}</dl>
      ${md.toc.length > 1 ? `<div class="toc"><h2>On this page</h2><ul>${md.toc.map(t => `<li class="n${t.n}"><a href="#" data-to="${esc(t.id)}">${esc(t.text)}</a></li>`).join('')}</ul></div>` : ''}${list('Related', related)}</aside></div>`;
    view.querySelectorAll('[data-to]').forEach(a => { a.onclick = e => { e.preventDefault(); document.getElementById(a.dataset.to).scrollIntoView(); }; });
    return i.title;
  }

  function topicsPage() {
    view.innerHTML = `${bar('Topics')}<table class="list"><thead><tr><th>Topic</th><th>Items</th><th>Last added</th></tr></thead><tbody>${topicIds.map(t => {
      const l = items.filter(i => i.topics.includes(t)), p = l.find(i => i.type === 'topic');
      return `<tr><td>${dot(t)} <a href="#/topic/${encodeURIComponent(t)}">${esc(topicName(t))}</a>${p ? `<span class="small">${esc(p.summary)}</span>` : ''}</td><td>${count(l.length, 'item')}</td><td class="when">${l[0] ? day(l[0].date) : ''}</td></tr>`;
    }).join('')}</tbody></table>`;
    return 'Topics';
  }
  function topicPage(t) {
    const l = items.filter(i => i.topics.includes(t)), p = l.find(i => i.type === 'topic'), rest = l.filter(i => i !== p), open = actions.filter(a => !a.done && a.item.topics.includes(t));
    view.innerHTML = `${bar(topicName(t), dot(t))}<div class="home"><div>${p ? `<div class="paper" style="padding-block:28px 32px"><p class="lead" style="margin-top:0">${esc(p.summary)}</p><div class="body">${render(p.body, { link: linkFor(p) }).html}</div></div>` : ''}${group('Items', rest.length)}${rest.map(i => row(i, [], true)).join('')}</div>
      <aside class="margin"><section><h2>Open actions</h2><ul>${open.map(a => openLi(a, esc(a.owner || ''))).join('') || '<li class="muted">None</li>'}</ul></section></aside></div>`;
    return topicName(t);
  }
  function decisionsPage() {
    view.innerHTML = `${bar('Decisions')}<p class="intro">Taken from the “Decisions” section of every recording and note, newest first.</p><table class="list"><thead><tr><th>Decision</th><th>Decided in</th><th>Date</th></tr></thead><tbody>${decisions.map(d => `<tr><td>${line(d)}</td><td><a href="${href(d.item)}">${esc(d.item.title)}</a></td><td class="when">${day(d.item.date)}</td></tr>`).join('') || '<tr><td>No decisions recorded yet.</td></tr>'}</tbody></table>`;
    return 'Decisions';
  }
  function actionsPage() {
    const l = actions.filter(a => state.done || !a.done);
    view.innerHTML = `${bar(count(actions.filter(a => !a.done).length, 'open action'), '', `<div class="end"><button id="done">${state.done ? 'Hide finished' : 'Show finished'}</button></div>`)}<p class="intro">To close one, change its <code>- [ ]</code> to <code>- [x]</code> in the source file and rebuild, or ask Claude to.</p><table class="list"><thead><tr><th>Action</th><th>Owner</th><th>Due</th><th>From</th></tr></thead><tbody>${l.map(a => `<tr class="${a.done ? 'is-done' : ''}"><td><div class="act">${a.done ? ICON.done : ICON.open}<span>${line(a)}</span></div></td><td>${esc(a.owner || 'Not stated')}</td><td class="when ${late(a) ? 'late' : ''}">${a.done ? 'Done' : a.due ? (late(a) ? 'Overdue, ' : '') + (isDate(a.due) ? day(a.due) : esc(a.due)) : 'Not stated'}</td><td><a href="${href(a.item)}">${esc(a.item.title)}</a></td></tr>`).join('') || '<tr><td>No actions.</td></tr>'}</tbody></table>`;
    $('#done').onclick = () => { state.done = !state.done; actionsPage(); $('#done').focus(); };
    return 'Actions';
  }
  function attention() {
    view.innerHTML = `${bar('Needs attention')}<p class="intro">Ask Claude: “Run node hub.mjs check and fix every problem it lists.”</p><table class="list"><thead><tr><th>Problem</th><th>Item</th></tr></thead><tbody>${items.flatMap(i => i.problems.map(p => `<tr><td>${esc(p.message)}<span class="small">${esc(p.fix)}</span></td><td><a href="${href(i)}">${esc(i.title)}</a></td></tr>`)).join('') || '<tr><td>Nothing to fix.</td></tr>'}</tbody></table>`;
    return 'Needs attention';
  }
  function add() {
    const P = [
      ['A recording', 'Add this recording to the hub. Transcript: PATH/TO/TRANSCRIPT. Video link: URL. Topic: TOPIC. Date: YYYY-MM-DD.'],
      ['A file you already have', 'Import this file into the hub: PATH/TO/FILE. Topic: TOPIC.'],
      ['A new document', 'Create a hub document called "TITLE" about SUBJECT, using this source: PATH/TO/SOURCE.'],
      ['A tidy-up', 'Run node hub.mjs tidy and node hub.mjs check, then fix every problem they list.'],
    ];
    view.innerHTML = `${bar('How to add')}<div class="paper"><div class="body"><p style="margin-top:0">Open this folder in VS Code, start Claude, and paste one of these. Replace the words in capitals.</p>
      ${P.map(([t, p]) => `<h3>${t}</h3><div class="prompt"><pre>${esc(p)}</pre><button data-copy="${esc(p)}">Copy</button></div>`).join('')}
      <p>Private items: add “Make it private.” They are stored in a folder that is never sent to GitHub.</p>
      <h2>File names</h2><div class="scroll"><table><thead><tr><th>Type</th><th>Folder</th><th>Example name</th></tr></thead><tbody>
      <tr><td>Recording</td><td><code>content/recordings</code></td><td><code>2026-12-16-release-planning-january.md</code></td></tr><tr><td>Note</td><td><code>content/notes</code></td><td><code>2026-12-05-retry-rules-explained.md</code></td></tr>
      <tr><td>Document</td><td><code>content/docs</code></td><td><code>2026-12-09-release-checklist.html</code></td></tr><tr><td>Topic page</td><td><code>content/topics</code></td><td><code>integrations.md</code></td></tr></tbody></table></div>
      <p>Date first, then a short title in lower case with hyphens. No “final”, “copy” or “v2”. The full rules are in <code>docs/naming-and-folders.md</code>.</p></div></div>`;
    view.querySelectorAll('[data-copy]').forEach(b => { b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren(b.previousElementSibling); b.textContent = 'Selected'; } }; });
    return 'How to add';
  }
  const missing = () => { view.innerHTML = `${bar('Not found')}<div class="empty"><h2>That item is not here</h2><p>It may have been renamed or removed. <a href="#/">Go to the index</a></p></div>`; return 'Not found'; };

  const root = document.documentElement;
  function nav(page, id) {
    const issues = items.filter(i => i.problems.length).length;
    const a = (to, icon, label, n, on, c = '') => `<a class="${c}" href="#/${to}"${on ? ' aria-current="page"' : ''}>${icon}<span>${esc(label)}</span>${n ? `<b>${n}</b>` : ''}</a>`;
    $('#nav').innerHTML = a('', ICON.index, 'Index', items.length, page === '' || page === 'item') + a('actions', ICON.open, 'Actions', actions.filter(x => !x.done).length, page === 'actions')
      + a('decisions', ICON.decisions, 'Decisions', decisions.length, page === 'decisions') + a('topics', ICON.topic, 'Topics', topicIds.length, page === 'topics')
      + (issues ? a('attention', ICON.attention, 'Needs attention', issues, page === 'attention') : '') + a('add', ICON.add, 'How to add', 0, page === 'add')
      + (topicIds.length ? '<h2>Topics</h2>' : '') + topicIds.map(t => a(`topic/${encodeURIComponent(t)}`, dot(t), topicName(t), items.filter(i => i.topics.includes(t)).length, page === 'topic' && id === t, 't')).join('');
  }
  let first = true;
  function route() {
    const [page = '', id] = location.hash.replace(/^#\/?/, '').split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } });
    if (page === 'main') return;
    const title = { '': home, topics: topicsPage, topic: () => topicPage(id), decisions: decisionsPage, actions: actionsPage, attention, add, item: () => reader(id) }[page] || missing;
    const t = title();
    document.title = t ? `${t} | ${cfg.name}` : cfg.name;
    nav(page, id);
    if (!first) { scrollTo(0, 0); $('#main').scrollTop = 0; $('#main').focus({ preventScroll: true }); } first = false;
  }
  $('#name').textContent = cfg.name; $('#logo').textContent = cfg.name.trim().charAt(0).toUpperCase();
  $('#built').textContent = data.built ? `Index built ${day(data.built)}` : 'Run node hub.mjs build to create the index.';
  const setMode = v => { if (v === 'auto') delete root.dataset.theme; else root.dataset.theme = v === 'light' ? v : 'dark'; $('#mode').value = root.dataset.theme || 'auto'; };
  let saved; try { saved = localStorage.hubMode; } catch {}
  setMode(saved || cfg.appearance || 'dark');
  $('#mode').onchange = e => { setMode(e.target.value); try { localStorage.hubMode = e.target.value; } catch {} if (view.querySelector('iframe')) route(); };
  addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && $('#q')) { e.preventDefault(); $('#q').focus(); } });
  addEventListener('hashchange', route); route();
}
