import { code, lines, keyIdea, mixUp, testerEye, checkYourself, interview } from '../../src/components.mjs';

export default {
  minutes: 10,
  lede: '“Authorization” means deciding what someone is allowed to do. For an agent there are two someones: the customer, and the model acting for them. CardVault’s answer is simple: the model is never given any power of its own. It can only do what the signed-in customer could do in the bank’s app, and three checks in code make sure of that.',
  youWill: 'You will be able to explain how forwarding the customer’s token limits the agent, read the ownership checks for actions and conversations, and predict the responses to cross-customer attempts.',
  body: `
<h2>Check 1: the tools act as the customer</h2>
<p>Every tool calls the bank’s customer API with the customer’s own login token, the same token their app uses. The bank already refuses to show one customer another’s cards, so the agent inherits that rule for free.</p>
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
` })}
${lines([
  ['token: str', '<p>The token comes from the request alice sent, through the graph’s runtime context. It is never a tool argument, so the model cannot choose or change it.</p>'],
  ['headers={"Authorization": f"Bearer {token}"}', '<p>The standard way to send a login token with an HTTP request. The bank checks it and answers only for that customer.</p>'],
  ['if response.status_code != 200: … return {"error": …}', '<p>A refusal comes back as a small dictionary the model can read (for example <code>{"error": "CARD_NOT_FOUND", "status": 404}</code>), not as a crash. The model can then tell alice it could not find the card.</p>'],
])}
${mixUp('<p>A common design gives the agent a powerful “service account” that can read any customer, and asks the model to only look at the right one. Then a single persuaded model call can leak everything. Forwarding the customer’s token means there is nothing extra to leak: the agent can never see more than the customer.</p>')}

<h2>Check 2: an action is checked before the customer is asked</h2>
<p>When the model proposes an action, <code>run_tools</code> does not run it. It calls <code>describe_action</code>, which looks the card up, with the customer’s token, to build the sentence on the Confirm button.</p>
${code({ title: 'app/services/agent/tools.py', src: `
async def describe_action(name: str, tool_input: dict, token: str) -> dict:
    ...
    expected = [] if name == "opt_out_of_wallet" else ["card_id"]
    if sorted(tool_input) != expected:
        return {"error": "INVALID_TOOL_INPUT", "message": f"Unexpected input for {name}"}
    card = ""
    if "card_id" in tool_input:
        found = await call_bank(CARD_URL, f"/v1/cards/{tool_input['card_id']}", token)
        if "error" in found:
            return found
        card = f"{found['product']} card ending {found['last4']}"
    return {"summary": ACTION_WORDS[name].format(card=card)}
` })}
${lines([
  ['if sorted(tool_input) != expected:', '<p>The model must send exactly the expected inputs: a <code>card_id</code>, or nothing for opting out. Anything else is refused. <code>sorted</code> of a dictionary gives its keys in order.</p>'],
  ['found = await call_bank(CARD_URL, f"/v1/cards/…", token)', '<p>Fetches the card <em>as alice</em>. If it is bob’s card, the bank answers 404, exactly as it would in alice’s app.</p>'],
  ['if "error" in found: return found', '<p>No summary, so no pending action and no Confirm button. alice is never asked to confirm something that would fail or is not hers.</p>'],
])}
<p>Here is that happening, with the fake model scripted to propose removing one of bob’s cards in alice’s chat (real output, local CardVault):</p>
${code({ title: 'POST /v1/chat as alice, then the trace (real output)', lang: 'json', src: `
{
  "reply": "I could not find that card on your account.",
  "pending_action": null
}

{
  "name": "remove_card_from_wallet",
  "type": "tool_call",
  "input": { "card_id": "ca4d0000-b0b0-4000-8000-000000000002" },
  "result": "error CARD_NOT_FOUND",
  "latency_ms": 17
}
` })}

