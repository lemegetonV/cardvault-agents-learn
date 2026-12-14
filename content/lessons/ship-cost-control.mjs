import { table, keyIdea, mixUp, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { costLevers } from '../diagrams/agents.mjs';

export default {
  minutes: 8,
  lede: 'Every reply from the assistant costs money, because every model call is paid by the token. One reply costs a fraction of a cent, yet a busy bank sends millions, and a looping agent or an expensive model can multiply the bill. This page shows where the cost comes from, how CardVault records it, and the levers that keep it small.',
  body: `
<h2>A moment in the chat</h2>
${chat([
  ['you', 'Why was my last payment declined?'],
  ['bot', 'Your payment to Tailspin Air was declined because there was not enough money on the card.'],
  ['note', 'Behind the reply: 3 Claude calls, 8,168 input and 335 output tokens, $0.000985 in Langfuse.'],
], { play: true, caption: 'Retold from a real Claude Haiku turn, shortened. The numbers in the note are real.' })}
<p>Most of those ${w('model tokens', 'tokens')} are <em>input</em>: every model call resends the system prompt, the tool definitions and the conversation so far. So a turn that needs three model calls costs roughly three times one call, and long conversations cost more per turn than short ones.</p>

<h2>The idea in one picture</h2>
${walk({
  id: 'cost-levers',
  svg: costLevers(),
  steps: [
    { title: 'What a turn costs', note: 'Tokens of each model call times the model’s price. CardVault writes the result into every trace.' },
    { title: 'Levers in the agent', note: 'A cheap default model, a cap on reply length, low thinking effort and at most 8 tool calls per message.' },
    { title: 'Levers in testing', note: 'The fake model on every pull request, paid evals only by hand, and one run per case for a first try.' },
  ],
})}

<h2>Try it small</h2>
<p>The toy prices that real turn with two models, then adds a daily budget per customer. <code>1_000_000</code> is just one million: Python lets you put underscores in a number to make it readable.</p>
${runPy({
  file: 'cost_budget.py',
  output: `one turn on Haiku:  $0.000984
same on Sonnet:     $0.019686
message 1: answered, spent today $0.000984
message 2: answered, spent today $0.001969
message 3: refused, daily limit reached`,
  task: '<p>Change <code>DAILY_CAP</code> to <code>0.003</code> and run. Now all three messages are answered. Then change the turns to Sonnet and see how fast the cap is reached.</p>',
})}
<p>The toy says $0.000984 where Langfuse said $0.000985, because Langfuse rounds each call before adding them up. Small differences like this are normal; the order of magnitude is what matters.</p>
${predict('The same turn on Sonnet costs about $0.0197, on Haiku about $0.00098. Roughly how many times more is Sonnet?', '<p>About 20 times. In CardVault’s price table Sonnet’s input and output prices are both 20 times Haiku’s, so the same tokens cost 20 times as much.</p>')}

<h2>See it in CardVault</h2>
${codeWalk({
  title: 'app/services/agent/llm.py',
  src: `
# The cheapest current model by default; set ANTHROPIC_MODEL to compare Sonnet or Opus.
DEFAULT_MODEL = "claude-haiku-5-5"

# US dollars per million tokens (input, output), for the cost shown in each trace.
...
PRICES = {
    "claude-opus-5-5": (4.00, 20.00),
    "claude-sonnet-5-5": (2.00, 10.00),
    "claude-haiku-5-5": (0.10, 0.50),
    "fake": (0.0, 0.0),
}


def cost_usd(model: str, input_tokens: int, output_tokens: int) -> float:
    input_price, output_price = PRICES.get(model, (0.0, 0.0))
    return round((input_tokens * input_price + output_tokens * output_price) / 1_000_000, 6)
...
    # Support chat needs quick, short answers: low effort means less thinking.
    return ChatAnthropic(model=name, max_tokens=4000, effort="low")  # reads ANTHROPIC_API_KEY
`,
  notes: [
    ['DEFAULT_MODEL = "claude-haiku-5-5"', '<p>The biggest lever: the smallest model that does the job well. The golden dataset is how you check that it does.</p>'],
    ['PRICES = {', '<p>Prices per million tokens, as (input, output). The fake model costs nothing, which is why every pull request can run evals for free.</p>'],
    ['def cost_usd(', '<p>Called for every turn; the result is stored in the trace as <code>cost_usd</code>, so cost can be tested and charted like latency.</p>'],
    ['max_tokens=4000, effort="low"', '<p><code>max_tokens</code> caps how long one reply can be; low effort asks the model to think less before answering. Both bound the output tokens of a single call.</p>'],
  ],
})}
${codeWalk({
  title: 'app/services/agent/graph.py',
  src: `
MAX_TOOL_CALLS = 8
LIMIT_REPLY = "Sorry, I could not finish looking that up. Please try a simpler question."
`,
  notes: [
    ['MAX_TOOL_CALLS = 8', '<p>Each tool call leads to another paid model call. Capping tool calls caps the number of model calls in one turn, the guard from <a href="/learn/safety-pii-and-limits/">Masking card numbers, and limits</a>.</p>'],
  ],
})}
${table(['Lever', 'Where', 'What it bounds'], [
  ['Small default model', 'llm.py', 'price per token'],
  ['max_tokens, low effort', 'llm.py', 'tokens per reply'],
  ['8 tool calls per message', 'graph.py', 'model calls per turn'],
  ['Fake model in CI, paid evals by hand', 'agent-evals.yml', 'the cost of testing'],
  ['30 turns per customer a day (stage)', 'limits.py', 'one customer’s daily cost'],
  ['$10 a month on the key’s workspace', 'Anthropic Console', 'the whole bill'],
])}
<h2>Limits on a public server</h2>
<p>Those levers keep each turn cheap, but they do not stop someone sending a thousand messages. Once the assistant went on the public stage server, CardVault added two hard limits. The first is a <strong>daily turn limit per customer</strong>, like the toy’s budget but counted in turns: on stage each customer gets 30 a day.</p>
${codeWalk({
  title: 'app/services/agent/api.py',
  src: `
async def check_daily_limit(request: Request, customer: Customer) -> None:
    \"\"\"Refuse a new message once the customer has used today's turns (see limits.py).\"\"\"
    limit = limits.daily_turn_limit()
    if not limit:
        return
    async with _db(request).session() as s:
        used = await limits.turns_today(s, customer.customer_id)
    if used >= limit:
        raise AppError(
            429,
            "DAILY_LIMIT_REACHED",
            f"You have used today's {limit} messages to the assistant. Please try again tomorrow.",
        )
`,
  notes: [
    ['if not limit:', '<p>The limit comes from the setting <code>AGENT_DAILY_TURN_LIMIT</code>. <code>0</code> means no limit, which is what laptops, CI and evals use, because they send many turns as the same demo customers. Stage sets 30. <code>not 0</code> is <code>True</code> in Python, so a zero limit returns straight away.</p>'],
    ['limits.turns_today(', '<p>Counts this customer’s stored turns since midnight. Every turn is already saved with its trace, so the limit needs no new table.</p>'],
    ['429,', '<p>HTTP 429 means “too many requests”. The chat widget shows the message, and nothing calls the model. A Confirm or Cancel answer never goes through this check, so an action the customer started can always finish.</p>'],
  ],
})}
<p>The second is a <strong>monthly spend limit</strong> on the API key’s workspace, set in the Anthropic Console: $10 for CardVault. It sits outside our code on purpose, because the provider enforces it even if our code has a bug. When it is reached, every turn fails with the 503 <code>ASSISTANT_UNAVAILABLE</code> reply until the month ends.</p>
<p>The first real turn on stage, “How many cards do I have?”, made 1 tool call and 2 model calls, used 5,099 input and 95 output tokens, and cost $0.000557. At that rate, a customer’s full 30 turns a day cost under 2 cents.</p>
${mixUp('<p>“Use the biggest model, to be safe.” A bigger model costs many times more per token and is slower, and for short, tool-driven support answers it may not be better. Measure on your golden dataset, then pick the cheapest model that passes.</p>')}
${keyIdea('<p>An agent’s cost is tokens times price, summed over every model call in a turn. Record it per turn, then keep it small with a cheap default model, caps on reply length and tool calls, and a fake model for everyday testing.</p>')}
${testerEye('<p>Cost is a testable property, like latency. A golden case can assert that a simple question stays under a token or cost budget, which catches a prompt change that suddenly doubles input tokens.</p>')}

${checkYourself([
  {
    q: 'Why are most of a turn’s tokens input tokens?',
    options: ['Customers write long messages', 'Every model call resends the system prompt, tool definitions and conversation', 'Input tokens are counted twice', 'Replies are always short'],
    answer: 1,
    why: '<p>The model has no memory between calls, so each call carries everything again. Customer messages are usually short, and nothing is counted twice.</p>',
  },
  {
    q: 'How does the limit of 8 tool calls help with cost?',
    options: ['Tools are expensive', 'Each tool call leads to another paid model call, so capping tools caps model calls', 'It makes replies shorter', 'It switches to a cheaper model'],
    answer: 1,
    why: '<p>The tools themselves call the bank for free. The cost is the model call that reads each result. The limit does not change reply length or the model.</p>',
  },
])}

${doIt({
  task: '<p>Using CardVault’s prices, what would 1,000 turns like the one above cost on Haiku, and on Opus?</p>',
  hint: '<p>Use <code>cost_usd</code> with 8,168 input and 335 output tokens, then multiply by 1,000. Opus is (4.00, 20.00).</p>',
  answer: '<pre><code>print(1000 * cost_usd("claude-haiku-5-5", 8168, 335))   # about 0.98 dollars\n# Opus: (8168 * 4.00 + 335 * 20.00) / 1_000_000 * 1000  ->  about 39.37 dollars</code></pre><p>The same thousand conversations cost about 40 times more on Opus. Add Opus to the toy’s <code>PRICES</code> to check.</p>',
})}

${interview({
  say: '<p>“Every turn records its tokens and cost in the trace, priced per model. Cost is driven by how many model calls a turn makes and how much context each resends, so we use the smallest model that passes our golden dataset, cap reply length and thinking effort, and cap tool calls at 8. Testing is cheap because every pull request uses a scripted fake model; paid evals run on purpose. On the public stage server each customer gets 30 turns a day, and the key’s workspace has a $10 monthly spend limit as the last line of defence.”</p>',
  qa: [
    ['How would you reduce an agent’s cost?', '<p>Measure first, per turn. Then try a smaller model against the golden dataset, shorten the system prompt and tool descriptions, cap tool calls and output length, and cache what repeats.</p>'],
    ['How do you stop one user running up a huge bill?', '<p>A per-user budget checked before each model call, rate limits, a cap on tool calls per message, and a hard spending limit on the API key as the last line of defence.</p>'],
  ],
})}
`,
};
