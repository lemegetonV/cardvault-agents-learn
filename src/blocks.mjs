// The building blocks of the new lesson pattern (2026-12 redesign).
// Each returns an HTML string; src/site.js brings them to life, and every one still reads without it.
import { readFileSync } from 'node:fs';
import { esc, md, highlight, checkExcerpt, excerptProblems, callout } from './components.mjs';
import { glossary } from '../content/glossary.mjs';
import { lessonUrl, site } from '../content/site.mjs';

// ---------------------------------------------------------------- A moment in the chat

/**
 * A chat as alice sees it, with the hidden tool requests shown as gold cards between the bubbles.
 * turns: ['you', text] | ['bot', text] | ['tool', name, input, result] | ['note', text]
 * play: true shows one message at a time with a Next button.
 * who: speaker names for the two sides, e.g. { you: 'Interviewer', bot: 'You' } in a mock interview.
 */
export function chat(turns, { title = 'CardVault assistant', caption = '', play = false, who = {} } = {}) {
  const names = { you: 'alice', bot: 'Assistant', ...who };
  const items = turns.map(([kind, a, b, c]) => {
    if (kind === 'you') return `<div class="cb you"><span class="who">${esc(names.you)}</span><p>${md(a)}</p></div>`;
    if (kind === 'bot') return `<div class="cb bot"><span class="who">${esc(names.bot)}</span><p>${md(a)}</p></div>`;
    if (kind === 'tool') {
      return `<div class="tc"><span class="tc-label">Tool request · alice does not see this</span>`
        + `<code class="tc-call">${esc(a)}(${esc(b || '')})</code>`
        + (c ? `<span class="tc-result">${md(c)}</span>` : '') + `</div>`;
    }
    return `<p class="cnote">${md(a)}</p>`;
  }).join('');
  return `<figure class="chat${play ? ' play' : ''}"><div class="chat-head"><span class="dot"></span><span>${esc(title)}</span></div>`
    + `<div class="chat-body">${items}</div>`
    + (play ? `<div class="chat-ctl"><button type="button" class="btn primary" data-chat="next">Next message</button><button type="button" class="btn" data-chat="all">Show all</button></div>` : '')
    + (caption ? `<figcaption>${caption}</figcaption>` : '') + `</figure>`;
}

// ---------------------------------------------------------------- The idea in one picture, step by step

/** Wrap SVG parts that appear at step n (1-based). Before n they are faint, at n they glow. */
export const at = (n, inner) => `<g class="ws" data-s="${n}">${inner}</g>`;

/**
 * A diagram that builds up one step at a time.
 * svg: an svg() string whose parts are wrapped in at(n, ...); steps: [{ title, note }]
 */
export function walk({ id, svg, steps, caption = '' }) {
  const list = steps.map((s) => `<li><b>${esc(s.title)}.</b> ${md(s.note)}</li>`).join('');
  const data = JSON.stringify(steps.map((s) => ({ title: s.title, note: md(s.note) }))).replace(/</g, '\\u003c');
  return `<figure class="walk wide" id="${esc(id)}"><div class="fig">${svg}</div>`
    + `<div class="walk-ctl"><button type="button" class="btn primary" data-walk="next">Start</button>`
    + `<button type="button" class="btn" data-walk="prev" disabled>Back</button>`
    + `<span class="walk-dots" aria-hidden="true">${steps.map(() => '<i></i>').join('')}</span></div>`
    + `<div class="walk-note" aria-live="polite"><b>${steps.length} steps</b>Press Start to build the picture one step at a time.</div>`
    + `<ol class="walk-list">${list}</ol>`
    + `<script type="application/json" class="walk-data">${data}</script>`
    + (caption ? `<figcaption>${caption}</figcaption>` : '') + `</figure>`;
}

// ---------------------------------------------------------------- Try it small: real Python in the page

const TOYS = new URL('../toys/', import.meta.url);

/**
 * A toy from toys/ that the reader can run, change and run again, in the page (Pyodide).
 * output: the real output of `python toys/<file>`, shown when the page cannot run Python.
 */
export function runPy({ file, output, task = '', local = '' }) {
  // local: the toy needs a library that cannot run in the browser; say how to run it on a laptop instead.
  let src;
  try { src = readFileSync(new URL(file, TOYS), 'utf8').replace(/\s+$/, ''); } catch { excerptProblems.push(`runPy: toys/${file} does not exist`); src = ''; }
  if (local) {
    return `<div class="runpy local wide-ok" data-file="${esc(file)}">`
      + `<div class="code-head"><span>toys/${esc(file)}</span><span><a href="/toys/${esc(file)}" download>Download</a></span></div>`
      + `<pre class="rp-view"><code>${highlight(src, 'python')}</code></pre>`
      + `<div class="rp-bar"><span class="rp-status">${md(local)}</span></div>`
      + `<div class="rp-out"><span class="rp-out-label">Output (a real run)</span><pre>${esc(output)}</pre></div>`
      + `</div>` + (task ? callout('task', 'Change one line', task) : '');
  }
  return `<div class="runpy wide-ok" data-file="${esc(file)}">`
    + `<div class="code-head"><span>toys/${esc(file)}</span><span><a href="/toys/${esc(file)}" download>Download</a></span></div>`
    + `<div class="rp-code"><pre class="rp-view"><code>${highlight(src, 'python')}</code></pre>`
    + `<textarea class="rp-edit" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="Edit the code" hidden>${esc(src)}</textarea></div>`
    + `<div class="rp-bar"><button type="button" class="btn primary rp-run" disabled>Run</button>`
    + `<button type="button" class="btn rp-change" disabled>Edit the code</button>`
    + `<button type="button" class="btn rp-reset" hidden disabled>Restore original</button>`
    + `<span class="rp-status">Runs real Python in this page. The first run downloads Python (about 10 MB).</span></div>`
    + `<div class="rp-out" aria-live="polite"><span class="rp-out-label">Output</span><pre>${esc(output)}</pre></div>`
    + `<textarea class="rp-orig" hidden>${esc(src)}</textarea>`
    + `</div>` + (task ? callout('task', 'Change one line', task) : '');
}

