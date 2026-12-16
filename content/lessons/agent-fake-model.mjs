import { figure, code, terminal, table, keyIdea, testerEye, interview, checkYourself } from '../../src/components.mjs';
import { codeWalk, w, predict, doIt } from '../../src/blocks.mjs';
import { swapModel } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'A real model answers a little differently every run, costs money per call and needs an API key. That is a poor fit for tests that should give the same result every time. CardVault does what testers do with any unreliable dependency: it swaps the model for a fake one that says exactly what the test tells it to.',
  body: `
<h2>The idea in one picture</h2>
<p>You already know mocks: a stand-in for an outside system, so a test does not depend on it. The model is one more outside system. The loop from the last page only needs something with a <code>reply()</code> method, so a small class can stand in for Claude.</p>
${figure({ svg: swapModel(), caption: 'The loop cannot tell which model it is talking to. One setting decides.' })}
<p>Which one runs is decided by one rule in <code>llm.py</code>: <strong>no API key means the ${w('fake model')}</strong>. That is why CardVault runs on a fresh laptop, and in CI, with no key and no cost. With a key, the setting <code>ANTHROPIC_MODEL</code> picks the real model, and setting it to <code>fake</code> forces the fake even when a key is present.</p>

<h2>See it in CardVault</h2>
<p>This is the fake model’s whole <code>reply()</code>. It works like the toy’s prepared list in <a href="/learn/agent-from-scratch/">An agent in 40 lines</a>, except that a test fills the list.</p>
${codeWalk({
  title: 'app/services/agent/llm.py (step 1)',
  src: `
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
`,
  notes: [
    ['async def reply(', '<p>The same method, with the same inputs, as the real Claude class. That is the whole trick: the loop calls <code>reply()</code> and never asks which class it has.</p>'],
    ['queue = self.queues[', '<p>Each customer has their own <strong>queue</strong> of prepared replies, so tests for different customers do not mix. <code>queues</code> is a special dictionary (a <code>defaultdict</code>) that makes an empty queue the first time a customer is looked up, so a new customer never causes an error. A queue here is Python’s <code>deque</code>: a list you can take items off the front of.</p>'],
    ['queue.popleft() if queue else', '<p><code>popleft()</code> takes the oldest prepared reply. If the queue is empty, use a fixed sentence, so an unscripted chat still works. This is a one-line <code>if</code>.</p>'],
    ['if "tool" in scripted:', '<p>A prepared <code>{"tool": ...}</code> becomes a real-looking <code>tool_use</code> block, the same shape Claude sends.</p>'],
    ['"id": f"toolu_fake_', '<p>A made-up request id, so the loop can pair the result with the request as usual. <code>uuid4()</code> makes a random id, and <code>[:12]</code> keeps its first 12 characters.</p>'],
    ['return ModelReply([block], "tool_use", 0, 0, self.model)', '<p>Stop reason <code>tool_use</code>, and 0 tokens in and out, so the cost in the trace is $0.</p>'],
    ['return ModelReply([block], "end_turn"', '<p>A prepared <code>{"text": ...}</code> becomes a plain answer that ends the turn.</p>'],
  ],
})}
<p>Tests fill the queue through a test-only address, <code>POST /test/fake-model</code>, which needs a test key, so customers can never reach it.</p>

<h2>One scripted turn, for real</h2>
<p>Here is alice’s declined-payment question, run against a local CardVault. <code>curl</code> sends a web request from the terminal. Each <code>-H</code> adds a header: the test key (the <code>TEST_KEY</code> value in your <code>.env</code>), alice’s token, and <code>content-type</code>, which tells the API that the body after <code>-d</code> is JSON. The first request queues two prepared replies (first ask for her latest declined purchase, then answer), and the bank says <code>204</code>: done, nothing to send back. The second is alice’s chat message. To keep the test short it prepares only one tool request, where the real model also asked for <code>list_cards</code>.</p>
${terminal([
  ['curl -X POST localhost:8006/test/fake-model -H "X-Test-Key: …" -H "content-type: application/json" -d \'{"customer_id": "a11ce000-…", "replies": [{"tool": "list_wallet_transactions", "input": {"status": "DECLINED", "limit": 1}}, {"text": "Your last declined payment was $90,215.75 at Tailspin Air. It was declined because the card did not have enough available to spend."}]}\'', '204'],
  ['curl -X POST localhost:8006/v1/chat -H "Authorization: Bearer $ALICE_TOKEN" -H "content-type: application/json" -d \'{"message": "Why was my last payment declined?"}\'', '{"conversation_id":"44ca21ba-…","reply":"Your last declined payment was $90,215.75 at Tailspin Air. It was declined because the card did not have enough available to spend.","trace_id":"8e3e6349-…"}'],
], 'Terminal (real output, shortened with …)')}
${predict('The reply is the prepared text, word for word. So what has this test actually proved?', '<p>Nothing about the model, because the test chose its words. What it proves is in the trace below: the loop ran a real tool, against the real bank, with alice’s token, and handled the reply correctly.</p>')}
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
<p>Three steps, in order: the model asked for a tool; the tool really ran and found one declined purchase; the model answered. Only the model was scripted. The bank data was real.</p>
${keyIdea('<p>A fake model makes the code around the model testable like any other code: same input, same steps, same result, every run, at no cost. It tests the plumbing, never the model’s judgement.</p>')}

<h2>What CardVault checks this way</h2>
<p>CardVault’s smoke script, a quick check of the whole app after it starts, runs about 50 checks with the fake model. bob below is another customer in the starting data. A few of the checks:</p>
${table(['Prepared', 'Checked'], [
  ['nothing, and no login', '`POST /v1/chat` answers 401'],
  ['`list_cards`, then a text answer', 'the trace shows `list_cards` with result `4 items`: alice’s 4 cards, so the tool used her token'],
  ['a second message in the same chat', 'same `conversation_id`; bob using it gets 404 `CONVERSATION_NOT_FOUND`'],
  ['10 tool requests in a row', 'the reply starts “Sorry, I could not finish”, and the trace has 9 tool calls, the last `error TOOL_LIMIT_REACHED`'],
])}
${testerEye('<p>Split agent testing in two. Tests with a fake model run on every change, in CI (the checks that run automatically on every change to the code), free, with exact assertions. Evaluations with the real model run less often, cost money, and use pass rates and judges. Mixing them up gives either flaky CI or false confidence.</p>')}

${checkYourself([
  {
    q: 'A test prepares a tool request for `list_cards`, then a text answer that invents a balance of $9 million. What happens?',
    options: ['The test fails: the model lied', 'The reply says $9 million, and the trace shows `list_cards` ran with alice’s data', 'The loop rejects the answer', 'The bank refuses the call'],
    answer: 1,
    why: '<p>The fake says whatever it was told. Nothing in the loop checks the reply against the tool results. That check needs the real model and an evaluation, which is exactly the line between the two kinds of testing.</p>',
  },
  {
    q: 'You run CardVault on a new laptop with an empty `ANTHROPIC_API_KEY`. Which model answers?',
    options: ['Claude, with a default key', 'The fake model', 'None: the assistant refuses to start', 'Whatever `ANTHROPIC_MODEL` names'],
    answer: 1,
    why: '<p>No key means the fake model, whatever <code>ANTHROPIC_MODEL</code> says. There is no default key, and the assistant starts normally.</p>',
  },
])}

${doIt({
  task: '<p>Design a fake-model test for this rule: “if a tool fails, the assistant still replies”. What do you prepare, what do you send, and what do you assert in the trace?</p>',
  hint: '<p>You cannot easily make the bank fail, but you can make the model ask for something that will fail. Look back at the errors on <a href="/learn/agent-bank-apis/">What the bank sends back</a>.</p>',
  answer: '<p><b>Prepare</b> two replies: a request for a tool that does not exist, say <code>{"tool": "get_pin"}</code>, then <code>{"text": "Sorry, I can’t do that."}</code>. <b>Send</b> any message as alice. <b>Assert</b> the reply is that text, and the trace has a tool call named <code>get_pin</code> with result <code>error UNKNOWN_TOOL</code>, between two model calls. That proves the error came back as data and the turn survived.</p>',
})}

${interview({
  say: `<p>“The model sits behind one small interface, so in tests I swap in a fake model with prepared replies. That lets me test the loop, the tools, authorization, storage and limits exactly and for free in CI. The trace shows which tools ran with what input and what came back. The fake proves nothing about the model’s choices; for that I run evaluations against the real model.”</p>`,
  qa: [
    ['What is the difference between testing with a fake model and evaluating?', '<p>A fake-model test checks the application with the model’s answers fixed, so it is exact and repeatable. An evaluation checks the real model’s behaviour, which varies, so it runs each case several times and scores the results.</p>'],
    ['What is the main risk of a fake model?', '<p>Drift: its replies can stop matching the shapes the real API sends. Keep the fake small, build its replies in the same shapes as the real model’s, and keep a few real-model checks so a mismatch shows up.</p>'],
  ],
})}
`,
};
