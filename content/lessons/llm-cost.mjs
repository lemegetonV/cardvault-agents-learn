import { table, keyIdea, testerEye, interview, checkYourself } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, w, predict, doIt } from '../../src/blocks.mjs';
import { costMultiply } from '../diagrams/agents.mjs';

export default {
  minutes: 8,
  lede: 'A single call to Claude costs a small fraction of a cent. That makes cost easy to ignore, until an agent makes several calls per question and an evaluation runs every case three times. This page shows how pricing works and how CardVault counts the cost of every turn.',
  body: `
<h2>A moment in the chat</h2>
<p>alice asks one question. Press <b>Next message</b> and count how many times the assistant has to call Claude before she gets her answer.</p>
${chat([
  ['you', 'Why was my last payment declined?'],
  ['tool', 'list_wallet_transactions', '{"status": "DECLINED", "limit": 1}', 'Tailspin Air, 9021575 cents, INSUFFICIENT_FUNDS, on card ca4d…0002'],
  ['tool', 'list_cards', '', 'card ca4d…0002 is DEBIT ending 2045, 157928 cents available'],
  ['bot', 'Your payment of $90,215.75 to Tailspin Air was declined because your debit card ending 2045 only had $1,579.28 available.'],
  ['note', 'One question, three calls to Claude: one before each tool, and one more to write the reply.'],
], { play: true, caption: 'Each tool adds another call to Claude, and each call resends the growing chat.' })}

<h2>The idea in one picture</h2>
<p>Claude is priced per million ${w('model tokens', 'tokens')}, and on each of these models an output token costs five times as much as an input token:</p>
${table(['Model', 'Input, per million tokens', 'Output, per million tokens'], [
  ['`claude-opus-5-5`', '$4.00', '$20.00'],
  ['`claude-sonnet-5-5`', '$2.00', '$10.00'],
  ['`claude-haiku-5-5` (CardVault’s default), prompts up to 100K tokens', '$0.10', '$0.50'],
  ['`claude-haiku-5-5`, prompts over 100K tokens', '$0.50', '$2.50'],
])}
<p>Work through one call that sends 2,000 tokens and gets 150 back (a rough average for one support turn; real calls vary). On <code>claude-haiku-5-5</code>: 2,000 × $0.10 / 1,000,000 + 150 × $0.50 / 1,000,000 = $0.0002 + $0.000075 = <strong>$0.000275</strong>. On <code>claude-opus-5-5</code> the same call is $0.008 + $0.003 = <strong>$0.011</strong>, forty times more.</p>
<p>Now step through what happens in an evaluation, where every number gets multiplied. Press <b>Start</b>.</p>
${walk({
  id: 'cost-multiply',
  svg: costMultiply(),
  steps: [
    { title: 'One call', note: '2,000 tokens in and 150 out cost **$0.000275** on Haiku, or **$0.011** on Opus.' },
    { title: 'One turn', note: 'alice’s question took 3 calls. A question that needs three tools takes 4, so the sum allows **4 calls** per turn.' },
    { title: 'Repeated runs', note: 'A model can answer differently each time, so an evaluation runs each case **3 times** and measures a pass rate.' },
    { title: 'The whole set', note: 'CardVault’s golden set has **13 cases**, so that is 156 calls: **$0.0429** on Haiku, but **$1.716** on Opus, for one evaluation run.' },
  ],
})}

<h2>Try it small</h2>
<p>This program uses CardVault’s prices to work out one call on each model, then a 156-call evaluation on Haiku. Some small details: <code>for model in PRICES</code> walks over the dictionary’s keys, the model names; <code>1_000_000</code> uses underscores only to make one million easy to read; <code>:18</code> pads a name to 18 characters so the columns line up, and <code>:.6f</code> prints a number with six decimal places; <code>\\n</code> inside text starts a new line. Press <b>Run</b>.</p>
${runPy({
  file: 'toy_cost.py',
  output: `One call (2,000 in, 150 out):
  claude-opus-5-5    $0.011000
  claude-sonnet-5-5  $0.005500
  claude-haiku-5-5   $0.000275
  fake               $0.000000

Eval run (156 calls on claude-haiku-5-5): $0.0429`,
  task: '<p>Press <b>Change the code</b>. Replace <code>"claude-haiku-5-5"</code> with <code>"claude-opus-5-5"</code> in the <code>haiku_eval</code> line and press <b>Run</b>. How much does the same evaluation cost on Opus? (The label in the last line still says Haiku, because it is fixed text.)</p>',
})}
${predict('A prompt to `claude-haiku-5-5` grows past 100,000 input tokens. What happens to its prices?', '<p>Both rise fivefold: from $0.10 in and $0.50 out to $0.50 in and $2.50 out, per million tokens. Short prompts and small tool results save money twice: fewer tokens, and the lower price.</p>')}

<h2>See it in CardVault</h2>
<p>CardVault keeps the same price table in <code>llm.py</code> and works out the cost of every ${w('turn')} for its ${w('trace')}. Click a number, or press <b>Next</b>.</p>
${codeWalk({
  title: 'app/services/agent/llm.py (step 1)',
  src: `
# US dollars per million tokens (input, output), for the cost shown in each trace.
# (Haiku's price is for prompts up to 100K tokens; support chats stay far below that.)
PRICES = {
    "claude-opus-5-5": (4.00, 20.00),
    "claude-sonnet-5-5": (2.00, 10.00),
    "claude-haiku-5-5": (0.10, 0.50),
    "fake": (0.0, 0.0),
}
...
def cost_usd(model: str, input_tokens: int, output_tokens: int) -> float:
    input_price, output_price = PRICES.get(model, (0.0, 0.0))
    return round((input_tokens * input_price + output_tokens * output_price) / 1_000_000, 6)
`,
  notes: [
    ['PRICES = {', '<p>A dictionary from each model name to a <strong>tuple</strong>, a fixed pair of values: the input price and the output price, in US dollars per million tokens.</p>'],
    ['"claude-haiku-5-5": (0.10, 0.50),', '<p>Haiku’s price for prompts up to 100K tokens. The comment above explains why that is enough: support chats stay far below it.</p>'],
    ['"fake": (0.0, 0.0),', '<p>The ' + w('fake model') + ' costs nothing, so the automated tests can run on every pull request for free.</p>'],
    ['input_price, output_price = PRICES.get(', '<p><code>.get</code> with a default avoids a crash on an unknown model name. The two names on the left <strong>unpack</strong> the pair: the first value goes to <code>input_price</code>, the second to <code>output_price</code>.</p>'],
    ['return round(', '<p>Tokens times price, divided by one million, rounded to six decimal places so fractions of a cent stay readable.</p>'],
  ],
})}
${keyIdea('<p>Tiny costs multiply: calls per turn, times runs per case, times cases. That is why CardVault uses <code>claude-haiku-5-5</code> by default and runs its code tests on a free fake model.</p>')}
${testerEye('<p>Treat cost like response time in a performance test. Record tokens and dollars in every trace, set a budget, and watch for a prompt or tool change that quietly doubles the bill.</p>')}

${checkYourself([
  {
    q: 'On the three models in the table, how does the price of an output token compare with an input token?',
    options: ['They cost the same', 'Output costs five times as much', 'Input costs five times as much', 'Output is free under 100K tokens'],
    answer: 1,
    why: '<p>Opus is $4 and $20, Sonnet $2 and $10, Haiku $0.10 and $0.50 (or $0.50 and $2.50 beyond 100K). Output costs five times as much every time; it is never cheaper, equal or free.</p>',
  },
  {
    q: 'An evaluation has 13 cases, runs each one 3 times, and each turn makes 4 calls. Why 156 calls?',
    options: [
      'Each tool call adds a fixed fee',
      'Repeated runs and several calls per turn multiply: 13 × 3 × 4',
      'Claude charges once per message in the history',
      'The fake model doubles every call',
    ],
    answer: 1,
    why: '<p>The three numbers multiply. There is no fixed fee per tool, Claude charges by tokens rather than by message, and the fake model costs nothing.</p>',
  },
  {
    q: 'What does `cost_usd` return for a model name that is not in `PRICES`?',
    options: ['It raises a `KeyError`', '`0.0`, because `.get` falls back to `(0.0, 0.0)`', 'The Opus price', 'It asks Anthropic for the price'],
    answer: 1,
    why: '<p><code>PRICES.get(model, (0.0, 0.0))</code> returns the default pair instead of raising a <code>KeyError</code>. It never guesses a price or makes a network call.</p>',
  },
])}

${doIt({
  task: '<p>Work out by hand what one call of 10,000 input tokens and 500 output tokens costs on <code>claude-sonnet-5-5</code>. Then check your answer by changing one line of the toy.</p>',
  hint: '<p>Calculate <code>(10000 * 2 + 500 * 10) / 1_000_000</code>, or change <code>cost_usd(model, 2000, 150)</code> in the loop to <code>cost_usd(model, 10000, 500)</code>.</p>',
  answer: '<p>Input: 10,000 × $2 / 1,000,000 = $0.02. Output: 500 × $10 / 1,000,000 = $0.005. Total: <strong>$0.025</strong>, two and a half cents. On <code>claude-haiku-5-5</code> the same call costs $0.00125, twenty times less.</p>',
})}

${interview({
  say: '<p>“Model cost is per million tokens, with output costing five times as much as input on these models. One call looks tiny, but an agent makes several calls per turn, resends the growing history each time, and an evaluation repeats every case. So I default to a small model, run code tests on a free fake model, and track tokens and cost per turn in every trace.”</p>',
  qa: [
    ['Why does CardVault default to claude-haiku-5-5?', '<p>A support chat with a few simple tools rarely needs a bigger model, and Haiku 5.5 is forty times cheaper than Opus 5.5 for prompts up to 100K tokens. One setting switches models, so you can compare quality against cost in an evaluation.</p>'],
    ['How can a change to a tool result quietly raise the bill?', '<p>The API is stateless, so every tool result is added to the chat and sent again as input on every later call in that conversation. A large, unfiltered result multiplies input tokens quickly.</p>'],
  ],
})}
`,
};