// ---------------------------------------------------------------- See it in CardVault: click a line

/** Split highlighted HTML into lines, closing and reopening spans across line breaks. */
function splitLines(html) {
  const out = [];
  let line = '';
  const open = [];
  for (const m of html.matchAll(/(<span[^>]*>)|(<\/span>)|(\n)|([^<\n]+)/g)) {
    if (m[1]) { open.push(m[1]); line += m[1]; } else if (m[2]) { open.pop(); line += m[2]; } else if (m[3]) {
      out.push(line + '</span>'.repeat(open.length));
      line = open.join('');
    } else line += m[4];
  }
  out.push(line);
  return out;
}

/**
 * Real code with numbered stops. Click a number (or Next) to read what that line does.
 * notes: [[text that identifies the line, html], ...] in the order they appear.
 */
export function codeWalk({ title, src, notes, lang = 'python' }) {
  const clean = src.replace(/^\n/, '').replace(/\s+$/, '');
  checkExcerpt(title, clean);
  const raw = clean.split('\n');
  const html = splitLines(highlight(clean, lang));
  const stopAt = new Map();
  let from = 0;
  notes.forEach(([find], k) => {
    const i = raw.findIndex((l, j) => j >= from && l.includes(find));
    if (i < 0) { excerptProblems.push(`codeWalk ${title}: no line with ${find}`); return; }
    stopAt.set(i, k);
    from = i + 1;
  });
  const body = html.map((h, i) => (stopAt.has(i)
    ? `<span class="cw-line stop" data-k="${stopAt.get(i)}"><button type="button" class="cw-n" data-k="${stopAt.get(i)}" aria-label="Note ${stopAt.get(i) + 1}">${stopAt.get(i) + 1}</button>${h || ' '}</span>`
    : `<span class="cw-line">${h || ' '}</span>`)).join('\n');
  const list = notes.map(([, n], k) => `<li data-k="${k}">${n}</li>`).join('');
  const file = title.match(/^((?:app|scripts|evals|\.github)\/\S+)/);
  const toy = title.match(/^toys\/(\S+)/);
  const ref = /\(step 1\)$/.test(title) ? 'agent-handwritten' : site.cardvaultCommit;
  const right = file ? `<a href="${esc(`${site.cardvaultRepo}/blob/${ref}/${file[1]}`)}">Full file</a>`
    : toy ? `<a href="/toys/${esc(toy[1])}" download>Download</a>` : '';
  return `<div class="codewalk wide-ok"><div class="code-head"><span>${esc(title)}</span><span>${notes.length} stops${right ? ` · ${right}` : ''}</span></div>`
    + `<pre><code>${body}</code></pre>`
    + `<div class="cw-panel" aria-live="polite"><div class="cw-note"><b>Click a number</b>Each numbered line has a short note. Start at 1, or press Next.</div>`
    + `<div class="cw-ctl"><button type="button" class="btn" data-cw="prev" disabled>Back</button><button type="button" class="btn primary" data-cw="next">Next</button></div></div>`
    + `<ol class="cw-list">${list}</ol></div>`;
}

// ---------------------------------------------------------------- Words defined once

/** A word from content/glossary.mjs: tap or hover for its meaning. label defaults to the word. */
export function w(key, label = '') {
  const g = glossary[key];
  if (!g) { excerptProblems.push(`glossary has no entry for ${key}`); return esc(label || key); }
  const more = g.lesson ? `<a href="${lessonUrl(g.lesson)}">More</a>` : '';
  return `<span class="wd"><button type="button" class="wd-btn" aria-expanded="false">${esc(label || key)}</button>`
    + `<span class="wd-pop" role="note" hidden><b>${esc(g.word || key)}</b> ${md(g.def)} ${more}</span></span>`;
}

// ---------------------------------------------------------------- Do it

/** A small task with a hint and a worked answer, both closed until opened. */
export function doIt({ task, hint = '', answer }) {
  return `<section class="doit"><p class="doit-label">Do it</p>${task}`
    + (hint ? `<details class="reveal hint"><summary>Hint</summary><div class="reveal-body">${hint}</div></details>` : '')
    + `<details class="reveal answer"><summary>A worked answer</summary><div class="reveal-body">${answer}</div></details></section>`;
}

/** A question to answer in your head before reading on. The answer opens on demand. */
export function predict(q, answerHtml) {
  return `<div class="predict"><p class="predict-q"><span>Predict</span>${md(q)}</p>`
    + `<details><summary>Show the answer</summary><div>${answerHtml}</div></details></div>`;
}
