import { page } from '../../src/layout.mjs';
import { esc } from '../../src/components.mjs';
import { tracks, lessonUrl, site } from '../site.mjs';

export function homePage() {
  const trackSection = (t) => {
    let n = 0;
    const mods = t.modules.map((m, mi) => {
      const items = m.lessons.map(([id, title, ready]) => {
        n += 1;
        const num = `<span class="n">${String(n).padStart(2, '0')}</span>`;
        return ready
          ? `<li><a href="${lessonUrl(id)}">${num}<span>${esc(title)}</span></a></li>`
          : `<li><span class="soon">${num}<span>${esc(title)} <em>soon</em></span></span></li>`;
      }).join('');
      return `<div class="module-card"><h3>M${mi + 1} · ${esc(m.title)}</h3><p>${esc(m.blurb)}</p><ol class="lesson-list">${items}</ol></div>`;
    }).join('');
    return `<section class="track" id="${t.id}"><div class="track-head"><h2>${esc(t.title)}</h2><p>${esc(t.blurb)}</p></div><div class="modules">${mods}</div></section>`;
  };

  const body = `<div class="frame">
<section class="hero">
<p class="eyebrow"><span class="chip">From SDET to agents</span><span>Build it, then prove it works</span></p>
<h1>Build an AI agent on a real app, then learn to evaluate it.</h1>
<p class="lede">CardVault Bank is getting a support assistant: customers ask about their cards, wallet and payments in plain language, and an AI model answers by calling the bank’s own APIs. You will build it one step at a time, then learn how teams prove an agent behaves before they let customers near it.</p>
<div class="cta"><a class="btn primary" href="${lessonUrl('py-data')}">Start with lesson 1</a><a class="btn" href="${lessonUrl('llm-what-it-is')}">Know Python? Start with models</a></div>
</section>

<div class="how">
<div><b>1</b><p><strong>Build.</strong> A model, tools, the agent loop by hand, then LangGraph, safety and RAG, the way production teams do it.</p></div>
<div><b>2</b><p><strong>Observe.</strong> Every model call and tool call traced, with its cost and its time.</p></div>
<div><b>3</b><p><strong>Evaluate.</strong> Guardrail tests, datasets, pass rates, DeepEval, an LLM judge and red-teaming.</p></div>
</div>
<p class="how-note">Each lesson is a short read built around one idea, starts with a tiny example you can run when the idea is new, then shows the real code, and ends with how to say it in an interview. New to CardVault, Python or API testing? The <a href="${site.basicsSite}">CardVault Learn</a> site covers the app and the testing basics this course builds on.</p>

${tracks.map(trackSection).join('')}
</div>`;
  return page({ title: 'CardVault Agents', active: 'home', body });
}
