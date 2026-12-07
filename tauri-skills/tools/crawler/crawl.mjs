import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';

const run = promisify(execFile);
const ROOT = 'https://v2.tauri.app/';
const OUT = process.argv[2];
if (!OUT) {
  console.error('usage: node crawl.mjs <output-dir>');
  process.exit(1);
}
const PAGES = path.join(OUT, '_urls.md');
const WORKERS = 4;
const EXCLUDE = /^\/(blog|release|rss|zh-cn|fr|es|it|ja|ko|_astro)(\/|$)/;

const EXTRACT = `
(() => {
  const links = [...new Set([...document.querySelectorAll('a[href]')].map(a => a.href.split('#')[0].split('?')[0]))];
  const src = document.querySelector('.sl-markdown-content');
  const title = document.querySelector('main h1')?.textContent.trim() || document.title;
  if (!src) return JSON.stringify({ url: location.href, title, html: '', links });
  const c = src.cloneNode(true);
  c.querySelectorAll('svg[aria-label], [title].icon').forEach(e => e.replaceWith(document.createTextNode(e.getAttribute('aria-label') || e.getAttribute('title'))));
  c.querySelectorAll('td div, th div').forEach(d => { const s = document.createElement('span'); s.innerHTML = d.innerHTML; d.replaceWith(s); });
  c.querySelectorAll('script, style, link, .sl-anchor-link, .copy, svg').forEach(e => e.remove());
  c.querySelectorAll('a[href]').forEach(a => a.setAttribute('href', a.href));
  c.querySelectorAll('img[src]').forEach(i => i.setAttribute('src', i.src));
  c.querySelectorAll('starlight-tabs').forEach(t => {
    const out = document.createElement('div');
    const tabs = [...t.querySelectorAll('[role=tab]')];
    t.querySelectorAll('[role=tabpanel]').forEach((p, i) => {
      const label = document.createElement('p');
      label.innerHTML = '<strong>' + (tabs[i]?.textContent.trim() || 'Tab ' + (i + 1)) + '</strong>';
      out.appendChild(label);
      while (p.firstChild) out.appendChild(p.firstChild);
    });
    t.replaceWith(out);
  });
  c.querySelectorAll('.expressive-code').forEach(ec => {
    const frag = document.createElement('div');
    ec.querySelectorAll('figure').forEach(f => {
      const t = f.querySelector('figcaption .title')?.textContent.trim();
      if (t) { const p = document.createElement('p'); p.innerHTML = '<em>' + t.replace(/</g, '&lt;') + '</em>'; frag.appendChild(p); }
      const pre = f.querySelector('pre');
      if (!pre) return;
      const lines = [...pre.querySelectorAll('.ec-line')].map(l => (l.querySelector('.code') || l).textContent);
      const np = document.createElement('pre');
      const code = document.createElement('code');
      const lang = pre.getAttribute('data-language');
      if (lang) code.className = 'language-' + lang;
      code.textContent = lines.length ? lines.join('\\n') : pre.textContent;
      np.appendChild(code);
      frag.appendChild(np);
    });
    ec.replaceWith(frag);
  });
  c.querySelectorAll('aside.starlight-aside').forEach(a => {
    const bq = document.createElement('blockquote');
    const t = a.querySelector('.starlight-aside__title')?.textContent.trim();
    if (t) { const p = document.createElement('p'); p.innerHTML = '<strong>' + t + '</strong>'; bq.appendChild(p); }
    const body = a.querySelector('.starlight-aside__content') || a;
    while (body.firstChild) bq.appendChild(body.firstChild);
    a.replaceWith(bq);
  });
  return JSON.stringify({ url: location.href, title, html: c.innerHTML, links });
})()
`;

