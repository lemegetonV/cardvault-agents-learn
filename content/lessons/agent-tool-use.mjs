import { code, sequence, interview, checkYourself } from '../../src/components.mjs';
import { chat, w, predict, doIt } from '../../src/blocks.mjs';

export default {
  minutes: 8,
  lede: 'The last page said the model “asks” for a tool. This page shows what that asking really is: a small, structured message that your code reads, acts on and answers. Once you have seen one, every agent framework becomes easier to read.',
  body: `
<h2>A moment in the chat</h2>
<p>alice asks a harder question. This time the model needs two tools before it can answer. Play it through.</p>
${chat([
  ['you', 'Why was my last payment declined?'],
  ['tool', 'list_wallet_transactions', '{"status": "DECLINED", "limit": 1}', 'Tailspin Air, 9021575 cents, INSUFFICIENT_FUNDS, on card ca4d…0002'],
  ['tool', 'list_cards', '', 'card ca4d…0002 is DEBIT ending 2045, 157928 cents available'],
  ['bot', 'Your payment of $90,215.75 to Tailspin Air was declined because your debit card ending 2045 only had $1,579.28 available.'],
], { play: true, caption: 'The facts come from alice’s real starting data. The model asked for the purchase first, saw only a card id, and then asked for the cards to turn that id into “debit ending 2045”.' })}
${predict('Before any tool ran, how did the model know that a tool called `list_wallet_transactions` exists?', '<p>Your code sent it a list of tools with the question: each tool’s name, a description in plain English and the shape of its input. The model chooses from that list. It cannot invent a tool your code did not offer, and if it names one that does not exist, your code says so.</p>')}

<h2>The four moves</h2>
<p>Every ${w('tool request')} goes through the same four moves. Step through them on alice’s question below.</p>
<ol>
<li><strong>Offer.</strong> With every call, your code sends the chat, the ${w('system prompt')} and the tool list. The first version of CardVault’s assistant, the one this part builds, offers three read-only tools: <code>get_wallet_status</code>, <code>list_cards</code> and <code>list_wallet_transactions</code>. The fourth tool you saw in <a href="/learn/py-functions/">Functions, looked up by name</a>, <code>search_help_articles</code>, arrives later with the help articles.</li>
<li><strong>Ask.</strong> When the model wants data, its reply is a tool request instead of text, and its stop reason says <code>tool_use</code>.</li>
<li><strong>Run.</strong> Your code runs the tool, with whatever checks and permissions it chooses.</li>
<li><strong>Answer back.</strong> Your code sends a ${w('tool result')} and calls the model again.</li>
</ol>
<p>In the step-through, “the bank” means CardVault’s own services, reached through web addresses called APIs (the page <a href="/learn/agent-bank-apis/">What the bank sends back</a> shows them). alice’s ${w('token')} is what proves to the bank who is asking.</p>
${sequence({
  id: 'declined-question',
  label: 'How the assistant answers why a payment was declined',
  actors: [
    { id: 'c', label: 'alice', kind: 'plain' },
    { id: 'a', label: 'the assistant', kind: 'bank' },
    { id: 'm', label: 'Claude', kind: 'mock' },
    { id: 't', label: 'the bank', kind: 'bank' },
  ],
  steps: [
    { from: 'c', to: 'a', label: 'Why was it declined?', note: 'alice sends her question. Her login token travels with it.' },
    { from: 'a', to: 'm', label: 'question + tools', note: '**Offer.** The assistant sends the chat, its standing instructions and its three tools.' },
    { from: 'm', to: 'a', label: 'tool request', kind: 'event', note: '**Ask.** Claude cannot answer yet, so it asks for `list_wallet_transactions` with `status: DECLINED`. Nothing has happened at the bank.' },
    { from: 'a', to: 't', label: 'GET /v1/wallet/transactions', note: '**Run.** The assistant calls the bank with **alice’s own login token**, so only her data can come back.' },
    { from: 't', to: 'a', label: 'her declined purchase', kind: 'reply', note: 'The bank answers exactly as it would answer alice’s app.' },
    { from: 'a', to: 'm', label: 'tool result', note: '**Answer back.** The result is added to the chat and Claude is called again.' },
    { from: 'm', to: 'a', label: 'tool request: list_cards', kind: 'event', note: 'The purchase names a card only by its id, so Claude asks for a second tool, `list_cards`. The assistant runs it and answers back in the same way. (The step-through skips repeating those moves.)' },
    { from: 'm', to: 'a', label: 'text answer', kind: 'reply', note: 'Now Claude has the facts, so it writes a plain answer and its stop reason is `end_turn`.' },
    { from: 'a', to: 'c', label: 'the reply', kind: 'reply', note: 'alice sees the answer. Everything from her message to this reply is one **turn**.' },
  ],
  caption: 'Press Start and step through. Gold is the model asking for a tool.',
})}

<h2>What a tool request looks like</h2>
<p>A model reply is a list of <strong>content blocks</strong>. A normal answer is a <code>text</code> block. A tool request is a <code>tool_use</code> block, and it carries three things your code needs:</p>
${code({ title: 'Example · a tool_use block in a reply from Claude', lang: 'json', src: `
{
  "type": "tool_use",
  "id": "toolu_01A09q90qw90lq917835lq9",
  "name": "list_wallet_transactions",
  "input": {"status": "DECLINED", "limit": 1}
}
` })}
<ul>
<li><code>name</code> says which tool. Your code looks it up in its own list.</li>
<li><code>input</code> holds the arguments, shaped the way the tool’s description asked for.</li>
<li><code>id</code> labels this one request, so the answer can say which request it answers.</li>
</ul>
<p>CardVault’s loop answers each request with a <code>tool_result</code> block that carries the same id. This is the real line that builds it. It sits inside a loop over the model’s requests: <code>call</code> is one request, <code>result</code> is what its tool returned, and <code>.append</code> adds the answer to a list of answers.</p>
${code({ title: 'app/services/agent/agent.py (step 1)', src: `
            results.append(
                {"type": "tool_result", "tool_use_id": call["id"], "content": json.dumps(result)}
            )
` })}
<p><code>json.dumps(result)</code> turns the Python ${w('dictionary')} that came back from the bank into ${w('json')} text, because the model reads text. The matching id matters when the model asks for two tools in one reply: each answer is paired with its question.</p>

${checkYourself([
  {
    q: 'A reply from Claude has stop reason `tool_use` and one `tool_use` block named `list_cards`. What should your code do next?',
    options: ['Show the block to alice', 'Run `list_cards`, then call Claude again with the result', 'Call Claude again straight away', 'End the turn: the model has finished'],
    answer: 1,
    why: '<p>A tool request means “run this, then tell me what came back”. Showing it to alice or ending the turn leaves the question unanswered, and calling Claude again without the result just repeats the request.</p>',
  },
  {
    q: 'Claude asks for two tools in one reply. How does it know which result belongs to which request?',
    options: ['The results come back in alphabetical order', 'Each `tool_result` carries the `tool_use_id` of its request', 'It guesses from the content', 'It cannot; you must ask for one tool at a time'],
    answer: 1,
    why: '<p>Every request has an id, and the loop copies it into the result as <code>tool_use_id</code>. Order is not relied on, and nothing forces one tool at a time.</p>',
  },
])}

${doIt({
  task: '<p>alice asks: “Is my credit card in the wallet?” Using the four moves, write down what travels at each move. Which tool would you expect the model to ask for?</p>',
  hint: '<p>This first version has three tools: <code>get_wallet_status</code>, <code>list_cards</code> and <code>list_wallet_transactions</code>. Which one is about the wallet?</p>',
  answer: '<ol><li><b>Offer:</b> the chat with her question, plus the three tool definitions.</li><li><b>Ask:</b> a <code>tool_use</code> block for <code>get_wallet_status</code>, probably with no input.</li><li><b>Run:</b> the assistant calls the bank’s wallet API with alice’s token.</li><li><b>Answer back:</b> a <code>tool_result</code> with the same id, holding her cards and their wallet status. Then Claude answers in words.</li></ol><p>The model might also ask for <code>list_cards</code> to be sure which card is the credit card. Both are reasonable, which is one reason evaluations accept more than one correct path.</p>',
})}

${interview({
  say: `<p>“With every call I send the model a list of tools. When it needs data it replies with a tool_use block: the tool’s name, its input and an id. My code runs the tool, with the customer’s own login, and sends back a tool_result with the same id. The model then either asks for another tool or answers. The model only ever writes requests; my code decides what actually runs.”</p>`,
  qa: [
    ['What is a stop reason?', '<p>A field on every model reply that says why it stopped writing. <code>end_turn</code> means it finished its answer; <code>tool_use</code> means it is waiting for a tool result. The loop checks for tool_use blocks, because what matters is what the model actually asked for.</p>'],
    ['Why does the tool result need an id?', '<p>A model can ask for several tools in one reply. The id pairs each result with its request, so the model reads the right answer for each question.</p>'],
  ],
})}
`,
};
