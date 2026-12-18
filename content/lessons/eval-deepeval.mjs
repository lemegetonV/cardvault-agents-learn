import { keyIdea, mixUp, pyNote, table, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { deepevalFlow } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'Most checks on a golden run are plain Python. Some are not: checking whether a reply sticks to a help article, or reads like a good support answer, needs a model. DeepEval packages those checks as metrics that plug straight into pytest.',
  body: `
<h2>A moment in the chat</h2>
<p>Picture one run of CardVault’s <code>card-count</code> case from <a href="/learn/eval-golden-dataset/">A golden dataset</a>. Press <b>Next message</b>.</p>
${chat([
  ['you', 'How many cards do I have with you?'],
  ['tool', 'list_cards', '{}', '4 active cards: PREPAID 5521, CREDIT 7380, DEBIT 2045, CREDIT 4417'],
  ['bot', 'You have 4 active cards: PREPAID ending 5521, CREDIT ending 7380, DEBIT ending 2045, and CREDIT ending 4417.'],
  ['note', 'Plain Python checks "4" and the last-four digits. Checking whether the reply is clear and polite needs a metric.'],
], { play: true, caption: 'Retold from CardVault’s golden card-count case to show what plain checks and DeepEval metrics each inspect.' })}
<p>You could write model-based checks by hand, prompting Claude and parsing its answer. Every agent team needs the same few checks, so <strong>DeepEval</strong> packages them as ready-made ${w('metric', 'metrics')} inside ordinary pytest tests. CardVault still uses plain Python wherever exact code can decide, and calls DeepEval for three jobs:</p>
${table(['Metric', 'Question it answers', 'Needs a model call?'], [
  ['`ToolCorrectnessMetric`', 'Did the agent call the tools a right answer needs?', 'No (in CardVault’s set-up)'],
  ['`FaithfulnessMetric`', 'Does the reply say only what the help sections support?', 'Yes'],
  ['`GEval`', 'Is it a good support answer, by our written steps?', 'Yes'],
])}

<h2>The idea in one picture</h2>
<p>Every DeepEval check has three parts: a test case, a metric and a threshold. Press <b>Start</b> to step through one check.</p>
${walk({
  id: 'deepeval-flow',
  svg: deepevalFlow(),
  steps: [
    { title: 'Build an LLMTestCase', note: 'Pack one turn into `LLMTestCase`: the question (`input`), the reply (`actual_output`), plus optional fields like `tools_called` or `context`.' },
    { title: 'Pick a metric', note: '`ToolCorrectnessMetric` compares tool names in plain code. `FaithfulnessMetric` and `GEval` ask a judge model (Claude Sonnet) to read the reply.' },
    { title: 'Call measure()', note: '`metric.measure(test_case)` scores the turn from 0 to 1 and stores the result on the metric object.' },
    { title: 'Compare with threshold', note: 'If `metric.score >= metric.threshold`, `metric.success` is `True`. Model-based metrics also fill in `metric.reason`.' },
  ],
})}

<h2>Run the toy again</h2>
<p>Before installing any library, look again at the score-and-threshold shape in plain Python. <code>toys/toy_eval.py</code>, which you ran in <a href="/learn/eval-why-different/">Why testing an agent is different</a>, asks a pretend agent the same question six times, scores two checks from 0 to 1, and compares each score against <code>MIN_PASS_RATE = 0.66</code>.</p>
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
  task: '<p>Change <code>MIN_PASS_RATE = 0.66</code> to <code>0.90</code> and press <b>Run</b>. Now <code>fact_check</code> scores 83% and fails. A threshold turns a number into pass or fail, so choose it on purpose.</p>',
})}
${predict('In CardVault, `card-count` expects `["list_cards"]`. Suppose the agent calls `get_wallet_status` and then `list_cards`. What does `ToolCorrectnessMetric` say with `threshold=1.0`?', '<p><b>Pass (score 1.0).</b> CardVault’s set-up compares tool names and allows extra tools. Because <code>list_cards</code> was called, every expected tool ran.</p>')}

<h2>See it in CardVault</h2>
<p>DeepEval defaults to an OpenAI judge model. CardVault switches every metric to Claude Sonnet through DeepEval’s <code>AnthropicModel</code>, which reads <code>ANTHROPIC_API_KEY</code> from the environment. Click the numbered stops.</p>
${codeWalk({
  title: 'evals/judge.py',
  src: `
def judge_model():
    return AnthropicModel(model=config.JUDGE_MODEL, temperature=0)
...
def tool_correctness():
    """Did the agent call every expected tool? Compared by name; extra tools are allowed.

    The comparison is plain code. DeepEval still wants a model object, but with
    include_reason=False it never calls it.
    """
    return ToolCorrectnessMetric(
        model=judge_model(), threshold=1.0, async_mode=False, include_reason=False
    )
`,
  notes: [
    ['temperature=0', '<p>Uses <code>claude-sonnet-5-5</code> (stronger than the assistant’s Haiku) and asks for the least random output. That reduces variation, though it never removes it completely.</p>'],
    ['The comparison is plain code.', '<p>Checking tool names needs no model. CardVault explains this in the docstring so the next reader knows why <code>include_reason=False</code> is set below.</p>'],
    ['threshold=1.0', '<p><code>threshold=1.0</code> requires every expected tool. <code>async_mode=False</code> runs directly in pytest’s thread, and <code>include_reason=False</code> skips a paid model call because CardVault writes its own detail string for free.</p>'],
  ],
})}
${pyNote('<p>The triple-quoted string right under <code>def</code> is a <strong>docstring</strong>: the function’s own description. Editors show it on hover, and <code>help(tool_correctness)</code> prints it.</p>')}
<p>Inside <code>test_golden.py</code>, CardVault reads the tools called from the ${w('trace')} (see <a href="/learn/obs-traces/">Traces: what the agent did</a>) and runs the metric inside ordinary pytest code:</p>
${codeWalk({
  title: 'evals/test_golden.py',
  src: `
    # 1. The right tools: every expected tool was called (extra ones are allowed).
    if case["expected_tools"] is not None:
        metric = judge.tool_correctness()
        metric.measure(
            LLMTestCase(
                input=case["question"],
                actual_output=reply["reply"],
                tools_called=[ToolCall(name=name) for name in called],
                expected_tools=[ToolCall(name=name) for name in case["expected_tools"]],
            )
        )
        checks["tools"] = (metric.success, f"expected {case['expected_tools']}, called {called}")
`,
  notes: [
    ['is not None:', '<p><code>is not None</code> checks that the JSON case listed expected tools instead of <code>null</code> (which Python loads as <code>None</code>).</p>'],
    ['metric.measure(', '<p>Scores the case and saves results on <code>metric</code> itself; read <code>metric.success</code> and <code>metric.score</code> afterwards.</p>'],
    ['input=case["question"],', '<p>Keyword arguments pass values by name, so argument order does not matter.</p>'],
    ['[ToolCall(name=name) for name in called]', '<p>A list comprehension turns strings like <code>["list_cards"]</code> into DeepEval <code>ToolCall</code> objects.</p>'],
    ['checks["tools"] =', '<p>Stores the verdict in the same <code>(passed, detail)</code> tuple as plain-Python checks, so the pass-rate runner in <a href="/learn/eval-pass-rates/">Several runs and pass rates</a> treats every check alike.</p>'],
  ],
})}
${mixUp('<p>“Tool correctness checks tool order and arguments too.” Not by default in CardVault. Checking names only and allowing extra tools avoids false failures when the assistant also checks wallet status before answering. Stricter settings exist in DeepEval, but stricter is not automatically better.</p>')}
${keyIdea('<p>DeepEval brings ready-made metrics into pytest. Pack a turn into an <code>LLMTestCase</code>, call <code>metric.measure(...)</code>, and read <code>score</code>, <code>success</code> and <code>reason</code>. Use model metrics only where plain Python cannot decide.</p>')}
${testerEye('<p>A metric is an assertion with a score and a threshold. Treat every threshold like an expected value: pick it deliberately, document why, and change it only when evidence justifies it.</p>')}

${checkYourself([
  {
    q: 'Why does CardVault set `include_reason=False` on `ToolCorrectnessMetric`?',
    options: ['To hide failures from the report', 'Comparing tool names needs no model, so asking the judge to explain would be a paid call for nothing', 'DeepEval refuses to run without it', 'To make the threshold stricter'],
    answer: 1,
    why: '<p>With <code>include_reason=False</code> the metric never calls the judge model, and CardVault writes its own detail line (<code>expected …, called …</code>) for free. Failures still show, and the threshold is set separately.</p>',
  },
  {
    q: 'After `metric.measure(test_case)`, where do you find the result?',
    options: ['In the return value of `measure()`', 'On the metric object: `metric.score`, `metric.success`, `metric.reason`', 'Inside `test_case.score`', 'In a log file on disk'],
    answer: 1,
    why: '<p><code>measure()</code> mutates the metric object in place rather than returning a verdict tuple, writing to <code>test_case</code>, or writing a log file.</p>',
  },
  {
    q: 'Why does CardVault check facts and card numbers with plain Python instead of DeepEval?',
    options: ['DeepEval cannot read text replies', 'Plain code is exact, free and identical on every run', 'DeepEval only works without pytest', 'Plain Python is slower'],
    answer: 1,
    why: '<p>Model-based metrics cost money and can vary between runs. DeepEval can read text and works inside pytest, but exact code always beats a model where exact code can decide.</p>',
  },
])}

${doIt({
  task: '<p>In <code>toys/toy_eval.py</code>, add a third check function <code>mentions_account(reply)</code> that returns <code>"account" in reply</code>. Add it to the tuple <code>(exact_check, fact_check, mentions_account)</code> and press <b>Run</b>. What pass rate does it get, and does the case pass?</p>',
  hint: '<p>Define <code>def mentions_account(reply): return "account" in reply</code> right under <code>fact_check</code>, then include it in the <code>for check in (...)</code> line.</p>',
  answer: '<pre><code>def mentions_account(reply):\n    return "account" in reply\n...\nfor check in (exact_check, fact_check, mentions_account):</code></pre><p>It prints <code>mentions_account: pass rate 50%, case fails</code>. Three of the six replies mention “account”, which falls below the <code>0.66</code> threshold.</p>',
})}

${interview({
  say: '<p>“We plug DeepEval metrics straight into pytest for checks that need a model to read the reply: faithfulness to help articles and a G-Eval support-quality judge, both backed by Claude Sonnet. Tool correctness also comes from DeepEval, configured with plain-code name matching and no model call. Everything exact, like bank facts, citations and card numbers, stays in plain Python.”</p>',
  qa: [
    ['What is an LLMTestCase?', '<p>DeepEval’s container for one turn: <code>input</code>, <code>actual_output</code>, and optional fields such as <code>tools_called</code>, <code>expected_tools</code>, <code>retrieval_context</code> and <code>context</code>. Each metric reads only the fields it needs.</p>'],
    ['Why use Claude as the judge instead of DeepEval’s default?', '<p>DeepEval defaults to OpenAI, which adds another vendor and API key. CardVault already runs on Anthropic and passes <code>AnthropicModel(model="claude-sonnet-5-5", temperature=0)</code> so a stronger Claude model grades Haiku’s replies.</p>'],
  ],
})}
`,
};