const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' });
td.use(gfm);
td.addRule('flatCell', {
  filter: ['th', 'td'],
  replacement: (content, node) => {
    const first = Array.prototype.filter.call(node.parentNode.childNodes, n => n.nodeType === 1)[0] === node;
    return (first ? '| ' : ' ') + content.replace(/\s*\n\s*/g, ' ').replace(/\|/g, '\\|').trim() + ' |';
  },
});
td.addRule('fencedLang', {
  filter: n => n.nodeName === 'PRE' && n.firstChild?.nodeName === 'CODE',
  replacement: (_, n) => {
    const code = n.firstChild;
    const lang = (code.getAttribute('class') || '').replace(/^language-/, '');
    const text = code.textContent.replace(/\n$/, '');
    const fence = text.includes('```') ? '````' : '```';
    return `\n\n${fence}${lang}\n${text}\n${fence}\n\n`;
  },
});

const norm = u => {
  try {
    const x = new URL(u);
    if (x.origin !== 'https://v2.tauri.app') return null;
    let p = x.pathname;
    if (/\.[a-z0-9]+$/i.test(p) || /%3C|%3E/i.test(p)) return null;
    if (!p.endsWith('/')) p += '/';
    if (p === '/' || EXCLUDE.test(p)) return null;
    return ROOT + p.slice(1);
  } catch { return null; }
};

const outFile = u => {
  const p = new URL(u).pathname.replace(/^\/|\/$/g, '');
  return path.join(OUT, p + '.md');
};

const status = new Map();
const queue = [];
const add = u => {
  const n = norm(u);
  if (n && !status.has(n)) { status.set(n, ' '); queue.push(n); }
};

const writePages = () => {
  const lines = [...status.keys()].sort().map(u => `- [${status.get(u)}] ${u}`);
  const done = [...status.values()].filter(v => v === 'x').length;
  fs.writeFileSync(PAGES, `# Tauri v2 docs pages\n\nDone: ${done}/${status.size}\n\n${lines.join('\n')}\n`);
};

async function fetchPage(session, url) {
  await run('agent-browser', ['--session', session, 'open', url], { maxBuffer: 1 << 26 });
  await run('agent-browser', ['--session', session, 'wait', '--load', 'networkidle'], { maxBuffer: 1 << 26 }).catch(() => {});
  const { stdout } = await run('agent-browser', ['--session', session, 'eval', '-b', Buffer.from(EXTRACT).toString('base64')], { maxBuffer: 1 << 28 });
  return JSON.parse(JSON.parse(stdout.trim()));
}

async function worker(id) {
  const session = `tauri-${id}`;
  let idle = 0;
  while (true) {
    const url = queue.shift();
    if (!url) {
      if (inflight === 0 || idle > 600) return;
      idle++;
      await new Promise(r => setTimeout(r, 100));
      continue;
    }
    idle = 0;
    inflight++;
    try {
      let data;
      for (let attempt = 1; ; attempt++) {
        try { data = await fetchPage(session, url); break; }
        catch (e) { if (attempt >= 3) throw e; }
      }
      data.links.forEach(add);
      const final = norm(data.url);
      if (final && final !== url) add(final);
      if (!data.html || data.title === '404') { status.set(url, '-'); console.log(`[${id}] no content ${url}`); }
      else {
        const md = `# ${data.title}\n\nSource: ${url}\n\n${td.turndown(data.html).trim()}\n`;
        const f = outFile(url);
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f, md);
        status.set(url, 'x');
        console.log(`[${id}] ok ${url}`);
      }
    } catch (e) {
      status.set(url, '!');
      console.log(`[${id}] FAIL ${url}: ${e.message.split('\n')[0]}`);
    } finally {
      inflight--;
      writePages();
    }
  }
}

let inflight = 0;
fs.mkdirSync(OUT, { recursive: true });
add(ROOT + 'start/');
writePages();
await Promise.all(Array.from({ length: WORKERS }, (_, i) => worker(i)));
writePages();
for (let i = 0; i < WORKERS; i++) await run('agent-browser', ['--session', `tauri-${i}`, 'close']).catch(() => {});
console.log('DONE', [...status.values()].reduce((a, v) => (a[v] = (a[v] || 0) + 1, a), {}));
