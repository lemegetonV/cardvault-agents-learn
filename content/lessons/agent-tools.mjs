import { keyIdea, testerEye, interview, checkYourself } from '../../src/components.mjs';
import { walk, runPy, codeWalk, w, predict, doIt } from '../../src/blocks.mjs';
import { toolHalves } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'You have seen the model ask for a tool by name. But what is a tool, in code? Every tool has two halves that live in different worlds: a description the model reads, and a Python function the model never sees. Getting both halves right is most of the craft of building an agent.',
  body: `
<h2>The idea in one picture</h2>
${walk({
  id: 'tool-halves',
  svg: toolHalves(),
  steps: [
    { title: 'The definition', note: 'A **name**, a **description** in plain English, and the **shape of the input**. This is all the model ever sees of a tool. It chooses tools by reading these.' },
    { title: 'The function', note: 'Ordinary Python that your code runs when the model asks. In CardVault, each function calls one of the bank’s APIs.' },
    { title: 'The name joins them', note: 'When a tool request arrives, your code looks up its `name` and runs the matching function. Nothing else connects the two halves.' },
  ],
})}

<h2>Try it small</h2>
<p>Here are both halves of one tool, and four requests a model might send. Three of them are mistakes. Two things to know before you run it: the definition’s <code>enum</code> lists the only values allowed for an input, and this toy keeps money in cents, like the real bank (<code>125000</code> is $1,250.00). <code>run_tool</code> turns every mistake into a small error dictionary; <a href="/learn/agent-bank-apis/">What the bank sends back</a> shows how.</p>
${runPy({
  file: 'toy_tools.py',
  output: `{'card': 'credit', 'available': 125000}
{'error': 'CARD_NOT_FOUND'}
{'error': 'UNKNOWN_TOOL'}
{'error': 'INVALID_TOOL_INPUT'}`,
  task: '<p>Give the customer a savings account: add <code>"savings": 52000</code> to <code>balances</code> and run it again. Which line changes? The definition still lists only credit and debit. What would that mean for a real model?</p>',
})}
${predict('After you add savings, would a real model ever ask for `{"card": "savings"}`?', '<p>Probably not. The definition’s <code>enum</code> says the card can only be <code>"credit"</code> or <code>"debit"</code>, and the model chooses from what the definition says. The function would now handle savings, but the model has no way to know. Both halves must change together.</p>')}
<p>Notice the last three lines. A wrong card, a tool that does not exist and an input the function does not accept all come back as small dictionaries with an <code>"error"</code> key. Nothing crashes. The model can read the error and tell alice, or try again another way.</p>

<h2>See it in CardVault</h2>
<p>The first version of CardVault’s assistant has three read-only tools (the code labelled “step 1” below is that version). This is the definition of the one that answered alice’s question about her declined payment. It is one Python ${w('dictionary')} with dictionaries inside it, the same shape as ${w('json')}.</p>
${codeWalk({
  title: 'app/services/agent/tools.py (step 1)',
  src: `
    {
        "name": "list_wallet_transactions",
        "description": (
            "List the customer's wallet purchases, newest first: merchant, amount in cents, "
            "status and, for a declined purchase, the decline code. Optionally only one card "
            "or one status."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "card_id": {"type": "string", "description": "Only this card's purchases"},
                "status": {
                    "type": "string",
                    "enum": TRANSACTION_STATUSES,
                    "description": "Only purchases with this status",
                },
                "limit": {
                    "type": "integer",
                    "minimum": 1,
                    "maximum": 20,
                    "description": "How many purchases to return (default 10)",
                },
            },
            "additionalProperties": False,
        },
    },
`,
  notes: [
    ['"name":', '<p>What the model writes in its tool request, and what your code looks up.</p>'],
    ['"description":', '<p>The most important line. The model decides from this alone whether the tool fits the question. Saying what comes back (“amount in cents”, “the decline code”) helps it pick this tool for “why was it declined?” and read the result correctly. Text in round brackets over several lines is joined into one string.</p>'],
    ['"input_schema":', '<p>The shape of the input, written as ' + w('schema') + '. All three inputs here are optional.</p>'],
    ['"enum": TRANSACTION_STATUSES', '<p><code>enum</code> limits <code>status</code> to a fixed list. <code>TRANSACTION_STATUSES</code> is that list, written earlier in the file with the bank’s real statuses, so the model cannot invent one like <code>"FAILED"</code>.</p>'],
    ['"maximum": 20', '<p>At most 20 purchases per call. The function enforces the same limit in code, in case a model ignores it.</p>'],
    ['"additionalProperties": False', '<p>No other inputs are allowed. Python writes <code>False</code> where JSON writes <code>false</code>.</p>'],
  ],
})}
<p>One input is missing on purpose: there is no <code>customer_id</code>.</p>

<h2>Whose data comes back</h2>
<p>The function half answers that. Every CardVault tool calls the bank through one small helper, and the helper always sends the customer’s own ${w('token')}, exactly as alice’s app does:</p>
${codeWalk({
  title: 'app/services/agent/tools.py (step 1)',
  src: `
