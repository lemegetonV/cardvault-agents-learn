import { keyIdea, mixUp, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { evalLayers } from '../diagrams/agents.mjs';

export default {
  minutes: 8,
  lede: 'You already know how to test software: call it, compare the result with what you expected, pass or fail. An agent breaks two assumptions behind that. The same question can get a different answer each time, and a right answer can be worded a hundred ways. This page shows both problems on a toy, then the four layers CardVault uses to check its assistant.',
  body: `
<h2>A moment in the chat</h2>
<p>alice asks the same question twice, in two separate conversations.</p>
${chat([
  ['you', 'How many cards do I have?'],
  ['bot', 'You have 4 cards with CardVault Bank.'],
  ['note', 'A new conversation, the same question.'],
  ['you', 'How many cards do I have?'],
  ['bot', 'I can see 4 cards on your account: two credit, one debit and one prepaid.'],
], { play: true, caption: 'An illustration of how a ' + w('model') + ' can word the same right answer differently from run to run.' })}
<p>Both replies are right. A test that compares the reply with one expected sentence would fail at least one of them. And now and then a model also gets it wrong, so one passing run proves little.</p>
<p>An ordinary test rests on two quiet assumptions. The code is <strong>deterministic</strong>: the same input always gives the same output. And there is <strong>one right output</strong> you can write down in advance. A language model breaks both, because it picks each next piece of text with some randomness. Checking an agent under these conditions is called <strong>evaluation</strong>, or “evals”. The tools are still assertions and a test runner; what changes is what you assert, and how many times you run it.</p>

<h2>Try it small</h2>
<p>This toy has no model. A pretend agent picks one of four replies at random, three right and one wrong. It asks the same question six times and scores every reply with two checks: an exact match, and a check for the fact that matters. Two Python pieces come back from earlier pages: <code>random.seed(3)</code> fixes the “random” picks so you see the same output as below, and <code>pass_rate(exact_check, replies)</code> passes a <em>function</em> as a value (no brackets after its name).</p>
${runPy({
  file: 'toy_eval.py',
  output: `reply                                exact  fact
I can see 4 cards on your account.   FAIL   pass
I can see 4 cards on your account.   FAIL   pass
Your account has 4 cards.            FAIL   pass
You have 3 cards.                    FAIL   FAIL
You have 4 cards.                    pass   pass
You have 4 cards.                    pass   pass
exact_check: pass rate 33%, case fails
fact_check: pass rate 83%, case passes`,
  task: '<p>Change <code>random.seed(3)</code> to <code>random.seed(7)</code> and run again. The replies change, and so do both pass rates. That is what running a real model again feels like.</p>',
})}
<p>The exact check failed three correct replies: false alarms. The fact check passed every correct reply and caught the wrong one. And no single line could be trusted on its own, so each case runs several times and is scored by its <strong>pass rate</strong>, the share of runs that passed.</p>
${predict('In the toy, would `fact_check("You have 14 cards.")` pass or fail?', '<p>Pass. <code>"4" in "You have 14 cards."</code> is true, because the text “14” contains “4”. A real check must be stricter than this toy, which is the point of the warning below.</p>')}
${mixUp('<p>“A fact check is always better than an exact check.” It ignores wording, but it can be loose: “You have 14 cards” contains a 4 and would pass. Look for the fact in a form a wrong answer is unlikely to match, and use a judge model for what plain checks miss.</p>')}

<h2>The idea in one picture</h2>
<p>The randomness lives only in the model. The rest of the agent is ordinary code: tools that use the customer’s login, the Confirm step, the card-number filter, the tool limit. That code can be tested the ordinary way with the ${w('fake model')}. CardVault’s <code>evals/</code> folder has four layers. Press <b>Start</b>.</p>
${walk({
  id: 'eval-layers',
  svg: evalLayers(),
  steps: [
    { title: 'Guardrails', note: 'The agent’s own safety code, tested with a scripted fake model. Exact, free, on every pull request.' },
    { title: 'Retrieval', note: 'The help search on its own, with no model at all. Also free and on every pull request.' },
    { title: 'Golden dataset', note: 'Real questions to the real model, several runs each, scored by pass rate. Costs money, so run by hand.' },
    { title: 'Judge calibration', note: 'A model that grades replies is itself checked against a person’s labels.' },
  ],
})}

<h2>See it in CardVault</h2>
<p>The two kinds of eval are separated with pytest <strong>markers</strong>, labels you can select from the command line. Here is how they are declared:</p>
${codeWalk({
  title: 'evals/pytest.ini',
  lang: 'ini',
  src: `
[pytest]
...
markers =
    guardrail: checks the agent's code with the scripted fake model
    retrieval: checks that the help search finds the right article (no model)
    real: runs against the real model; several runs per case, judged by pass rate
    judge: checks the judge model against a person's labels
...
addopts = -m "not real and not judge" -p no:cacheprovider
`,
  notes: [
    ['markers =', '<p>Each line declares one label and says what it is for. A test file labels its tests with, for example, <code>pytestmark = pytest.mark.guardrail</code>.</p>'],
    ['addopts = -m "not real and not judge"', '<p>Options added to every run. So a plain <code>pytest</code> runs only the free evals; the paid ones run only when asked, with <code>pytest -m real</code>.</p>'],
  ],
})}
${keyIdea('<p>An agent’s answers vary from run to run and can be right in many wordings, so you check facts and behaviour, run each case several times and score the pass rate. The agent’s own code is not random: test it the ordinary way with a fake model.</p>')}
${testerEye('<p>Much of this is familiar. Replacing a non-deterministic dependency with a stub is what you already do with a flaky external service. The new part is accepting a pass rate below 100% for the model’s answers, and deciding where that is not acceptable.</p>')}

${checkYourself([
  {
    q: 'In the toy, why did the exact check fail “Your account has 4 cards.”?',
    options: ['The reply is wrong', 'The text is not word for word the expected string', 'The seed changed', 'The pass rate was too low'],
    answer: 1,
    why: '<p>The reply is correct, but <code>exact_check</code> compares whole strings. That is a false alarm. The seed and pass rate do not decide a single check.</p>',
  },
  {
    q: 'Which of these can be tested with an ordinary, one-run test?',
    options: ['Whether the real model explains a decline well', 'Whether an action waits for Confirm, whatever the model asks', 'Whether the model picks the best tool', 'Whether replies are polite'],
    answer: 1,
    why: '<p>The Confirm step is CardVault’s own code, and a scripted fake model can ask for any action, so the result is the same every run. The other three depend on the real model.</p>',
  },
])}

${doIt({
  task: '<p>Make the toy’s <code>fact_check</code> stricter so “You have 14 cards.” fails but “You have 4 cards.” and “I can see 4 cards on your account.” still pass.</p>',
  hint: '<p>Look for the number followed by a space and the word “cards”.</p>',
  answer: '<pre><code>def fact_check(reply):\n    return f" {NUMBER_OF_CARDS} cards" in reply</code></pre><p>The leading space stops “14 cards” from matching. Real checks need the same care: think of a wrong answer that would pass, then tighten the check.</p>',
})}

${interview({
  say: '<p>“Testing an agent is different because the model is non-deterministic and a right answer has many wordings. So I separate the agent’s own code, which I test exactly with a scripted fake model, from the model’s answers, which I evaluate with real questions, checks on facts and behaviour, several runs per case and a pass-rate threshold. A judge model covers what plain checks cannot, and I calibrate it against human labels.”</p>',
  qa: [
    ['Why not just compare the reply with an expected string?', '<p>Correct replies vary in wording, so exact matching fails good answers. Check the facts that matter, and the behaviour: which tools were called and whether an action waited for confirmation.</p>'],
    ['Can you make the model deterministic and test it normally?', '<p>You can lower the randomness, but outputs still change with model versions and small prompt changes. It is safer to design evals that expect variation and measure how often the agent is right.</p>'],
  ],
})}
`,
};
