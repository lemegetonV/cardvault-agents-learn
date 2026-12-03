import { code, lines, keyIdea, mixUp, testerEye, pyNote, table, checkYourself, interview } from '../../src/components.mjs';

export default {
  minutes: 10,
  lede: 'Most golden checks are a few lines of plain Python. Some are not: “did the reply only say what the help article supports?” or “is this a good support answer?” need a model to read the reply. DeepEval is a library of ready-made metrics for exactly these checks, and it plugs into pytest. This lesson introduces its three building blocks, test cases, metrics and the judge model, using the simplest metric CardVault uses.',
  youWill: 'You will be able to explain what DeepEval adds to pytest, build an LLMTestCase, run a metric and read its score, threshold, success and reason.',
  body: `
<h2>Why a library for metrics</h2>
<p>You could write a faithfulness check yourself: ask Claude to list the claims in a reply, ask it which ones the article supports, count. Every team building agents needs the same handful of these checks, and getting the prompts and scoring right takes work. <strong>DeepEval</strong> is an open-source Python library that packages them as <strong>metrics</strong>, each with a documented method, and runs them inside ordinary pytest tests.</p>
<p>It does not replace your plain checks. In CardVault, facts, citations, card numbers and Confirm are all checked with plain Python, because exact code is cheaper and more reliable than a model where it can do the job. DeepEval is used for three things:</p>
${table(['Metric', 'Question it answers', 'Needs a model call?'], [
  ['<code>ToolCorrectnessMetric</code>', 'Did the agent call the tools a right answer needs?', 'No (in CardVault’s set-up)'],
  ['<code>FaithfulnessMetric</code>', 'Does the reply say only what the help sections support?', 'Yes'],
  ['<code>GEval</code>', 'Is it a good support answer, by our written steps?', 'Yes'],
])}

<h2>The three building blocks</h2>
<p><strong>A test case</strong> holds what happened in one turn: <code>LLMTestCase(input=..., actual_output=...)</code>, plus optional fields a metric may need, such as the tools called or the documents the agent was given.</p>
<p><strong>A metric</strong> scores a test case from 0 to 1. You create it with a <em>threshold</em>, call <code>measure</code>, and read four results: <code>score</code>, <code>threshold</code>, <code>success</code> (score at or above the threshold) and <code>reason</code>, a sentence explaining the score when the metric produces one.</p>
<p><strong>The judge model</strong> is the model a metric uses to read replies. DeepEval defaults to OpenAI; CardVault gives every metric Claude instead, through DeepEval’s <code>AnthropicModel</code> class, which reads <code>ANTHROPIC_API_KEY</code> from the environment:</p>
${code({ title: 'evals/judge.py', src: `
def judge_model():
    return AnthropicModel(model=config.JUDGE_MODEL, temperature=0)
` })}
${lines([
  ['config.JUDGE_MODEL', '<p><code>claude-sonnet-5-5</code> unless <code>EVAL_JUDGE_MODEL</code> says otherwise: a stronger model than the assistant’s Haiku, so it can spot the assistant’s mistakes.</p>'],
  ['temperature=0', '<p>Asks for the least random output, so the judge scores the same reply as consistently as it can. It lowers variation; it does not remove it.</p>'],
])}

<h2>Tool correctness, line by line</h2>
<p>The first golden check asks whether the agent used the tools the case needs. For “How many cards do I have?” that is <code>list_cards</code>. The tool names come from the turn’s trace, the record you met in <a href="/learn/obs-traces/">Traces: what the agent did</a>:</p>
${code({ title: 'evals/test_golden.py', src: `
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
` })}
${lines([
  ['if case["expected_tools"] is not None:', '<p><code>is not None</code> is how Python asks “has a value”. Cases with <code>null</code> in the JSON, which becomes <code>None</code>, skip the tool check.</p>'],
  ['LLMTestCase(input=..., actual_output=..., ...)', '<p>The test case for this turn: the customer’s question, the reply, and two lists of tools. These are <em>keyword arguments</em>: each value is passed by name, so their order does not matter.</p>'],
  ['[ToolCall(name=name) for name in called]', '<p>Turns the list of names from the trace, such as <code>["list_cards"]</code>, into DeepEval <code>ToolCall</code> objects, the shape the metric expects.</p>'],
  ['metric.measure(...)', '<p>Scores the test case and stores the results on the metric object. It returns nothing useful by itself; read <code>metric.success</code> and <code>metric.score</code> afterwards.</p>'],
  ['checks["tools"] = (metric.success, ...)', '<p>The result becomes one of the run’s checks, in the same shape as the plain-Python ones, so the report treats every check alike.</p>'],
])}
<p>And the metric itself:</p>
${code({ title: 'evals/judge.py', src: `
def tool_correctness():
    """Did the agent call every expected tool? Compared by name; extra tools are allowed.

    The comparison is plain code. DeepEval still wants a model object, but with
    include_reason=False it never calls it.
    """
    return ToolCorrectnessMetric(
        model=judge_model(), threshold=1.0, async_mode=False, include_reason=False
    )
` })}
${lines([
  ['threshold=1.0', '<p>Every expected tool must have been called. One missing tool fails the check.</p>'],
  ['async_mode=False', '<p>Runs the metric step by step in the test’s own thread. DeepEval can run metrics concurrently, which matters for big batches; for one test case at a time, plain is simpler.</p>'],
  ['include_reason=False', '<p>The comparison of names is plain code. Asking for a reason would make a model call to write a sentence; CardVault writes its own detail instead (“expected [...], called [...]”) for free.</p>'],
])}
${pyNote('<p>The text in triple quotes right under <code>def</code> is a <strong>docstring</strong>: the function’s own description. Editors show it when you hover over the name, and <code>help(tool_correctness)</code> prints it.</p>')}
${mixUp('<p>“Tool correctness checks the order and arguments too.” In CardVault’s set-up it checks names only, and extra tools are fine: an agent that also checks the wallet before answering is not wrong. DeepEval can be configured to compare inputs or order as well; stricter is not automatically better.</p>')}

<h2>Where DeepEval meets pytest</h2>
<p>CardVault calls <code>metric.measure</code> inside its own test function and stores <code>metric.success</code> as one check. The pass-rate logic, the report and the parallel runs are all ordinary pytest from the previous lessons. DeepEval also offers its own runner and dashboard; CardVault does not need them, which keeps one way of running everything.</p>

${keyIdea('<p>DeepEval provides ready-made metrics for agent and RAG evaluation. Build an <code>LLMTestCase</code> from one turn, run a metric with a threshold, read <code>success</code>, <code>score</code> and <code>reason</code>. Use it where a model must read the reply, and plain code everywhere else.</p>')}

${testerEye('<p>A metric is an assertion with a score instead of a yes or no, plus a threshold that turns it back into pass or fail. Treat the threshold like any other expected value: choose it on purpose, write down why, and change it only on purpose.</p>')}

${checkYourself([
  {
    q: 'A case expects list_cards. The agent calls get_wallet_status and list_cards. What does tool correctness say?',
    options: ['Fail: an extra tool was called', 'Pass: every expected tool was called', 'Fail: wrong order', 'It depends on the judge'],
    answer: 1,
    why: '<p>CardVault’s set-up compares names and allows extra tools. The expected <code>list_cards</code> was called, so the score is 1.0.</p>',
  },
  {
    q: 'After metric.measure(test_case), where is the result?',
    options: ['In the return value of measure', 'On the metric: metric.score, metric.success, metric.reason', 'In a file DeepEval writes', 'In the test case'],
    answer: 1,
    why: '<p><code>measure</code> stores the results on the metric object, which is why the code reads <code>metric.success</code> on the next line.</p>',
  },
  {
    q: 'Why are the facts and card-number checks plain Python instead of DeepEval metrics?',
    options: ['DeepEval cannot read text', 'Plain code is exact, free and the same every run, so use it wherever it can decide', 'They are too complex for DeepEval', 'To avoid pytest'],
    answer: 1,
    why: '<p>A model-based metric costs money and can vary. When a fact can be checked with an exact comparison, the comparison is the better test.</p>',
  },
])}

${interview({
  say: `<p>“We use DeepEval inside pytest for the checks that need a model to read the reply: faithfulness to the help articles and a G-Eval support-quality judge, with Claude Sonnet as the judge model. Tool correctness also comes from DeepEval but runs without a model call. Everything that can be checked exactly, such as facts from the bank, citations and card numbers, is plain Python. Each metric’s result becomes one check in the run.”</p>`,
  qa: [
    ['What is an LLMTestCase?', '<p>DeepEval’s record of one interaction: the input, the actual output, and optional fields such as the tools called, the expected tools, or the documents the model was given. Metrics read the fields they need from it.</p>'],
    ['Why use Claude as the judge instead of DeepEval’s default?', '<p>The default is an OpenAI model, which needs a separate key and vendor. We already use Anthropic, and a stronger Claude model than the assistant’s judges well. DeepEval supports it through <code>AnthropicModel</code>.</p>'],
  ],
})}
`,
};
