import { code, keyIdea, mixUp, pyNote, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { spanWaterfall } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'A chat reply shows what the assistant said, never how it got there. When an answer is wrong, slow or expensive, you need to see which tools ran, what came back, and how long each step took. Build a tiny tracer in plain Python, then inspect the trace CardVault already stores.',
  body: `
<h2>A moment in the chat</h2>
<p>Remember the real-model mistake from <a href="/learn/rag-citations/">Answers with citations</a>? Without looking behind the reply, it sounded completely confident. Press <b>Next message</b>.</p>
${chat([
  ['you', 'My last payment was declined. What should I do?'],
  ['tool', 'list_wallet_transactions', '{"status": "DECLINED", "limit": 1}', 'Tailspin Air, INSUFFICIENT_FUNDS'],
  ['tool', 'list_cards', '{}', 'Lists CREDIT ending 7380 (does NOT show wallet status)'],
  ['bot', 'Your debit card did not have enough available. You could pay with your CREDIT card ending 7380 instead.'],
  ['note', 'Why was that wrong? Card 7380 is not in alice’s wallet. Only the trace showed that get_wallet_status never ran.'],
], { play: true, caption: 'Retold from a real Claude Haiku run, wording shortened. The trace showed which tool was called and which one was missed.' })}
<p>Answering questions about what a system did from data it recorded while running is called <strong>observability</strong>. For an agent, three questions come up every day: what did it do, how long did each step take, and what did it cost?</p>

<h2>The idea in one picture</h2>
<p>A ${w('trace')} records one whole turn as a tree of ${w('span', 'spans')}. Each span is one timed step with its input, output and parent. Press <b>Start</b> to see one turn unfold on a timeline.</p>
${walk({
  id: 'span-waterfall',
  svg: spanWaterfall(),
  steps: [
    { title: 'Parent span', note: '`chat_turn` wraps the whole turn from start to finish (about 700 ms here).' },
    { title: 'Think', note: 'The first `call_model` runs inside `chat_turn` (~300 ms) and asks for a tool.' },
    { title: 'Act', note: '`list_wallet_transactions` runs next (~100 ms), also a child of `chat_turn`.' },
    { title: 'Observe and answer', note: 'The second `call_model` (~300 ms) reads the result and writes the reply. Notice the model accounts for most of the time.' },
  ],
})}
${mixUp('<p>“A trace is just a log.” A log is a flat list of independent lines. A trace links every span to its parent and timing, so you can see which step caused which and exactly where time was spent. Logs and traces answer different questions.</p>')}

<h2>Try it small</h2>
<p><code>toys/toy_tracer.py</code> builds a working tracer in plain Python using a decorator (<code>@traced</code>, from <a href="/learn/py-classes/">Classes, type hints and @</a>). Four small new constructs appear:</p>
<ul>
<li><code>try:</code> … <code>finally:</code> runs the <code>finally</code> block every time, whether the <code>try</code> block returned or raised an error. You met <code>try</code> with <code>except</code> in <a href="/learn/py-errors/">When things go wrong</a>; <code>finally</code> is for clean-up that must always happen.</li>
<li><code>*args</code> collects any arguments passed to the decorated function so <code>run</code> wraps any function.</li>
<li><code>running[-1]</code> reads the last item in a list, which is the currently active parent span.</li>
<li><code>time.monotonic()</code> is a clock that only moves forward, built for measuring elapsed time.</li>
</ul>
${runPy({
  file: 'toy_tracer.py',
  output: `It was declined: not enough money on the card.
chat_turn 711 ms
  call_model 305 ms
  list_wallet_transactions 101 ms
  call_model 305 ms
4 spans`,
  task: '<p>Change <code>time.sleep(0.1)</code> inside <code>list_wallet_transactions</code> to <code>time.sleep(0.4)</code> and press <b>Run</b>. Notice that both <code>list_wallet_transactions</code> and its parent <code>chat_turn</code> grow by roughly 300 ms (exact millisecond counts vary slightly each run).</p>',
})}
${pyNote('<p><code>show()</code> calls itself: that is <strong>recursion</strong>. It prints every span whose parent matches <code>parent</code>, then calls <code>show(span["id"], depth + 1)</code> to print that span’s children one level deeper, stopping naturally when a span has no children.</p>')}
${predict('In `toys/toy_tracer.py`, suppose `list_wallet_transactions` raises `RuntimeError("bank down")` before returning. Does its span still get appended to `spans`?', '<p><b>Yes.</b> Recording <code>ms</code>, popping <code>running</code> and appending to <code>spans</code> all live in the <code>finally:</code> block, which runs even on an exception. The failing step is the exact one you most need to see.</p>')}

<h2>See it in CardVault</h2>
<p>Every turn in CardVault builds a structured trace in <code>graph.py</code> and saves it in the <code>turns</code> table you met in <a href="/learn/svc-postgres/">Postgres: the agent’s memory and records</a>. Click the numbered stops.</p>
${codeWalk({
  title: 'app/services/agent/graph.py',
  src: `
@dataclass
class Turn:
...
    reply: str
    pending: dict | None
    steps: list[dict] = field(default_factory=list)

    def trace(self, model: str, latency_ms: int) -> dict[str, Any]:
        input_tokens = sum(s.get("input_tokens", 0) for s in self.steps)
        output_tokens = sum(s.get("output_tokens", 0) for s in self.steps)
        return {
            "model": model,
            "steps": self.steps,
            "tool_calls": sum(1 for s in self.steps if s["type"] != "model_call"),
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
            "cost_usd": cost_usd(model, input_tokens, output_tokens),
            "latency_ms": latency_ms,
            "pending_action": self.pending,
        }
`,
  notes: [
    ['input_tokens = sum(', '<p>Adds token counts across every <code>model_call</code> step in the turn. Tool steps lack that key, so <code>.get(..., 0)</code> adds zero.</p>'],
    ['"tool_calls": sum(1 for s', '<p>Counts every non-model step so tests and evals can assert how many tools ran.</p>'],
    ['"cost_usd": cost_usd(', '<p>Uses the pricing helper from <a href="/learn/llm-cost/">What a call costs</a> to store the turn’s dollar cost alongside latency.</p>'],
  ],
})}
<p>Tests read this record through <code>GET /test/conversations/{id}/trace</code>. Here is a real response (shortened):</p>
${code({ title: 'GET /test/conversations/74c86022-…/trace (real output, fake model)', lang: 'json', src: `
{
  "trace_id": "077b657f-27d8-4c6d-9e58-99193748a526",
  "user_message": "What cards do I have?",
  "model": "fake",
  "steps": [
    {"type": "model_call", "stop_reason": "tool_use", "latency_ms": 3},
    {"type": "tool_call", "name": "list_cards", "input": {}, "result": "4 items", "latency_ms": 16},
    …
  ],
  "tool_calls": 2,
  "cost_usd": 0.0,
  "latency_ms": 90,
  "langfuse_trace_id": "077b657f27d84c6d9e5899193748a526"
}
` })}
<p>CardVault’s own trace is ideal for automated assertions, yet it has three limits: it is <strong>flat</strong> (no LangGraph internals or exact full prompts), it looks at <strong>one turn at a time</strong> (cross-chat cost or latency needs SQL), and it has <strong>no web screen</strong>. The final field, <code>langfuse_trace_id</code>, connects it to Langfuse in <a href="/learn/obs-langfuse/">Langfuse</a>.</p>
${keyIdea('<p>A trace is a tree of spans recording every model call and tool call in a turn, with inputs, outputs, tokens, cost and latency. It turns guessing from a reply into evidence you can inspect and test.</p>')}
${testerEye('<p>Automated evaluations read traces to verify behaviour, not just wording: did the assistant call the right tool with the right arguments, stay within cost and latency budgets, and never skip a required check?</p>')}

${checkYourself([
  {
    q: 'In `toys/toy_tracer.py`, `list_wallet_transactions` starts while `chat_turn` is running. What is its parent?',
    options: ['`None`', '`chat_turn`', 'The first `call_model`', 'The second `call_model`'],
    answer: 1,
    why: '<p>The parent is whichever span is at the end of <code>running</code> when the child starts. The first <code>call_model</code> already finished and popped off <code>running</code>, the second has not started yet, and <code>chat_turn</code> is still active.</p>',
  },
  {
    q: 'A log line and a trace both record that `list_cards` ran. What can the trace tell you that the log line cannot?',
    options: ['That the step ran at all', 'Which step started it, and how its time fits inside its parent’s time', 'The customer’s name', 'Nothing, they hold the same information'],
    answer: 1,
    why: '<p>Both say the step ran. A span also points to its parent and carries its duration, so the trace shows which step caused which and where the time went. Neither needs the customer’s name.</p>',
  },
  {
    q: 'Which question is CardVault’s per-turn JSON trace NOT designed to answer on its own?',
    options: ['Which tools ran in this turn', 'How much this turn cost', 'Which conversations were slowest across the whole week', 'How many tool calls this turn made'],
    answer: 2,
    why: '<p>Each row in <code>turns</code> stores one turn’s tools, tool count and cost. Answering trends across many conversations requires SQL over all rows or a dedicated tracing UI like Langfuse.</p>',
  },
])}

${doIt({
  task: '<p>In <code>toys/toy_tracer.py</code>, change <code>show()</code> so it also prints each span’s <code>input</code> beside its name and duration, then run it to inspect the exact argument passed to <code>list_wallet_transactions</code>.</p>',
  hint: '<p>Add <code>span["input"]</code> to the <code>print(…)</code> line inside <code>show()</code>.</p>',
  answer: '<pre><code>print("  " * depth + span["name"], str(span["ms"]) + " ms", span["input"])</code></pre><p>Now <code>list_wallet_transactions</code> prints <code>(\'DECLINED\',)</code> next to its timing (a tuple, because <code>*args</code> collects the arguments into one), showing how spans capture both latency and arguments in one tree.</p>',
})}

${interview({
  say: '<p>“Every agent turn is traced as a tree of spans covering each model call and tool call with inputs, outputs, tokens, cost and timing. When an answer is wrong or slow I inspect the trace instead of guessing from the text. We keep a compact trace in Postgres for deterministic tests and evals, and mirror the full tree to Langfuse for debugging and cross-conversation analysis.”</p>',
  qa: [
    ['What is the difference between a trace and a span?', '<p>A trace is one whole unit of work, such as one chat turn. A span is a single timed step inside it with its own input, output and parent id, forming a tree under the trace.</p>'],
    ['How do you debug an agent that suddenly became slow?', '<p>Inspect traces of slow turns to see which spans dominate the waterfall: usually model calls or a slow downstream API. Check whether turns are making extra tool calls or sending much larger prompts (higher input tokens).</p>'],
  ],
})}
`,
};
