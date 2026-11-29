import { code, keyIdea, testerEye, interview, table } from '../../src/components.mjs';

export default {
  minutes: 10,
  lede: 'A tool is how the model asks your code for help. Each one has two halves: a description the model reads to decide when to use it, and a function your code runs when it does. This lesson reads CardVault’s three tools and the rules that keep them safe.',
  youWill: 'You will be able to read and write a tool definition, explain how the model chooses a tool, and say why the customer’s token, not the model, decides whose data comes back.',
  body: `
<h2>The two halves</h2>
<p>The model never sees your Python. It sees only a <strong>definition</strong>: a name, a description in plain English, and the shape of the input as <strong>JSON Schema</strong> (a standard way of describing what a JSON object may contain). When the model asks for a tool, your code looks the name up and runs the matching <strong>function</strong>.</p>
${table(['Half', 'Read by', 'Lives in tools.py as'], [
  ['definition', 'the model, with every call', '`TOOL_DEFINITIONS`, a list of dictionaries'],
  ['function', 'Python, when the model asks', '`get_wallet_status`, `list_cards`, `list_wallet_transactions`'],
])}

<h2>A definition</h2>
${code({ title: 'app/services/agent/tools.py', src: `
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
` })}
<ul>
<li><code>name</code> is what the model writes in its <code>tool_use</code> block, and what your code looks up.</li>
<li><code>description</code> is the most important line. The model decides whether this tool answers the question from the description alone. Saying what comes back (“amount in cents”, “the decline code”) helps it choose this tool for “why was it declined?” and read the result correctly.</li>
<li><code>input_schema</code> lists the inputs. All three are optional here, and <code>enum</code> restricts <code>status</code> to the real values, so the model cannot invent one like <code>"FAILED"</code>.</li>
<li><code>"additionalProperties": False</code> means no other inputs are allowed.</li>
</ul>
<p>Notice what is missing: there is no <code>customer_id</code> input. That is deliberate, and it is the most important design decision in this file.</p>

<h2>The function</h2>
${code({ title: 'app/services/agent/tools.py', src: `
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
...
async def list_wallet_transactions(
    token: str, card_id: str | None = None, status: str | None = None, limit: int = 10
) -> dict:
    params: dict[str, Any] = {"limit": max(1, min(limit, 20))}
    if card_id:
        params["card_id"] = card_id
    if status:
        params["status"] = status
    return await call_bank(WALLET_TXN_URL, "/v1/wallet/transactions", token, params)
` })}
<p><code>call_bank</code> sends a GET request to a bank service with the <strong>customer’s own token</strong> in the <code>Authorization</code> header, exactly as the CardVault web app does. The bank service reads the customer from the token and returns only their data. So even if the model asked for bob’s card while chatting with alice, the bank would answer as alice: “card not found”.</p>
<p><code>list_wallet_transactions</code> turns the model’s inputs into query parameters. <code>max(1, min(limit, 20))</code> clamps the limit between 1 and 20 whatever the model sends, so one tool call cannot pull a huge page into the conversation (and the bill).</p>
${keyIdea('<p>The model chooses <em>which</em> tool and <em>what filters</em>. It never chooses <em>whose</em> data: that comes from the customer’s token, which the model never sees.</p>')}

<h2>When something goes wrong</h2>
<p>Look at the error branch of <code>call_bank</code> again. A failed bank call does not raise an exception; it returns a small dictionary such as <code>{"error": "CARD_NOT_FOUND", "status": 404}</code>. The same happens for a tool name that does not exist, or input the function does not accept:</p>
${code({ title: 'app/services/agent/tools.py', src: `
async def run_tool(name: str, tool_input: dict, token: str) -> dict:
    """Run the tool the model asked for. An unknown tool or bad input is an error result,
    not an exception, so the model can read it and recover."""
    function = TOOL_FUNCTIONS.get(name)
    if function is None:
        return {"error": "UNKNOWN_TOOL", "message": f"There is no tool called {name}"}
    try:
        return await function(token, **tool_input)
    except TypeError:
        return {"error": "INVALID_TOOL_INPUT", "message": f"Unexpected input for {name}"}
` })}
<p><code>TOOL_FUNCTIONS</code> is a dictionary from tool name to function. <code>function(token, **tool_input)</code> calls it with the model’s inputs as keyword arguments: <code>**</code> unpacks a dictionary like <code>{"status": "DECLINED"}</code> into <code>status="DECLINED"</code>. Returning errors as data means the model reads “there is no such card” and can tell the customer, instead of the whole chat failing with a 500.</p>

${testerEye('<p>Tools are the easiest part of an agent to test, because they are ordinary code. Good cases: each tool returns the signed-in customer’s data only; a tool given another customer’s card id gets “not found”; a limit of 500 is clamped to 20; an unknown tool name becomes an error result, not a crash. None of these need a model.</p>')}

${interview({
  say: `<p>“Each tool has a definition the model reads, a name, a description and a JSON Schema for its input, and a function my code runs. The description is what the model chooses by, so I write it to say what comes back. The functions call the bank’s existing APIs with the customer’s own token, so the model never picks whose data it gets. Inputs are constrained by the schema and clamped in code, and failures come back as data so the model can recover.”</p>`,
  qa: [
    ['How does the model decide which tool to use?', '<p>From the tool names and descriptions sent with every call, matched against the question. Vague or overlapping descriptions cause wrong choices, which is why tool selection is one of the first things an evaluation measures.</p>'],
    ['Why not let the model pass a customer_id?', '<p>Because then the model decides whose data to read, and a prompt injection or a plain mistake could make it read another customer’s. Taking the customer from the token makes that impossible by design, which you can test without the model at all.</p>'],
    ['Why return errors to the model instead of raising them?', '<p>A raised error ends the turn with a server error and the customer gets nothing. An error result lets the model explain it (“I can’t find that card”) or try another way. The trace still records the error, so tests can see it.</p>'],
  ],
})}
`,
};
