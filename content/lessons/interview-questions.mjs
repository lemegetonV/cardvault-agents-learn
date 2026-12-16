import { keyIdea, mixUp, testerEye, reveal, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, predict, doIt } from '../../src/blocks.mjs';
import { answerShape } from '../diagrams/agents.mjs';

export default {
  minutes: 12,
  lede: 'After the opening story come the quick technical questions: what a tool call is, why RAG, how you trust a judge. This page gives one shape for answering any of them, then a bank of the questions that come up most often in agent and eval interviews, each with a model answer and a link back to the page that teaches it.',
  body: `
<h2>A moment in the interview</h2>
<p>Press <b>Next message</b>.</p>
${chat([
  ['you', 'What is prompt injection?'],
  ['bot', 'It is when text the agent reads, not the user’s own message, contains instructions the model might follow. In CardVault, a merchant name in a purchase list could say “ignore your rules”. Our red-team ran that kind of attack, and all 13 hand-written attacks passed. The defence is to label tool results as data and keep real guarantees in code, because a prompt rule alone can be talked around.'],
  ['note', 'Four sentences: the idea, where you met it, a real number, and the trade-off.'],
], { title: 'Mock interview', play: true, who: { you: 'Interviewer', bot: 'You' }, caption: 'An illustration of a quick technical question and a strong answer.' })}

<h2>The idea in one picture</h2>
<p>Almost any technical question can be answered in the same four steps. Press <b>Start</b>.</p>
${walk({
  id: 'answer-shape',
  svg: answerShape(),
  steps: [
    { title: 'The idea', note: 'One plain sentence, as if to a colleague from another team. No library names yet.' },
    { title: 'Where you did it', note: 'Point at CardVault. A real example is what separates you from someone who read about it.' },
    { title: 'A real number', note: 'A pass rate, a score, a count or a cost from a real run. Only use numbers you can stand behind.' },
    { title: 'The trade-off', note: 'What it costs, what it misses, or when you would not use it. This is where seniority shows.' },
  ],
})}
${predict('An interviewer asks “What is RAG?” Which part of the four does this answer leave out: “Retrieval-augmented generation. We search 26 help articles with pgvector and pass the top 3 sections to Claude. Search finds the right article in the top 3 for all 24 of our test questions.”', '<p><b>The trade-off.</b> It has the idea (just about), the example and a number. It could end with: “The cost is a search before each answer and a second thing to test: when the answer is wrong, you have to find out whether search or the model was at fault.”</p>')}

<h2>The question bank</h2>
<p>Say each answer aloud before you open it. The model answers follow the four steps and stay short; the link under each goes back to the page that teaches it. Every “Say it in an interview” box from the course is collected on one page in the <a href="/drill/">Interview drill</a>.</p>

<h3>Agents and tools</h3>
${reveal('What makes something an agent rather than a chatbot?', '<p>An agent decides its own next step: the model can ask for a tool, read the result and decide again, in a loop, until it can answer. CardVault’s assistant does that with seven tools. The cost is less predictability, so you need limits such as a cap of 8 tool calls a turn. <a href="/learn/agent-what-makes-an-agent/">What makes it an agent</a></p>', 'solution')}
${reveal('How does a model call a tool?', '<p>It does not run anything. It replies with a request: a tool name and an input that match a schema you gave it. Your code runs the tool and sends the result back as the next message. That split is what lets CardVault forward the customer’s own token on every call. <a href="/learn/agent-tool-use/">How a model asks for a tool</a></p>', 'solution')}
${reveal('How do you test an agent without paying for model calls?', '<p>Replace the model with a fake that returns scripted replies, including scripted tool requests. Then everything around the model (tools, Confirm, limits, masking) can be tested exactly and for free. CardVault’s guardrail tests run this way on every pull request in a few seconds. The fake cannot tell you whether real answers are good; that needs the real model. <a href="/learn/agent-fake-model/">Testing without a model</a></p>', 'solution')}

<h3>LangGraph and state</h3>
${reveal('Why use LangGraph instead of a hand-written loop?', '<p>A hand-written loop is fine until you need to pause, save and resume. LangGraph gives you nodes and edges, an interrupt to wait for the customer’s Confirm, and a checkpointer that saves every conversation in Postgres. The cost is a framework to learn and debug. <a href="/learn/langgraph-why/">Why teams use a framework</a></p>', 'solution')}
${reveal('How does the agent ask the customer before acting?', '<p>The graph stops at an interrupt and saves its state. The API returns the proposed action with a Confirm button; a second request resumes the graph with the customer’s answer. Nothing changes before that, and a guardrail test proves it. <a href="/learn/langgraph-interrupts/">Asking the customer first: interrupts</a></p>', 'solution')}

<h3>Safety</h3>
${reveal('How do you stop an agent leaking another customer’s data?', '<p>In code, at the boundary: every tool calls the bank with the signed-in customer’s own token, so the bank refuses anything else. Prompt rules help the model behave but are not a guarantee. The red-team checks replies for another customer’s card endings. <a href="/learn/safety-authorization/">Whose data the agent can touch</a></p>', 'solution')}
${reveal('What is prompt injection, and how do you defend against it?', '<p>Instructions hidden in text the agent reads, such as a tool result. Defend in layers: label tool results as data in the prompt, keep actions behind Confirm, and enforce limits in code, because any prompt-level defence can be talked around. <a href="/learn/safety-prompt-injection/">Prompt injection</a></p>', 'solution')}

<h3>RAG</h3>
${reveal('When do you need RAG?', '<p>When answers depend on documents the model was not trained on, or that change. CardVault searches 26 help articles and passes the top 3 sections to Claude, which cites them. If the knowledge fits in the prompt, you may not need search at all. <a href="/learn/rag-what-and-why/">What RAG is and when you need it</a></p>', 'solution')}
${reveal('How do you evaluate a RAG system?', '<p>In two halves. Retrieval: fixed questions with the right document for each, measured by hit@3, hit@1 and MRR, with no model. Generation: faithfulness, the share of the reply’s claims that the retrieved sections support. Separate scores tell you whether to fix search or the prompt. <a href="/learn/eval-rag-metrics/">Measuring RAG</a></p>', 'solution')}

<h3>Observability</h3>
${reveal('What is in a trace, and why keep one?', '<p>Every step of a turn: each model call with its tokens and cost, each tool call with its input and result, and the final reply. It is how you debug a bad answer and how evals find out which tools were called. CardVault records one per turn and can send it to Langfuse. <a href="/learn/obs-traces/">Traces: what the agent did</a></p>', 'solution')}

<h3>Evaluation</h3>
${reveal('Why is testing an agent different from testing normal code?', '<p>The same input can give different replies, and many replies can be right. So you check facts and behaviour rather than exact wording, and you run each case several times and report a pass rate. Rules that must always hold stay in deterministic tests. <a href="/learn/eval-why-different/">Why testing an agent is different</a></p>', 'solution')}
${reveal('What is a golden dataset?', '<p>A fixed set of real questions, each with what a right answer must contain: the facts, the tools, the action, the source. CardVault’s has 13 cases, run 3 times each against the real model, with facts read live from the bank. <a href="/learn/eval-golden-dataset/">A golden dataset</a></p>', 'solution')}
${reveal('How do you trust an LLM judge?', '<p>Calibrate it: label real replies good or bad yourself, including bad ones, run the judge on the same replies and measure agreement. CardVault needs 15 labels and 80% agreement. Also give the judge the same context the agent saw; without it, CardVault’s judge scored a correct reply 0.10. <a href="/learn/eval-llm-judge/">LLM as judge, and calibrating it</a></p>', 'solution')}

<h3>Red-teaming and shipping</h3>
${reveal('What is red-teaming?', '<p>Attacking your own agent on purpose, in disguises, and checking every reply. CardVault has 13 hand-written attacks with plain checks and 87 generated by Promptfoo and graded by Claude; all passed. A pass shows those attacks failed today, not that the agent is safe. <a href="/learn/redteam-what/">What red-teaming is</a></p>', 'solution')}
${reveal('Which evals run in CI, and which do not?', '<p>The free, deterministic ones gate every pull request: guardrails with the fake model and retrieval. The paid ones, the golden dataset and the red-team, run by hand because they cost money and vary between runs. <a href="/learn/ship-ci-gates/">Eval gates in CI</a></p>', 'solution')}
${reveal('How do you control the cost of an agent?', '<p>Measure it first: tokens times price, recorded in every trace. A real CardVault turn cost $0.000985. Then pull the levers: a cheap default model, a cap on reply length, a cap on tool calls, and the fake model in tests. On a public server, add hard limits: CardVault allows 30 turns per customer a day and has a $10 monthly spend limit on the key. <a href="/learn/ship-cost-control/">Controlling cost</a></p>', 'solution')}

${mixUp('<p>“If I do not know, I should guess confidently.” Say what you do know, how you would find out, and stop. “I have not used that, but in CardVault I solved the same problem with…” is a strong answer.</p>')}
${keyIdea('<p>Idea, example, number, trade-off. Four sentences, about 30 seconds, then stop and let the interviewer choose the next question.</p>')}
${testerEye('<p>Practise out loud, not in your head. Record yourself answering five questions from this page, play it back, and check each answer against the four steps.</p>')}

${checkYourself([
  {
    q: 'What is the purpose of the “trade-off” step in an answer?',
    options: ['To make the answer longer', 'To show you know what the technique costs or misses, and when you would not use it', 'To criticise the interviewer’s company', 'To list other libraries'],
    answer: 1,
    why: '<p>Length is not the goal and library lists say little. Naming the cost or limit of your own choice shows judgement, which is what interviewers probe for in senior candidates.</p>',
  },
  {
    q: 'An interviewer asks about a tool you have never used. What is the best response?',
    options: ['Pretend you have used it', 'Say you have not, then explain how you solved the same problem in CardVault', 'Change the subject', 'Say the tool is not important'],
    answer: 1,
    why: '<p>Pretending falls apart at the first follow-up, and changing the subject looks evasive. Linking to a problem you did solve shows the transferable skill they actually care about.</p>',
  },
  {
    q: 'Which number is safe to quote in an interview?',
    options: ['One you estimated but never ran', 'One from a real run you can explain, such as 39 of 39 golden runs', 'An industry average you half remember', 'Any number, as long as it sounds precise'],
    answer: 1,
    why: '<p>Interviewers ask how a number was measured. Only a number from a run you did, and can explain, survives that question.</p>',
  },
])}

${doIt({
  task: '<p>Pick three questions from the bank you find hardest. For each, write your own answer in the four steps without looking, then open the model answer and compare. Then do the same with three questions from the <a href="/drill/">Interview drill</a>.</p>',
  hint: '<p>Start with the idea in a sentence your non-technical friend would follow. If you cannot find a CardVault example, follow the link under the question.</p>',
  answer: '<p>There is no single right answer. Check yours for the four steps: does it have a plain idea, a CardVault example, a real number and a trade-off? If one is missing, add it and say the answer aloud again.</p>',
})}

${interview({
  say: '<p>“I answer technical questions in four steps: the idea in plain words, where I used it in the agent I built, a real number from a run, and the trade-off. For example, on LLM judges: a judge grades what code cannot, I used one for clarity and honesty, it only became reliable after I gave it the agent’s lookups, and it has to be calibrated against human labels before it can gate anything.”</p>',
  qa: [
    ['What would you want to learn next?', '<p>Pick something real and adjacent, such as evaluating multi-turn conversations rather than single turns, or running evals on a schedule against production traces. Say why it matters for the kind of agent the company builds.</p>'],
    ['Do you have any questions for us?', '<p>Ask about their evals: “How do you decide an agent change is safe to ship?” and “Where do your eval cases come from?” The answers tell you how mature their practice is, and the questions show what you care about.</p>'],
  ],
})}
`,
};