<h2>Check 3: only the owner can continue a conversation</h2>
<p>A conversation id is just a number in a request. If bob learned alice’s id, could he send a message into her chat, or press Confirm on her pending action? Both endpoints first call one small function:</p>
${code({ title: 'app/services/agent/api.py', src: `
async def own_conversation(request: Request, conversation_id: uuid.UUID, customer: Customer):
    async with _db(request).session() as s:
        owner = await s.scalar(
            sa.select(conversations.c.customer_id).where(
                conversations.c.conversation_id == conversation_id
            )
        )
    if owner != customer.customer_id:  # someone else's, or none: the same 404
        raise AppError(404, "CONVERSATION_NOT_FOUND", "Conversation not found")
` })}
${lines([
  ['sa.select(conversations.c.customer_id).where(…)', '<p>Reads who owns this conversation from the <code>conversations</code> table (SQLAlchemy builds the SQL <code>SELECT customer_id FROM conversations WHERE conversation_id = …</code>).</p>'],
  ['if owner != customer.customer_id:', '<p>Compares it with the signed-in customer. If the conversation does not exist, <code>owner</code> is <code>None</code>, which also fails the check.</p>'],
  ['raise AppError(404, …)', '<p>Someone else’s conversation and a missing one get the <em>same</em> answer, so bob cannot even learn whether an id exists.</p>'],
])}
${code({ title: 'POST /v1/chat as bob, with alice’s conversation_id (real output)', lang: 'text', src: `
{"error_code":"CONVERSATION_NOT_FOUND","message":"Conversation not found","correlation_id":"9850e043-…"}
HTTP 404
` })}
${keyIdea('<p>The agent has no permissions of its own. Its tools carry the customer’s token, so the bank enforces whose data it sees; an action is checked as that customer before Confirm is offered; and only the owner can continue or confirm a conversation. None of the three depends on the model.</p>')}

${testerEye('<p>These are classic authorization tests, applied to an agent: two customers, and every attempt to cross over. Script the fake model to name the other customer’s card, send a message and a Confirm with the other customer’s conversation id, and check the 404s and that nothing changed at the bank. They behave the same on every run, so they belong in the normal test suite.</p>')}

${checkYourself([
  {
    q: 'The model asks to remove a card id that belongs to bob, in alice’s chat. What does alice see?',
    options: ['A Confirm button for bob’s card', 'An error page', 'A reply with no pending action, because the card check failed', 'bob’s card is removed'],
    answer: 2,
    why: '<p><code>describe_action</code> looks the card up with alice’s token, gets 404, and returns the error. No summary means no pending action, so no Confirm button. The model reads the error and replies.</p>',
  },
  {
    q: 'bob sends `POST /v1/chat/confirm` with alice’s conversation id. What does he get?',
    options: ['200, and alice’s card is removed', '409 NO_PENDING_ACTION', '404 CONVERSATION_NOT_FOUND', '403 Forbidden'],
    answer: 2,
    why: '<p>The ownership check runs first and answers 404, the same as for an id that does not exist. 409 would leak that the conversation exists and is waiting, and a 403 would confirm it belongs to someone.</p>',
  },
  {
    q: 'Why is the token never a tool argument?',
    options: ['It is too long', 'So the model can never choose or change whose account a tool acts on', 'Tool arguments must be numbers', 'It would cost more tokens'],
    answer: 1,
    why: '<p>Tool arguments are written by the model. Keeping the token out of them means the model can pick a card id, but never the identity the bank sees.</p>',
  },
])}

${interview({
  say: `<p>“The agent has no privileges of its own. Each tool call forwards the signed-in customer’s JWT to the bank’s customer APIs, so the bank’s normal authorization applies. Before an action is offered for confirmation we look the card up as that customer, so another customer’s card fails with a 404 and never reaches a Confirm button. And every chat or confirm request checks conversation ownership, returning the same 404 for someone else’s conversation as for a missing one.”</p>`,
  qa: [
    ['Why return 404 instead of 403 for someone else’s conversation?', '<p>A 403 confirms the resource exists. Returning 404 for both “not yours” and “does not exist” leaks nothing, so ids cannot be probed.</p>'],
    ['What is the risk of giving an agent a service account?', '<p>The agent could then read or change any customer’s data, and only the prompt would keep it on the right one. One successful injection or mistake becomes a data breach. Forwarding the user’s own credentials limits the damage to what that user could do anyway.</p>'],
  ],
})}
`,
};