async def list_wallet_transactions(
    token: str, card_id: str | None = None, status: str | None = None, limit: int = 10
) -> dict:
    params: dict[str, Any] = {"limit": max(1, min(limit, 20))}
    if card_id:
        params["card_id"] = card_id
    if status:
        params["status"] = status
    return await call_bank(WALLET_TXN_URL, "/v1/wallet/transactions", token, params)
`,
  notes: [
    ['token: str', '<p>The first input is alice’s login token. It comes from her request to the assistant, never from the model. <code>card_id: str | None = None</code> means “text, or nothing, and nothing if left out”.</p>'],
    ['max(1, min(limit, 20))', '<p><code>dict[str, Any]</code> is a type hint: a dictionary with text keys and values of any type. The line clamps the limit between 1 and 20 whatever the model sends, so one call cannot pull a huge page into the chat (and the bill).</p>'],
    ['if card_id:', '<p>Adds a filter only when the model gave one. An empty value counts as false, so a missing filter is simply left out.</p>'],
    ['return await call_bank(', '<p>Calls the bank’s purchases API with alice’s token. The bank reads who she is from the token and returns only her purchases. <code>WALLET_TXN_URL</code> is the purchases service’s address. <code>await</code> waits for the answer; the Python pages explain it.</p>'],
  ],
})}
${keyIdea('<p>The model chooses <em>which</em> tool and <em>what filters</em>. It never chooses <em>whose</em> data. That comes from the customer’s token, which the model never sees.</p>')}
${testerEye('<p>Tools are the easiest part of an agent to test, because they are plain code. Good cases: each tool returns only the signed-in customer’s data; a limit of 500 becomes 20; an unknown tool name becomes an error result, not a crash. None of these needs a model.</p>')}

${checkYourself([
  {
    q: 'The model keeps choosing the wrong tool for “why was my payment declined?”. Which half do you change first?',
    options: ['The function', 'The definition’s description', 'The bank’s API', 'The customer’s token'],
    answer: 1,
    why: '<p>The model chooses tools from their names and descriptions alone. It never sees the function, the API or the token, so changing those cannot change its choice.</p>',
  },
  {
    q: 'Why does `list_wallet_transactions` have no `customer_id` input?',
    options: ['To keep the schema short', 'So the model can never choose whose data to read', 'Because the bank has no customer ids', 'It is an oversight'],
    answer: 1,
    why: '<p>With a <code>customer_id</code> input, a mistake or a trick in the chat could make the model ask for someone else’s purchases. Taking the customer from the token makes that impossible by design.</p>',
  },
])}

${doIt({
  task: '<p>Write the definition half of a new tool, <code>get_card_limit</code>, that returns one card’s credit limit. Give it a name, a description and an <code>input_schema</code> with one required input, <code>card_id</code>. Do not add a customer input.</p>',
  hint: '<p>Copy the shape of <code>DEFINITION</code> in the toy above, and add the <code>"additionalProperties": False</code> line from CardVault’s definition. Say in the description what comes back and in what unit.</p>',
  answer: '<pre><code>{\n    "name": "get_card_limit",\n    "description": "The credit limit of one of the customer\'s cards, in cents.",\n    "input_schema": {\n        "type": "object",\n        "properties": {"card_id": {"type": "string", "description": "The card to look up"}},\n        "required": ["card_id"],\n        "additionalProperties": False,\n    },\n}</code></pre><p>The description says what comes back (a limit) and its unit (cents), so the model can choose this tool and read its answer. The function half would call the bank with the customer’s token, like every other tool.</p>',
})}

${interview({
  say: `<p>“Each tool has two halves: a definition the model reads, which is a name, a description and a JSON Schema for the input, and a function my code runs. The model chooses by the description, so I write it to say what comes back. The functions call the bank’s existing APIs with the customer’s own token, so the model never picks whose data it gets. Inputs are limited by the schema and again in code, and failures come back as data so the model can recover.”</p>`,
  qa: [
    ['How does the model decide which tool to use?', '<p>From the tool names and descriptions sent with every call, matched against the question. Vague or overlapping descriptions cause wrong choices, which is why tool choice is one of the first things an evaluation measures.</p>'],
    ['Why not let the model pass a customer_id?', '<p>Then the model would decide whose data to read, and a trick hidden in the chat, or a plain mistake, could make it read another customer’s. Taking the customer from the token makes that impossible, and you can test it without a model.</p>'],
  ],
})}
`,
};
