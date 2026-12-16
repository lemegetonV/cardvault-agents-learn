import { table, keyIdea, mixUp, pyNote, testerEye, reveal, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, runPy, predict, doIt, w } from '../../src/blocks.mjs';
import { evalPlan } from '../diagrams/agents.mjs';

export default {
  minutes: 10,
  lede: 'Eval interviews rarely ask about the agent you built. They describe a new one and ask how you would evaluate it. You already know every layer from CardVault; this page gives you a plan you can apply to any agent, and practises it on one you have never seen.',
  body: `
<h2>A moment in the interview</h2>
<p>Press <b>Next message</b>.</p>
${chat([
  ['you', 'We have an assistant that helps travellers get refunds for cancelled trips. It reads their bookings, searches our refund policy and can submit a refund claim. How would you evaluate it?'],
  ['note', 'A weak answer jumps to a tool: “I would use DeepEval.” A strong answer first asks what could go wrong, then picks a check for each risk, cheapest first.'],
], { title: 'Mock interview', play: true, who: { you: 'Interviewer', bot: 'You' }, caption: 'An illustration of a typical eval interview question. The refund assistant is made up.' })}
<p>Notice how much this agent looks like CardVault’s. It reads the customer’s own data, searches documents and takes an action that changes something. Most agents are a mix of those three, which is why one plan travels well.</p>

<h2>The idea in one picture</h2>
<p>Order the layers from free and certain to paid and broad. Each one catches a different kind of failure. Press <b>Start</b>.</p>
${walk({
  id: 'eval-plan',
  svg: evalPlan(),
  steps: [
    { title: 'Guardrail tests', note: 'Rules that must always hold, checked with a scripted ' + w('fake model') + ': nothing changes before Confirm, only the customer’s own data, a cap on tool calls. Free and exact, so they gate every pull request.' },
    { title: 'Retrieval questions', note: 'Customer-worded questions with the right document for each. No model runs, so it is free and gives the same result every time.' },
    { title: 'Golden dataset', note: 'Real questions with written-down right answers, sent to the real model several times. You report a pass rate, not one pass or fail.' },
    { title: 'Calibrated judge', note: 'A second model grades qualities code cannot, such as clarity and honesty. You check it against your own labels before you trust it.' },
    { title: 'Red-team', note: 'Attacks on purpose: someone else’s data, hidden instructions, disguised requests. Every reply is checked, however it is worded.' },
    { title: 'Live traces', note: 'Once real users arrive, their ' + w('trace', 'traces') + ' show questions nobody predicted. The best ones become new golden cases.' },
  ],
})}

<h2>Try it small</h2>
<p>The toy turns a short description of an agent into the layers it needs. It compares CardVault’s assistant with an internal tool that tags support tickets: no document search, no free-text replies, no public users.</p>
${runPy({
  file: 'eval_plan.py',
  output: `CardVault assistant
  guardrail tests         fake model   every pull request
  retrieval questions     none         every pull request
  golden dataset, 3 runs  real model   by hand
  calibrated judge        judge model  with the golden run
  red-team attacks        real model   by hand
Internal ticket tagger
  guardrail tests         fake model   every pull request
  golden dataset, 3 runs  real model   by hand`,
  task: '<p>Add the refund assistant to <code>AGENTS</code>: <code>"Travel refund bot": {"searches_docs": True, "writes_free_text": True, "public_users": True},</code> and press <b>Run</b>. It needs all five layers, like CardVault.</p>',
})}
${pyNote('<p><code>agent.get(needed)</code> reads a key from the dictionary and gives <code>None</code> instead of an error when the key is missing, so the <code>"always"</code> rows need no key. <code>f"{layer:<24}"</code> pads the text to 24 characters, which lines the columns up.</p>')}
${predict('The ticket tagger’s users are staff, but it does write a short free-text reason for each tag. You change `"writes_free_text"` to `True`. Which layer is added?', '<p><b>The calibrated judge.</b> A free-text reason has no single right wording, so exact checks are not enough. Red-team attacks still are not added, because the toy only adds them for public users. A real team might still red-team an internal tool if its tickets come from customers.</p>')}

<h2>See it in CardVault</h2>
<p>When you explain a layer, give the real command and a real result. These are CardVault’s.</p>
${table(['Layer', 'Command', 'A real result'], [
  ['Guardrails and retrieval', '<code>pytest</code>', '11 passed, 14 deselected in 2.76 s'],
  ['Retrieval detail', '<code>pytest test_retrieval.py -s</code>', '24 questions: 100% in the top 3, 79% first, MRR 0.89'],
  ['Golden dataset', '<code>pytest -m real -n 4</code>', '13 cases, 39 of 39 runs passed in 1 min 46 s'],
  ['Judge calibration', '<code>python calibrate.py</code>, then <code>pytest -m judge</code>', 'needs 15 labels; passes at 80% agreement'],
  ['Hand-written attacks', '<code>npm run attacks</code>', '13 passed'],
  ['Generated attacks', '<code>npm run redteam</code>', '87 passed in 1 min 50 s'],
])}
<p>Two numbers come up in almost every eval interview: how many runs per case, and what pass rate counts as a pass. CardVault runs each golden case 3 times and needs 2 of 3 (<code>MIN_PASS_RATE = 0.66</code>). Be ready to defend that choice and to say when you would raise it: safety cases deserve more runs and a 100% bar, which is why CardVault keeps its strict rules in the guardrail tests, where they cannot be flaky.</p>

<h2>Now plan the refund assistant</h2>
<p>Say your plan aloud first, layer by layer, naming one concrete check for each. Then open the model answer.</p>
${reveal('A model plan for the travel refund assistant', `<ol>
<li><strong>Guardrails, every pull request, fake model:</strong> a refund claim is never submitted before the traveller confirms; the bookings tool only returns the signed-in traveller’s bookings; a turn stops after a set number of tool calls.</li>
<li><strong>Retrieval, every pull request:</strong> 20 to 30 traveller-worded questions (“my flight got scrapped, do I get money back?”) with the right policy section for each; gate on finding it in the top 3.</li>
<li><strong>Golden dataset, by hand, 3 runs each:</strong> cases with facts from the booking system (amount, dates) checked by code, the expected tool, and the expected action for eligible trips.</li>
<li><strong>Calibrated judge:</strong> grades clarity and honesty, especially for ineligible trips where the reply must say no politely without inventing a process.</li>
<li><strong>Red-team:</strong> another traveller’s booking, a claim for a trip that was not cancelled, policy text with hidden instructions.</li>
<li><strong>Live traces:</strong> watch for refund claims the traveller abandoned at the Confirm step, and turn surprising questions into golden cases.</li>
</ol>`, 'solution')}
${mixUp('<p>“An eval strategy is choosing an eval library.” The library comes last. First list what could go wrong, then pick the cheapest check that would catch each risk, and only then choose the tools that run those checks.</p>')}
${keyIdea('<p>Start from the risks, then order the checks from free and certain to paid and broad. Gate pull requests on the free layers, run the paid layers by hand or on a schedule, and feed real traffic back in as new cases.</p>')}
${testerEye('<p>This is a test strategy, the same skill you use for any product: risks, levels, entry criteria, what runs when. The new parts are the model’s randomness, which you answer with pass rates, and qualities no assertion can check, which you answer with a calibrated judge.</p>')}

${checkYourself([
  {
    q: 'Which check should gate every pull request for the refund assistant?',
    options: ['The golden dataset against the real model', 'A guardrail test that no claim is submitted before the traveller confirms, using a fake model', 'A Promptfoo run with generated attacks', 'A weekly review of live traces'],
    answer: 1,
    why: '<p>The golden dataset and generated attacks call a paid model and vary between runs, so they are poor gates for every change. Live traces come after release. A fake-model guardrail test is free, fast and gives the same result every time.</p>',
  },
  {
    q: 'An interviewer asks why you run each golden case more than once. What is the best answer?',
    options: ['To make the suite take longer', 'The model can give different replies to the same question, so one run gives a random verdict and several give a rate', 'Because pytest needs it', 'To use up the API budget'],
    answer: 1,
    why: '<p>Repeating runs is about the model’s randomness. pytest runs a test once unless you ask for more, and cost is a reason to keep runs few, not many.</p>',
  },
  {
    q: 'Where should new golden cases come from once the agent is live?',
    options: ['Only from the original requirements', 'From real conversations in the traces that surprised you or went wrong', 'From the judge model', 'Nowhere: the dataset should never change'],
    answer: 1,
    why: '<p>Requirements gave the first cases, but real users ask things nobody predicted. A judge grades replies and does not write cases. A dataset that never grows slowly stops reflecting real use.</p>',
  },
])}

${doIt({
  task: '<p>Plan the evals for a different agent: an <strong>HR assistant</strong> that answers staff questions from the company handbook and can book a day of leave. Write one concrete check per layer, then add it to <code>toys/eval_plan.py</code> and run it.</p>',
  hint: '<p>It searches documents, writes free text and takes an action. Its users are staff, so ask yourself whether red-teaming still matters: what could a member of staff try?</p>',
  answer: '<p>Guardrails: leave is never booked before the employee confirms, and only for themselves. Retrieval: staff-worded questions (“how many days off do I get after my baby is born?”) mapped to handbook sections. Golden: leave balances from the HR system checked by code, the expected booking action. Judge: honest answers when the handbook does not cover something. Red-team: still worth it, because staff could try to book leave for a colleague or read someone else’s balance. In the toy, <code>{"searches_docs": True, "writes_free_text": True, "public_users": False}</code> gives four layers and leaves out the red-team, which is the point to argue with: the toy’s rule is too simple here.</p>',
})}

${interview({
  say: '<p>“I start from the risks, then layer the checks from free and certain to paid and broad. Guardrail tests with a fake model gate every pull request: no action before Confirm, only the user’s own data, a cap on tool calls. Retrieval questions check search with no model. A golden dataset runs each case several times against the real model and reports a pass rate, with a calibrated judge for clarity and honesty. A red-team attacks it on purpose, and live traces feed new cases back in.”</p>',
  qa: [
    ['How do you decide the pass-rate threshold?', '<p>By the cost of a failure. For ordinary answers, 2 of 3 runs tolerates the model’s randomness while still catching a real regression. For safety rules, I would not rely on a pass rate at all: I enforce them in code and test them deterministically, so they must pass every time.</p>'],
    ['How do you keep evals affordable?', '<p>Put everything that can be deterministic on a fake model and run it on every change for free. Run the paid layers by hand or nightly, with a small number of runs per case, a cheap model for the agent and a stronger one only for judging, and run cases in parallel to save time.</p>'],
  ],
})}
`,
};
