import { code, table, keyIdea, mixUp, interview, checkYourself } from '../../src/components.mjs';
import { codeWalk, w, predict, doIt } from '../../src/blocks.mjs';

export default {
  minutes: 8,
  lede: 'When the assistant runs a tool, the answer comes from the bank, in the bank’s own format. The model has to read that raw answer and turn it into a sentence for alice. This page shows what the bank really sends, and what happens when something goes wrong.',
  body: `
<h2>Nothing new was built in the bank</h2>
<p>Each of the first version’s three read-only tools is a thin wrapper around one CardVault customer ${w('api')}: the very one alice’s app calls to draw the matching screen. So the assistant sees exactly what alice could see in the app, and nothing more.</p>
${table(['Tool', 'Calls', 'Same data as the app’s'], [
  ['`get_wallet_status`', '`GET /v1/wallet`', 'Wallet screen: is alice in the wallet, and the wallet status of each card'],
  ['`list_cards`', '`GET /v1/cards?limit=100`', 'Cards screen: product, last 4 digits, status, limit and amount available'],
  ['`list_wallet_transactions`', '`GET /v1/wallet/transactions`', 'Purchases screen: merchant, amount, status, decline code'],
])}

<h2>A real answer from the bank</h2>
<p>Here is what the tool really received for alice’s “Why was my last payment declined?”, when the model asked for <code>{"status": "DECLINED", "limit": 1}</code>. This is copied from a local CardVault, shortened where you see <code>...</code>.</p>
${code({ title: 'GET /v1/wallet/transactions?status=DECLINED&limit=1 (as alice, real response, shortened)', lang: 'json', src: `
{
  "items": [
    {
      "txn_id": "7a000000-0000-4000-8000-000000000048",
      "card_id": "ca4d0000-a11c-4000-8000-000000000002",
      "merchant_name": "Tailspin Air",
      "status": "DECLINED",
      "decline_code": "INSUFFICIENT_FUNDS",
      "amount": 9021575,
      "currency": "USD",
      "occurred_at": "2026-11-18T22:56:45.261494Z",
      ...
    }
  ],
  "next_cursor": "eyJ0IjogIjIwMjYtMTEtMTh…"
}
` })}
${predict('The bank says `"amount": 9021575`. How much did alice try to spend?', '<p>$90,215.75. Money in CardVault is always a whole number of <strong>cents</strong>, so the model must divide by 100. The tool’s description says “amount in cents” for exactly this reason. A model that reported “$9,021,575” would be wrong by a factor of 100, and an evaluation would catch it.</p>')}
<p>Two more things the model has to cope with:</p>
<ul>
<li><strong>The card is an id, not a name.</strong> To say “your debit card ending 2045”, the model needs a second tool, <code>list_cards</code>, to match <code>card_id</code> to a card. That is why the real model made two tool calls for this question.</li>
<li><strong><code>next_cursor</code></strong> means more pages exist. The model asked for one purchase, so it can ignore it.</li>
</ul>
<p>And the matching card from <code>list_cards</code>, one of alice’s four:</p>
${code({ title: 'GET /v1/cards?limit=100 (as alice, real response, one of 4 cards)', lang: 'json', src: `
{
  "card_id": "ca4d0000-a11c-4000-8000-000000000002",
  "product": "DEBIT",
  "last4": "2045",
  "status": "ACTIVE",
  "limit": 250000,
  "available": 157928,
  "currency": "USD"
}
` })}
<p>Now every number in the answer can be traced: a $90,215.75 purchase, only $1,579.28 available, debit card ending 2045. Being able to trace every fact in a reply back to a tool result is what evaluations later call <strong>faithfulness</strong>.</p>

<h2>When something goes wrong</h2>
<p>Banks fail, inputs are wrong, models make things up. CardVault’s rule is simple: <strong>a failure comes back as data, never as a crash</strong>. You saw this in the toy on the last page. Here is the real version, in the helper every tool uses to call the bank:</p>
${codeWalk({
  title: 'app/services/agent/tools.py (step 1)',
  src: `
async def call_bank(base_url: str, path: str, token: str, params: dict | None = None) -> dict:
    """GET a bank customer API as the customer. Errors come back as data for the model."""
    async with http_client.client(base_url) as client:
        response = await client.get(
            path, params=params, headers={"Authorization": f"Bearer {token}"}
        )
    if response.status_code != 200:
        body = response.json() if response.content else {}
        return {"error": body.get("error_code", "BANK_API_ERROR"), "status": response.status_code}
    return response.json()
`,
  notes: [
    ['async def call_bank(', '<p>The one place every tool talks to the bank. It takes the service’s address, the API path, alice’s token and any filters.</p>'],
    ['async with http_client.client(base_url) as client:', '<p>Opens a connection to the bank service for the indented lines below, and closes it when they finish, even if something fails.</p>'],
    ['headers={"Authorization": f"Bearer {token}"}', '<p>A header is a labelled extra line sent with a web request. The login travels in the <code>Authorization</code> header, after the word <code>Bearer</code>. <code>f"Bearer {token}"</code> is an <strong>f-string</strong>: the <code>{token}</code> part is replaced by the token’s value.</p>'],
    ['if response.status_code != 200:', '<p>Every web response has a status number; 200 means OK. <code>!=</code> means “is not equal to”, so this catches every failure. The next line, <code>x if condition else y</code>, is a one-line <code>if</code>: read the error body if there is one, otherwise use an empty dictionary.</p>'],
    ['return {"error":', '<p>The failure becomes a small dictionary: the bank’s own error code (or <code>BANK_API_ERROR</code> if it gave none) and the HTTP status. The model reads this like any other result.</p>'],
    ['return response.json()', '<p>On success, the bank’s JSON goes back unchanged. The model sees exactly what the app would.</p>'],
  ],
})}
<p>The model can be wrong too: it may name a tool that does not exist, or send an input the function does not accept. <code>run_tool</code> catches both, the same way as the toy:</p>
${code({ title: 'app/services/agent/tools.py (step 1)', src: `
async def run_tool(name: str, tool_input: dict, token: str) -> dict:
...
    function = TOOL_FUNCTIONS.get(name)
    if function is None:
        return {"error": "UNKNOWN_TOOL", "message": f"There is no tool called {name}"}
    try:
        return await function(token, **tool_input)
    except TypeError:
        return {"error": "INVALID_TOOL_INPUT", "message": f"Unexpected input for {name}"}
` })}
<p><code>**tool_input</code> unpacks the model’s input dictionary into named arguments, so <code>{"status": "DECLINED"}</code> becomes <code>status="DECLINED"</code>. An input the function does not have raises Python’s <code>TypeError</code>, and <code>except</code> turns it into an error result.</p>
${keyIdea('<p>Errors as data keep the turn alive. If a tool raised an exception instead, the whole chat would fail with a server error and alice would get nothing. As data, the model can explain the problem or try another way, and the ' + w('trace') + ' still records it.</p>')}
${mixUp('<p>“The model will see the error, so it must have failed.” Not quite: the turn still succeeds. The model reads <code>UNKNOWN_TOOL</code>, usually picks a real tool next, and alice gets a normal reply. A tester checks the trace to see the error happened, because the reply alone may not show it.</p>')}

${checkYourself([
  {
    q: 'The bank returns a card with `"available": 52050`. What should the assistant tell alice she can spend?',
    options: ['$52,050', '$520.50', '$5,205.00', '$52.05'],
    answer: 1,
    why: '<p>Amounts are in cents, so 52050 cents is $520.50. The other answers divide by the wrong amount or not at all.</p>',
  },
  {
    q: 'The wallet API is down and answers with status 503 (“service unavailable”). What does the model receive from `call_bank`?',
    options: ['Nothing: the chat crashes', 'A dictionary with `"error"` and `"status": 503`', 'The last good answer', 'An empty list'],
    answer: 1,
    why: '<p>Any status other than 200 becomes <code>{"error": ..., "status": 503}</code>. Nothing is cached and nothing crashes, so the model can tell alice the wallet is unavailable right now.</p>',
  },
])}

${doIt({
  task: '<p>The model asks for <code>list_wallet_transactions</code> with <code>{"status": "DECLINED", "max": 1}</code> (it wrote <code>max</code> instead of <code>limit</code>). Follow the code and write down exactly what the tool returns.</p>',
  hint: '<p>Look at the parameters <code>list_wallet_transactions</code> accepts, then at the <code>except</code> line in <code>run_tool</code>.</p>',
  answer: '<p><code>{"error": "INVALID_TOOL_INPUT", "message": "Unexpected input for list_wallet_transactions"}</code>. The function has no parameter called <code>max</code>, so <code>**tool_input</code> raises a <code>TypeError</code>, and <code>run_tool</code> turns it into an error result. The schema’s <code>"additionalProperties": False</code> tells the model not to do this, but the code does not rely on it.</p>',
})}

${interview({
  say: `<p>“The tools call the bank’s existing customer APIs, the same ones the app uses, with the customer’s own token. The model gets the raw JSON, so the tool descriptions say things like ‘amount in cents’ to help it read it. Every failure, a bank error, an unknown tool or a bad input, comes back to the model as a small error dictionary rather than an exception, so the turn survives and the trace records what went wrong.”</p>`,
  qa: [
    ['Why reuse the app’s APIs instead of giving the agent its own database access?', '<p>The APIs already enforce who can see what, from the login token. Reusing them means the agent can never see more than the customer could in the app, and there is no second set of rules to keep in step.</p>'],
    ['How would you test the error paths?', '<p>Without a model: call the tool functions directly with a bad input, an unknown name and a stand-in bank that returns 503, and assert the error dictionaries. With the fake model (a stand-in for Claude, two pages on): script a request for a tool that does not exist and check the trace shows <code>UNKNOWN_TOOL</code>.</p>'],
  ],
})}
`,
};
