import { figure, code, terminal, keyIdea, testerEye, interview, table, lines } from '../../src/components.mjs';
import { swapModel } from '../diagrams/agents.mjs';

export default {
  minutes: 10,
  lede: 'A real model answers differently from run to run, costs money per call and needs an API key. None of that helps when you want to check that the loop, the tools and the storage work. CardVault solves this the way testers solve any unreliable dependency: it swaps the model for a fake one that says exactly what the test tells it to.',
  youWill: 'You will be able to explain what a fake model is, script one turn with it, read the trace it produces, and say what such tests prove and what they cannot.',
  body: `
<h2>The idea</h2>
<p>You already know mocks: CardVault’s network and wallet operator are mock services, so tests do not depend on outside systems. The model is one more outside system. The agent loop only needs something with a <code>reply()</code> method that returns a <code>ModelReply</code>, so a small class can stand in for Claude.</p>
${figure({ svg: swapModel(), caption: 'The loop cannot tell which model it is talking to. One setting decides.' })}

<h2>Which model runs</h2>
${code({ title: 'app/services/agent/llm.py (step 1)', src: `
def model_name() -> str:
    if not os.environ.get("ANTHROPIC_API_KEY"):
        return "fake"
    return os.environ.get("ANTHROPIC_MODEL") or DEFAULT_MODEL


def get_model(customer_id: uuid.UUID) -> ClaudeModel | FakeModel:
    name = model_name()
    if name == "fake":
        return FakeModel(customer_id)
    return ClaudeModel(name)
` })}
${lines([
  ['os.environ.get("ANTHROPIC_API_KEY")', '<p><code>os.environ</code> holds the process’s environment variables as a dictionary-like object; <code>.get</code> returns the value or <code>None</code>. Docker Compose sets these from the <code>.env</code> file.</p>'],
  ['if not …: return "fake"', '<p>No key (or an empty one) means the fake. The function stops at the first <code>return</code> it reaches.</p>'],
  ['os.environ.get("ANTHROPIC_MODEL") or DEFAULT_MODEL', '<p>Use the model named in the environment, or the default (<code>claude-haiku-5-5</code>) when none is set.</p>'],
  ['-> ClaudeModel | FakeModel', '<p>The type hint says the function returns one of the two classes. <code>|</code> means “or”.</p>'],
  ['return FakeModel(customer_id)', '<p>Creates a fake for this customer, so each customer’s scripted replies stay separate.</p>'],
])}
<p>No API key means the fake model. With a key, <code>ANTHROPIC_MODEL</code> picks the real model, and setting it to <code>fake</code> forces the fake even when a key is present. So the CI pipeline and a fresh laptop run the fake, with no key and no cost.</p>

<h2>The fake itself</h2>
${code({ title: 'app/services/agent/llm.py (step 1)', src: `
    async def reply(self, system: str, messages: list[dict], tools: list[dict]) -> ModelReply:
        queue = self.queues[self.customer_id]
        scripted = queue.popleft() if queue else {"text": "This is the fake model's answer."}
        if "tool" in scripted:
            block = {
                "type": "tool_use",
                "id": f"toolu_fake_{uuid.uuid4().hex[:12]}",
                "name": scripted["tool"],
                "input": scripted.get("input", {}),
            }
            return ModelReply([block], "tool_use", 0, 0, self.model)
        block = {"type": "text", "text": scripted["text"]}
        return ModelReply([block], "end_turn", 0, 0, self.model)
` })}
${lines([
  ['queue = self.queues[self.customer_id]', '<p><code>queues</code> is a dictionary shared by every <code>FakeModel</code> (it is defined on the class, not on each object), from customer id to that customer’s queue. A <code>deque</code> (“deck”) is a list built for taking items off the front quickly.</p>'],
  ['queue.popleft() if queue else {"text": "…"}', '<p>A one-line <code>if</code>: take the oldest reply if the queue has any, otherwise use a fixed answer. An empty queue counts as false.</p>'],
  ['if "tool" in scripted:', '<p><code>in</code> on a dictionary checks whether a key exists.</p>'],
  ['f"toolu_fake_{uuid.uuid4().hex[:12]}"', '<p>Builds an id that looks like Claude’s: a new random UUID as hexadecimal text, cut to its first 12 characters with <code>[:12]</code> (a <strong>slice</strong>: “from the start up to position 12”).</p>'],
  ['scripted.get("input", {})', '<p>The scripted tool input, or an empty dictionary if the test gave none.</p>'],
  ['ModelReply([block], "tool_use", 0, 0, self.model)', '<p>Returns the same <code>ModelReply</code> object Claude’s class returns: content blocks, stop reason, 0 input and 0 output tokens, and the model name <code>"fake"</code>. Here the values are passed by position, in the order the dataclass lists its fields.</p>'],
])}
<ul>
<li>Each customer has a <strong>queue</strong> of scripted replies. <code>popleft()</code> takes the oldest one, so replies come out in the order they were added.</li>
<li>A scripted <code>{"tool": ...}</code> becomes a <code>tool_use</code> block, exactly the shape Claude would send, with stop reason <code>tool_use</code>.</li>
<li>A scripted <code>{"text": ...}</code> becomes a plain answer that ends the turn.</li>
<li>An empty queue gives a fixed sentence, so an unscripted chat still works.</li>
<li>Token counts are 0, so the cost in the trace is $0.</li>
</ul>
<p>The queue is filled by a <strong>test-only</strong> endpoint, <code>POST /test/fake-model</code>, which takes a customer id and a list of replies. It needs the test key, so customers can never reach it.</p>

<h2>One scripted turn, for real</h2>
<p>Here is alice’s question from earlier in this module, scripted and run against a local CardVault. The two replies say: first ask for her latest declined purchase, then answer.</p>
${terminal([
  ['curl -X POST localhost:8006/test/fake-model -H "X-Test-Key: …" -d \'{"customer_id": "a11ce000-…", "replies": [{"tool": "list_wallet_transactions", "input": {"status": "DECLINED", "limit": 1}}, {"text": "Your last declined payment was $90,215.75 at Tailspin Air. It was declined because the card did not have enough available to spend."}]}\'', '204'],
  ['curl -X POST localhost:8006/v1/chat -H "Authorization: Bearer $ALICE_TOKEN" -d \'{"message": "Why was my last payment declined?"}\'', '{"conversation_id":"44ca21ba-…","reply":"Your last declined payment was $90,215.75 at Tailspin Air. It was declined because the card did not have enough available to spend.","trace_id":"8e3e6349-…"}'],
], 'Terminal (output shortened with …)')}
<p>The reply is the scripted text, word for word. That is the point: the test controls the model, so the reply proves nothing about the model. What it does prove shows up in the trace.</p>

<h2>Reading the trace</h2>
${code({ title: 'GET /test/conversations/44ca21ba-…/trace (one turn, shortened)', lang: 'json', src: `
{
  "model": "fake",
  "steps": [
    {"type": "model_call", "stop_reason": "tool_use", "input_tokens": 0, "output_tokens": 0},
    {"type": "tool_call", "name": "list_wallet_transactions",
     "input": {"limit": 1, "status": "DECLINED"}, "result": "1 items", "latency_ms": 24},
    {"type": "model_call", "stop_reason": "end_turn", "input_tokens": 0, "output_tokens": 0}
  ],
  "tool_calls": 1,
  "cost_usd": 0.0,
  "latency_ms": 24
}
` })}
<p>Three steps, in order: the model asked for a tool; the tool really ran against the wallet-txn service with alice’s token and found one declined purchase; the model answered. The tool result was real data from the bank (the Tailspin Air purchase, declined for insufficient funds); only the model was scripted.</p>
${keyIdea('<p>A fake model makes the code around the model testable like any other code: same input, same steps, same result, every run, at no cost. It tests the plumbing, never the model’s judgement.</p>')}

<h2>What the smoke tests check</h2>
<p>CardVault’s smoke script, <code>scripts/smoke-agent.sh</code>, runs 20 checks this way. A few of them:</p>
${table(['Scripted', 'Checked'], [
  ['nothing, no token', '`POST /v1/chat` returns 401'],
  ['`list_cards`, then a text answer', 'the trace shows `list_cards` with result `4 items`: alice’s 4 cards, so the tool used her token'],
  ['a second message in the same conversation', 'same `conversation_id`; bob using it gets 404 `CONVERSATION_NOT_FOUND`'],
  ['10 tool requests in a row', 'the reply starts “Sorry, I could not finish”, the trace has 9 tool calls and the last is `error TOOL_LIMIT_REACHED`'],
])}

<h2>What a fake cannot tell you</h2>
<p>Every check above would pass with a model that chose the wrong tool, invented an amount or ignored the tool result, because the test chose for it. Whether Claude picks <code>list_wallet_transactions</code> for this question, and reports $90,215.75 rather than a made-up figure, needs the real model, run several times, with the answer checked against the bank’s data. That is <strong>evaluation</strong>, and it comes in the Evaluation module.</p>

${testerEye('<p>Split agent testing in two. Deterministic tests with a fake model: run on every change, in CI, free, exact assertions. Evaluations with the real model: run less often, cost money, and use pass rates and judges. Mixing them up gives either flaky CI or false confidence.</p>')}

${interview({
  say: `<p>“The model is behind one small interface, so in tests I swap in a fake model with scripted replies. That lets me test the loop, the tools, authorization, storage and limits exactly and for free in CI. The trace shows which tools ran with what input and what came back. The fake proves nothing about the model’s choices; for that I run evaluations against the real model.”</p>`,
  qa: [
    ['What is the difference between testing with a fake model and evaluating?', '<p>A fake-model test checks the application code with the model’s answers fixed, so it is exact and repeatable. An evaluation checks the real model’s behaviour, which varies, so it runs each case several times and scores the results.</p>'],
    ['Why script a tool request instead of only text?', '<p>Because the interesting code runs when the model asks for a tool: the real tool call, the customer’s token, the error handling and the limit. Scripting the request makes that path run on demand.</p>'],
    ['Is it a problem that the fake’s reply shapes might drift from the real API?', '<p>Yes, that is the main risk of any fake. Keep it small, build its replies in the same shapes as the real model’s, and run at least a few real-model checks, so a mismatch shows up.</p>'],
  ],
})}
`,
};
