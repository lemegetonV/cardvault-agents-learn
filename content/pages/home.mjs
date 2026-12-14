import { page } from '../../src/layout.mjs';
import { esc } from '../../src/components.mjs';
import { tracks, lessonUrl, site } from '../site.mjs';

// The four characters every lesson uses. Colours keep their meaning: green is the bank, slate is outside it.
const cast = [
  ['you', 'alice', 'A CardVault customer with four cards. She asks the questions.', 'plain'],
  ['bot', 'The assistant', 'The bank’s support agent. You build it, page by page.', 'bank'],
  ['model', 'Claude', 'The language model the assistant asks to think. It only writes text.', 'mock'],
  ['bank', 'The bank', 'CardVault’s own services: cards, wallet, purchases. The facts live here.', 'bank'],
];

const icon = {
  you: '<circle cx="16" cy="11" r="5"/><path d="M6 27c1.5-5.5 5.5-8 10-8s8.5 2.5 10 8"/>',
  bot: '<rect x="6" y="9" width="20" height="15" rx="5"/><circle cx="12.5" cy="16.5" r="1.6"/><circle cx="19.5" cy="16.5" r="1.6"/><path d="M16 9V5"/>',
  model: '<path d="M7 10h18M7 16h12M7 22h15"/>',
  bank: '<path d="M5 13 16 6l11 7M8 13v10M13 13v10M19 13v10M24 13v10M5 26h22"/>',
};

export function homePage() {
  const t = tracks[0];
  const firstReady = (m) => m.lessons.find(([, , ok]) => ok);
  const parts = t.parts.map((p, pi) => {
    const mods = p.modules.map((m) => {
      const first = firstReady(m);
      const ready = m.lessons.filter(([, , ok]) => ok).length;
      const pages = `${m.lessons.length} page${m.lessons.length === 1 ? '' : 's'}`;
      const status = ready === 0 ? '<span class="soon-tag">soon</span>' : ready < m.lessons.length ? `<span class="soon-tag">${ready} of ${m.lessons.length} ready</span>` : '';
      const inner = `<span class="mm-title">${esc(m.title)}</span><span class="mm-blurb">${esc(m.blurb)}</span><span class="mm-foot">${pages}${status}</span>`;
      return first ? `<a class="map-mod" href="${lessonUrl(first[0])}">${inner}</a>` : `<div class="map-mod later">${inner}</div>`;
    }).join('');
    return `<li class="map-part"><div class="mp-head"><span class="mp-n">${pi + 1}</span><div><h3>${esc(p.title)}</h3><p>${esc(p.blurb)}</p></div></div><div class="mp-mods">${mods}</div></li>`;
  }).join('');

  const castCards = cast.map(([k, name, job, kind]) => `<div class="cast-card ${kind}"><svg viewBox="0 0 32 32" aria-hidden="true">${icon[k]}</svg><div><b>${esc(name)}</b><p>${esc(job)}</p></div></div>`).join('');

  const body = `<div class="frame">
<section class="hero">
<p class="eyebrow"><span class="chip">From tester to agent builder</span></p>
<h1>Build an AI assistant for a bank, then prove it behaves.</h1>
<p class="lede">CardVault Bank wants a support assistant that answers customers in plain language by looking things up in the bank’s own systems. You will build it one small step at a time, run every piece yourself, and then learn how teams test and evaluate an agent before customers meet it.</p>
<div class="cta"><a class="btn primary" href="${lessonUrl('py-data')}">Start at the beginning</a><a class="btn" href="${lessonUrl('agent-what-makes-an-agent')}">Know Python? Go to your first agent</a></div>
</section>

<h2 class="section-title">Who is who</h2>
<div class="cast">${castCards}</div>

<h2 class="section-title" id="agents">The course map</h2>
<p class="map-intro">Five parts, in order. Each page is short, starts with something you can see or run, and ends with how to say it in an interview.</p>
<ol class="course-map">${parts}</ol>

<p class="how-note">New to CardVault or to API testing? The <a href="${site.basicsSite}">CardVault Learn</a> site covers the app and the testing basics this course builds on.</p>
</div>`;
  return page({ title: 'CardVault Agents', active: 'home', body });
}
