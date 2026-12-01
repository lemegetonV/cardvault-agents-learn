import { code, lines, terminal, figure, keyIdea, mixUp, testerEye, pyNote, checkYourself, interview } from '../../src/components.mjs';
import { spanWaterfall } from '../diagrams/agents.mjs';

export default {
  minutes: 10,
  lede: 'A reply tells you what the agent said. It does not tell you how it got there: which tools it called, what came back, how long each step took or what it cost. When an answer is wrong, slow or expensive, those are the facts you need. This lesson builds a tiny tracer in plain Python to show what a trace is, then looks at the trace CardVault already keeps and what it cannot do on its own.',
  youWill: 'You will be able to explain what traces and spans are, read a trace as a tree of steps, and say what questions a trace answers for a developer and a tester.',
  body: `
<h2>The problem: a reply hides its path</h2>
<p>In the RAG lessons, the real model once suggested paying with a card that was not in the customer’s wallet. The reply alone looked confident and reasonable. What showed the cause was the record of its steps: it had called <code>list_cards</code>, which does not show wallet status, and never called <code>get_wallet_status</code>. Without that record you can only guess.</p>
<p>Being able to answer questions about what a system did, from data it recorded while running, is called <strong>observability</strong>. For an agent the questions are nearly always the same three. What did it do? How long did each step take? What did it cost?</p>

<h2>Toy first: a tracer in 25 lines</h2>
<p>A <strong>trace</strong> is the record of one piece of work, here one chat turn. It is made of <strong>spans</strong>: one span per step, with its name, its input and output, when it started and how long it took. A span started while another is running belongs to it, so a trace is a tree. This toy records spans with a decorator (you met <code>@</code> decorators in <a href="/learn/py-functions-classes/">Functions, classes and @ decorators</a>):</p>
${code({ title: 'toys/toy_tracer.py', src: `
spans = []    # every finished step (a "span"), in the order it finished
running = []  # the steps still running; the last one is the parent of any new step


def traced(function):
    """A decorator: every call of the wrapped function becomes a span."""
    def run(*args):
        span = {
            "id": len(spans) + len(running) + 1,
            "name": function.__name__,
            "parent": running[-1]["id"] if running else None,
            "input": args,
        }
        running.append(span)
        started = time.monotonic()
        try:
            span["output"] = function(*args)
            return span["output"]
        finally:  # runs even if the function fails, so a failed step is still recorded
            span["ms"] = round((time.monotonic() - started) * 1000)
            running.pop()
            spans.append(span)
    return run
` })}
${lines([
  ['def run(*args):', '<p>The new function that replaces the decorated one. <code>*args</code> collects whatever arguments the caller passes, so <code>run</code> works for any function.</p>'],
  ['"parent": running[-1]["id"] if running else None', '<p>The parent is the step still running, the last item of <code>running</code> (<code>[-1]</code> is the last item of a list). When nothing is running, this is the top of the tree, so the parent is <code>None</code>.</p>'],
  ['span["output"] = function(*args)', '<p>Calls the real function with the same arguments and keeps its result in the span.</p>'],
  ['try: … finally:', '<p>The <code>finally</code> block runs whether the function returns or fails. So the time is recorded, and the span saved, even for a step that crashed: exactly the step you most want to see.</p>'],
  ['time.monotonic()', '<p>A clock that only moves forward, made for measuring how long something took. The difference times 1000 is milliseconds.</p>'],
])}
<p>The rest of the file is a fake agent turn: a model call to <em>think</em>, a tool call to <em>act</em>, and a second model call to <em>observe</em> the result and answer, each marked <code>@traced</code>. The <code>time.sleep</code> calls stand in for waiting on the model and the bank:</p>
${code({ title: 'toys/toy_tracer.py', src: `
@traced
def chat_turn(question):
    call_model(question)                          # Think
    found = list_wallet_transactions("DECLINED")  # Act
    return call_model(question + " " + str(found))  # Observe, then answer


def show(parent=None, depth=0):
    """Print the spans as a tree: each step under the step that called it."""
    for span in spans:
        if span["parent"] == parent:
            print("  " * depth + span["name"], str(span["ms"]) + " ms")
            show(span["id"], depth + 1)
` })}
${terminal([['python toy_tracer.py', `It was declined: not enough money on the card.
chat_turn 701 ms
  call_model 300 ms
  list_wallet_transactions 100 ms
  call_model 300 ms
4 spans`]], 'Terminal (real output)')}
${pyNote('<p><code>show</code> calls itself: this is <strong>recursion</strong>. It prints the spans whose parent is <code>parent</code>, and for each one calls <code>show</code> again to print that span’s children one level deeper. It stops by itself when a span has no children.</p>')}
${figure({ svg: spanWaterfall(), caption: 'The same trace on a timeline. The parent span covers its children; the gaps and long bars show where the time went.' })}
<p>Two things are worth noticing. The turn took 701 ms, and 600 of them were the model: in a real agent, model calls are usually the slow and expensive part. And the tree shows the order and the cause of each step, which a flat log line per step would not.</p>

<h2>The trace CardVault already keeps</h2>
<p>Since the first agent lesson, every turn has stored a trace in the <code>turns</code> table: a list of steps with tokens, cost and time. Here is a real one, read through the test endpoint, shortened:</p>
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
<p>It is good at what it was built for. Tests and evaluations can read it and check that the right tool ran with the right input. But it has limits:</p>
<ul>
<li><strong>It is flat.</strong> It lists our own steps, not what happened inside LangGraph or exactly what text was sent to the model.</li>
<li><strong>It is one turn at a time.</strong> There is no way to ask “which conversations were slowest today?” or “what did all of this cost this week?” without writing SQL.</li>
<li><strong>There is no screen.</strong> A developer debugging a bad answer wants to click through a conversation, not read JSON.</li>
</ul>
<p>Those gaps are what a tracing tool fills. CardVault uses Langfuse, the subject of the next lesson. The last field above, <code>langfuse_trace_id</code>, is the link between the two.</p>
${mixUp('<p>“A trace is a log.” A log is a list of separate lines. A trace links its steps: every span knows its parent and its timing, so you can see which step caused which, and where the time went. Logs are still useful; traces answer different questions.</p>')}

${keyIdea('<p>A trace records one piece of work as a tree of spans. Each span is one step with its input, output and time, and sits under the step that started it. For an agent, the spans are model calls and tool calls, and the trace answers what it did, how long it took and what it cost.</p>')}

${testerEye('<p>A trace turns “the answer was wrong” into a question you can check: did it call the right tool, with the right input, and did the tool return the right data? Later, evaluations read traces automatically to check the steps as well as the reply, and to track cost and time per turn.</p>')}

${checkYourself([
  {
    q: 'In the toy, list_wallet_transactions is called while chat_turn is running. What is its parent?',
    options: ['None', 'chat_turn', 'The first call_model', 'The second call_model'],
    answer: 1,
    why: '<p>The parent is whatever is still running when the span starts. The first <code>call_model</code> has already finished, so only <code>chat_turn</code> is in <code>running</code>.</p>',
  },
  {
    q: 'A tool raises an error halfway through. Does the toy still record its span?',
    options: ['No, the function never returned', 'Yes, because the recording is in a finally block', 'Only if the tool catches the error itself', 'Only the parent is recorded'],
    answer: 1,
    why: '<p><code>finally</code> runs whether the function returns or raises, so the failing step is saved with its time, then the error carries on to the caller.</p>',
  },
  {
    q: 'Which question does CardVault’s own turn trace not answer easily?',
    options: ['Which tools ran in this turn', 'What this turn cost', 'Which conversations were slowest this week', 'How many tool calls this turn made'],
    answer: 2,
    why: '<p>The turn trace is stored per turn. Questions across many conversations need a query over all of them, or a tracing tool with search and charts.</p>',
  },
])}

${interview({
  say: `<p>“Every agent turn is traced: a tree of spans, one per model call and tool call, with inputs, outputs, tokens, cost and time. When an answer is wrong I read the trace to see which tools ran and what they returned, instead of guessing from the reply. We keep our own trace per turn for tests and evaluations, and send the same turn to a tracing tool, Langfuse, for a UI and analysis across conversations.”</p>`,
  qa: [
    ['What is the difference between a trace and a span?', '<p>A trace is one whole piece of work, such as one chat turn. A span is one step inside it, with a start, a duration, its input and output, and a parent. The spans form a tree under the trace.</p>'],
    ['An agent’s answers have become slow. How do you find out why?', '<p>Look at traces of slow turns and see which spans take the time: usually model calls, sometimes a slow tool. Then check whether the turns make more calls than before, for example more tool calls or a longer prompt, which also shows up as more tokens.</p>'],
  ],
})}
`,
};
