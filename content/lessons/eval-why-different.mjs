import { code, lines, terminal, figure, keyIdea, mixUp, testerEye, pyNote, checkYourself, interview } from '../../src/components.mjs';
import { evalLayers } from '../diagrams/agents.mjs';

export default {
  minutes: 10,
  lede: 'You already know how to test software: call it, compare the result with what you expected, pass or fail. An agent breaks two of the assumptions behind that. The same question can get a different answer each time, and a right answer can be worded a hundred ways. This lesson shows both problems on a tiny toy, then introduces the four layers CardVault uses to evaluate its assistant.',
  youWill: 'You will be able to explain why an exact-match test does not work for an agent, what a pass rate is, and which parts of an agent can still be tested the ordinary way.',
  body: `
<h2>Two assumptions that stop holding</h2>
<p>An ordinary test rests on two quiet assumptions. The first is that the code is <strong>deterministic</strong>: the same input always gives the same output, so one run tells you everything. The second is that there is <strong>one right output</strong> you can write down in advance, such as a status code or a balance.</p>
<p>A language model breaks both. It picks each next piece of text with some randomness (you saw this in <a href="/learn/llm-what-it-is/">What a language model is</a>), so a second run can choose a different tool, phrase things differently or, now and then, get it wrong. And “you have 4 cards” and “I can see 4 cards on your account” are both right, so there is no single string to compare against.</p>
<p>Checking an agent’s behaviour under these conditions is usually called <strong>evaluation</strong>, or “evals”, to set it apart from ordinary tests. The tools are still assertions and test runners. What changes is what you assert and how many times you run it.</p>

<h2>Toy first: the same question, six times</h2>
<p>This toy has no model. A pretend agent picks one of four replies at random, three right and one wrong, which is roughly how a real model behaves on an easy question. It asks “How many cards do I have?” six times and scores every reply with two different checks.</p>
${code({ title: 'toys/toy_eval.py', src: `
random.seed(3)  # the same "random" picks on every run, so the output is repeatable

RUNS = 6
MIN_PASS_RATE = 0.66  # the case passes when at least 2 runs in 3 pass

# The truth comes from the bank's own data (here, a number we know), never from a reply.
NUMBER_OF_CARDS = 4


def pretend_agent(question):
    return random.choice(
        [
            "You have 4 cards.",
            "I can see 4 cards on your account.",
            "Your account has 4 cards.",
            "You have 3 cards.",  # a wrong answer
        ]
    )


def exact_check(reply):
    """Pass only if the reply is word for word what we expected."""
    return reply == "You have 4 cards."


def fact_check(reply):
    """Pass if the reply contains the fact that matters, however it is worded."""
    return str(NUMBER_OF_CARDS) in reply


def pass_rate(check, replies):
    passed = [reply for reply in replies if check(reply)]
    return len(passed) / len(replies)
` })}
${lines([
  ['random.seed(3)', '<p>Random numbers in a program come from a starting value, the <em>seed</em>. Fixing it makes the “random” picks the same on every run, so the output below is what you will see too. A real model has no such switch you can rely on.</p>'],
  ['random.choice([...])', '<p>Returns one item of the list, picked at random.</p>'],
  ['str(NUMBER_OF_CARDS) in reply', '<p><code>str(4)</code> turns the number into the text <code>"4"</code>, and <code>in</code> asks whether that text appears anywhere inside the reply.</p>'],
  ['[reply for reply in replies if check(reply)]', '<p>A <strong>list comprehension</strong>: build a new list from <code>replies</code>, keeping only those for which <code>check(reply)</code> is true. Its length is the number that passed.</p>'],
])}
${pyNote('<p><code>check</code> is a parameter that holds a <em>function</em>. In Python a function is a value like any other: <code>pass_rate(exact_check, replies)</code> hands the function itself over (no brackets after its name), and <code>pass_rate</code> calls it as <code>check(reply)</code>.</p>')}
${terminal([['python toy_eval.py', `reply                                exact  fact
I can see 4 cards on your account.   FAIL   pass
I can see 4 cards on your account.   FAIL   pass
Your account has 4 cards.            FAIL   pass
You have 3 cards.                    FAIL   FAIL
You have 4 cards.                    pass   pass
You have 4 cards.                    pass   pass
exact_check: pass rate 33%, case fails
fact_check: pass rate 83%, case passes`]], 'Terminal (real output)')}
<p>Read the two columns. The exact check failed three replies that were perfectly correct, so it would raise false alarms all day. The fact check passed every correct reply and caught the wrong one. Neither check could be trusted from a single run: run once, and you might have drawn any one of those six lines.</p>
<p>That is why each case runs several times and is scored by its <strong>pass rate</strong>, the share of runs that passed. CardVault’s golden cases run 3 times and need 2 of 3, the same 0.66 you see in the toy. Whether one wrong answer in six is acceptable is a real question, and <a href="/learn/eval-pass-rates/">Several runs and pass rates</a> answers it.</p>
${mixUp('<p>“A fact check is always better than an exact check.” It is better at ignoring wording, but it is loose in its own way: “You have 14 cards” contains a 4 and would pass. A good check looks for the fact in a form that a wrong answer is unlikely to match, and a judge model can catch what plain checks miss.</p>')}

<h2>Not everything is random</h2>
<p>The randomness lives in the model. The rest of the agent is ordinary code: the tools that call the bank with the customer’s own login, the Confirm step, the card-number filter, the limit of 8 tool calls. That code should behave the same every time, whatever the model says. So it can be tested the ordinary way, as long as you replace the real model with the scripted fake model from <a href="/learn/agent-fake-model/">Testing an agent without a model</a>.</p>
<p>This split decides how CardVault evaluates its assistant. Fast, exact, free checks cover the code. Slower, repeated, paid checks cover the model’s answers. A judge model covers what no plain check can, and is itself checked against a person.</p>
${figure({ svg: evalLayers(), caption: 'The four layers in CardVault’s <code>evals/</code> folder. The top two run on every pull request; the bottom two cost money and are run by hand.' })}
<p>The rest of this module takes them in order: <a href="/learn/eval-guardrail-tests/">Guardrail tests with the fake model</a>, then <a href="/learn/eval-golden-dataset/">A golden dataset</a> and pass rates, then DeepEval and the judge, and finally measuring the help search.</p>

${keyIdea('<p>An agent’s answers vary from run to run and can be right in many wordings. So you check facts and behaviour instead of exact text, run each case several times and score the pass rate. The agent’s own code is not random, so test it the ordinary way with a fake model.</p>')}

${testerEye('<p>Much of this is familiar. Separating deterministic code from a non-deterministic dependency, and replacing the dependency with a stub, is what you already do with a flaky external service. The new part is accepting a pass rate below 100% for the model’s answers, and deciding where that is not acceptable.</p>')}

${checkYourself([
  {
    q: 'In the toy, why did the exact check fail “Your account has 4 cards.”?',
    options: ['The reply is wrong', 'The text is not word for word the expected string', 'The seed changed', 'The pass rate was too low'],
    answer: 1,
    why: '<p>The reply is correct, but <code>exact_check</code> compares whole strings, and this wording differs. That is a false alarm, the main reason exact matching does not suit an agent.</p>',
  },
  {
    q: 'Which of these can be tested with ordinary, one-run tests?',
    options: ['Whether the real model explains a decline well', 'Whether an action waits for Confirm, whatever the model asks', 'Whether the model picks the best tool', 'Whether replies are polite'],
    answer: 1,
    why: '<p>The Confirm step is CardVault’s own code, and a scripted fake model can ask for any action, so the result is the same every run. The other three depend on the real model’s choices.</p>',
  },
  {
    q: 'A case passes 2 of 3 runs. What does that tell you?',
    options: ['The agent is broken', 'It is right most of the time on this question, but not always', 'The test is wrong', 'Running it once more will pass'],
    answer: 1,
    why: '<p>A pass rate measures how often the agent gets this case right. 2 of 3 meets CardVault’s bar, but it also says one run in three failed, which is worth reading in the report.</p>',
  },
])}

${interview({
  say: `<p>“Testing an agent is different because the model is non-deterministic and a right answer has many wordings. So I separate the agent’s own code, which I test exactly with a scripted fake model, from the model’s answers, which I evaluate with a dataset of real questions, checks on facts and behaviour instead of exact text, several runs per case and a pass-rate threshold. A judge model covers qualities plain checks cannot, and I calibrate it against human labels.”</p>`,
  qa: [
    ['Why not just compare the reply with an expected string?', '<p>Because correct replies vary in wording from run to run, so exact matching fails good answers. Check for the facts that matter, and the behaviour, such as which tools were called and whether an action waited for confirmation.</p>'],
    ['Can you make the model deterministic and test it normally?', '<p>You can lower the randomness, for example with temperature 0, but outputs can still change with the model version and small prompt changes. It is safer to design evals that expect variation and measure how often the agent is right.</p>'],
  ],
})}
`,
};
