// Small Markdown reader. Raw HTML is always shown as text, never run.
(function (g) {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = u => { const s = u.replace(/[\u0000-\u0020]/g, ''); return /^[a-z][a-z0-9+.-]*:/i.test(s) && !/^(https?|mailto|file):/i.test(s) ? '#' : u.trim(); };
  const slug = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section';

  function inline(src, o = {}) {
    const keep = [], hold = h => `\u0001${keep.push(h) - 1}\u0002`;
    const link = (url, label, img) => {
      let u = safeUrl(url); if (o.link) u = o.link(u, img);
      if (img) return hold(`<img src="${esc(u)}" alt="${esc(label)}" loading="lazy">`);
      const out = /^(https?|file):/i.test(u) ? ' target="_blank" rel="noopener"' : '';
      return hold(`<a href="${esc(u)}"${out}>`) + label + hold('</a>');
    };
    let s = src.replace(/[\u0001\u0002]/g, '')
      .replace(/(`+)(.+?)\1/g, (_, t, c) => hold(`<code>${esc(c.trim())}</code>`))
      .replace(/\\([\\`*_{}\[\]()#+\-.!|~])/g, (_, c) => hold(esc(c)))
      .replace(/!\[([^\]]*)\]\(\s*<?([^\s)>]+)>?[^)]*\)/g, (_, a, u) => link(u, a, true))
      .replace(/\[([^\]]+)\]\(\s*<?((?:[^\s()<>]|\([^\s()]*\))+)>?(?:\s+"[^"]*")?\s*\)/g, (_, a, u) => link(u, a))
      .replace(/<(https?:\/\/[^\s>]+)>/g, (_, u) => link(u, u))
      .replace(/(^|[\s(])(https?:\/\/[^\s<]*[^\s<.,;:!?)\]])/g, (_, p, u) => p + link(u, u))
      .replace(/\[((?:\d{1,2}:)?\d{1,2}:\d{2})\]/g, (_, t) => {
        const sec = t.split(':').reduce((a, b) => a * 60 + +b, 0), u = o.time && o.time(sec);
        return hold(u ? `<a class="time" href="${esc(safeUrl(u))}" target="_blank" rel="noopener" title="Open the video here">${t}</a>` : `<span class="time">${t}</span>`);
      });
    s = esc(s)
      .replace(/\*\*(?=\S)(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^\w])__(?=\S)(.+?)__(?!\w)/g, '$1<strong>$2</strong>')
      .replace(/\*(?=\S)([^*]+?)\*/g, '<em>$1</em>').replace(/(^|[^\w])_(?=\S)([^_]+?)_(?!\w)/g, '$1<em>$2</em>')
      .replace(/~~(.+?)~~/g, '<del>$1</del>');
    return s.replace(/\u0001(\d+)\u0002/g, (_, n) => keep[n]).replace(/\u0001(\d+)\u0002/g, (_, n) => keep[n]);
  }

  const LI = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
  const cells = r => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));

  function render(src, o = {}) {
    const toc = [], used = {}, L = src.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
    const start = l => /^(#{1,6}\s|\s*(```|~~~)|\s*>|\s*([-*_])(\s*\3){2,}\s*$)/.test(l) || LI.test(l);
    const isTable = (a, i) => /\|/.test(a[i]) && i + 1 < a.length && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(a[i + 1]) && /\|/.test(a[i + 1]);
    function blocks(a) {
      let out = '', i = 0, m;
      while (i < a.length) {
        const l = a[i];
        if (!l.trim()) { i++; continue; }
        if ((m = l.match(/^\s*(```+|~~~+)\s*(\S*)/))) {
          const code = []; i++;
          while (i < a.length && !a[i].trim().startsWith(m[1])) code.push(a[i++]);
          i++; out += `<pre tabindex="0"><code>${esc(code.join('\n'))}</code></pre>`; continue;
        }
        if ((m = l.match(/^(#{1,6})\s+(.*?)\s*#*$/))) {
          const n = Math.max(2, m[1].length), plain = m[2].replace(/[*_`]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
          let id = 's-' + slug(plain); used[id] = (used[id] || 0) + 1; if (used[id] > 1) id += '-' + used[id];
          if (n < 4) toc.push({ id, n, text: plain });
          out += `<h${n} id="${id}">${inline(m[2], o)}</h${n}>`; i++; continue;
        }
        if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out += '<hr>'; i++; continue; }
        if (/^\s*>/.test(l)) {
          const q = []; while (i < a.length && a[i].trim() && (/^\s*>/.test(a[i]) || !start(a[i]))) q.push(a[i++].replace(/^\s*>\s?/, ''));
          out += `<blockquote>${blocks(q)}</blockquote>`; continue;
        }
        if (isTable(a, i)) {
          const head = cells(l), rows = []; i += 2;
          while (i < a.length && a[i].trim() && /\|/.test(a[i])) rows.push(cells(a[i++]));
          out += `<div class="scroll" tabindex="0"><table><thead><tr>${head.map(c => `<th>${inline(c, o)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${head.map((_, k) => `<td>${inline(r[k] || '', o)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
          continue;
        }
        if ((m = l.match(LI))) {
          const ind = m[1].length, ord = /\d/.test(m[2]), items = [];
          while (i < a.length) {
            const k = a[i].match(LI);
            if (k && k[1].length <= ind + 1 && k[1].length >= ind && /\d/.test(k[2]) === ord) { items.push([k[3]]); i++; }
            else if (!a[i].trim()) { if (i + 1 < a.length && (/^\s{2,}\S/.test(a[i + 1]) && a[i + 1].search(/\S/) > ind || (LI.test(a[i + 1]) && a[i + 1].search(/\S/) >= ind && /^\s*\d/.test(a[i + 1]) === ord))) { items.at(-1).push(''); i++; } else break; }
            else if (a[i].search(/\S/) > ind || (!start(a[i]) && a[i - 1].trim())) items.at(-1).push(a[i++]);
            else break;
          }
          out += `<${ord ? `ol start="${parseInt(m[2], 10)}"` : 'ul'}>` + items.map(it => {
            const t = it[0].match(/^\[([ xX])\]\s+(.*)$/); if (t) it[0] = t[2];
            const rest = it.slice(1), min = Math.min(...rest.filter(x => x.trim()).map(x => x.search(/\S/)));
            let html = blocks([it[0], ...rest.map(x => x.slice(Math.min(min, x.search(/\S|$/))))]);
            html = html.replace(/^<p>([\s\S]*?)<\/p>/, '$1');
            return t ? `<li class="task${/x/i.test(t[1]) ? ' done' : ''}"><span class="box" role="img" aria-label="${/x/i.test(t[1]) ? 'Done' : 'Open'}"></span><div>${html}</div></li>` : `<li>${html}</li>`;
          }).join('') + `</${ord ? 'ol' : 'ul'}>`;
          continue;
        }
        const p = [l]; i++;
        while (i < a.length && a[i].trim() && !start(a[i]) && !isTable(a, i)) p.push(a[i++]);
        out += `<p>${inline(p.map(x => x.trimStart()).join('\n'), o).replace(/( {2,}|\\)\n/g, '<br>')}</p>`;
      }
      return out;
    }
    return { html: blocks(L), toc };
  }
  g.HubMarkdown = { render, inline, esc };
})(globalThis);
