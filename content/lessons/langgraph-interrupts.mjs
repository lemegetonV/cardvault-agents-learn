import { code, sequence, keyIdea, testerEye, interview, table, lines, pyNote } from '../../src/components.mjs';

export default {
  minutes: 12,
  lede: 'This is the feature that brought LangGraph in: the assistant proposes an action, the graph stops, the customer sees a Confirm button, and only their answer lets the action run. This lesson follows one card removal end to end, through the code and through real responses from a local CardVault running Claude.',
  youWill: 'You will be able to explain how interrupt() and Command(resume=...) pause and resume a graph, list the checks that run before a customer is asked to confirm, and say how CardVault makes a confirmed action happen at most once.',
  body: `
<h2>The whole flow</h2>
${sequence({
  id: 'confirm-flow',
  label: 'Removing a card from the wallet, with Confirm',
  actors: [
    { id: 'c', label: 'Customer', kind: 'plain' },
    { id: 'a', label: 'agent-service', kind: 'bank' },
    { id: 'm', label: 'Claude', kind: 'plain' },
    { id: 'b', label: 'Bank APIs', kind: 'bank' },
  ],
  steps: [
    { from: 'c', to: 'a', label: 'remove my credit card', note: '`POST /v1/chat`. A normal message: nothing says an action is coming.' },
    { from: 'm', to: 'a', label: 'tool_use: list_cards', kind: 'event', note: 'Claude first looks up the customer’s cards to find which one is the credit card.' },
    { from: 'm', to: 'a', label: 'tool_use: remove_card…', kind: 'event', note: 'Then it asks for the **action** tool with that `card_id`. In step 1 a tool request was simply run; an action is not.' },
    { from: 'a', to: 'b', label: 'GET /v1/cards/{id}', note: 'agent-service checks the card exists and belongs to this customer (with their token), and reads its product and last 4 to describe it.' },
    { from: 'a', to: 'c', label: 'pending_action', kind: 'reply', note: 'The graph stops at `interrupt()` and is saved. The response says “Please confirm: Remove your CREDIT card ending …” and carries `pending_action`. **Nothing has changed at the bank.**' },
    { from: 'c', to: 'a', label: 'confirm: true', note: 'A new request, `POST /v1/chat/confirm`. agent-service resumes the saved graph with the answer.' },
    { from: 'a', to: 'b', label: 'DELETE + Idempotency-Key', note: 'Only now does the action run, as the customer, with the tool call id as its idempotency key.' },
    { from: 'm', to: 'a', label: 'text answer', kind: 'reply', note: 'Claude gets the result and tells the customer what happened.' },
  ],
  caption: 'Press Start and step through. Steps 1 to 5 are one request; steps 6 to 8 are the second.',
})}

<h2>The action tools</h2>
<p>Step 2 adds three tools that change something. Their definitions look like the read-only ones; the difference is entirely in how the graph treats them.</p>
${table(['Tool', 'Bank call', 'What the customer confirms'], [
  ['`remove_card_from_wallet`', '`DELETE /v1/wallet/cards/{card_id}`', 'Remove your CREDIT card ending 3258 from the wallet'],
  ['`opt_out_of_wallet`', '`POST /v1/wallet/opt-out`', 'Opt out of the wallet (every card is removed from it)'],
  ['`report_card_lost`', '`POST /v1/cards/{card_id}/report-lost`', 'Report your DEBIT card ending 2045 lost (it is blocked at once)'],
])}

<h2>Before asking: check and describe</h2>
<p>When the model proposes an action, <code>run_tools</code> does not run it. It calls <code>describe_action</code>:</p>
${code({ title: 'app/services/agent/tools.py', src: `
async def describe_action(name: str, tool_input: dict, token: str) -> dict:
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
  ['expected = [] if name == "opt_out_of_wallet" else ["card_id"]', '<p>Opting out takes no input; the other two need exactly a <code>card_id</code>.</p>'],
  ['if sorted(tool_input) != expected:', '<p><code>sorted</code> on a dictionary gives its keys as a sorted list. Any missing or extra input is refused.</p>'],
  ['await call_bank(CARD_URL, f"/v1/cards/{…}", token)', '<p>Fetches the card <strong>as the customer</strong>. Another customer’s card comes back as an error, so the customer is never asked to confirm something that would fail or that is not theirs.</p>'],
  ['card = f"{found[\'product\']} card ending {found[\'last4\']}"', '<p>Builds “CREDIT card ending 3258” from the bank’s own data, not from the model’s words.</p>'],
  ['ACTION_WORDS[name].format(card=card)', '<p><code>ACTION_WORDS</code> holds a sentence per action with a <code>{card}</code> gap; <code>.format</code> fills the gap. The summary the customer sees is fixed text plus bank data, never something the model wrote.</p>'],
])}
<p>If the check passes, <code>run_tools</code> stores the action in the state’s <code>pending</code> field, and the routing function sends the graph to <code>confirm</code>.</p>

<h2>Pausing: interrupt()</h2>
${code({ title: 'app/services/agent/graph.py', src: `
async def confirm(state: State, runtime: Runtime[Context]) -> dict:
    pending = state["pending"]
    answer = interrupt({"tool": pending["tool"], "summary": pending["summary"]})
    started = time.monotonic()
    if answer.get("confirmed"):
        # The tool call id is the Idempotency-Key: the bank applies this action at most once.
        done = await tools.run_action(
            pending["tool"], pending["input"], runtime.context.token, pending["tool_call_id"]
        )
        # Tell the model the pause it caused is over, so it reports the outcome instead of
        # wondering why the change happened without a confirmation step.
        result = {"confirmed_by_customer": True, **done}
    else:
        result = DECLINED
` })}
${lines([
  ['answer = interrupt({...})', '<p>The first time this runs, <code>interrupt</code> does not return. It saves the graph and stops it, and the dictionary it was given (the tool and the summary) is what <code>api.py</code> shows as <code>pending_action</code>. The HTTP request ends there.</p>'],
  ['(on resume)', '<p>When <code>POST /v1/chat/confirm</code> resumes the graph, LangGraph runs this node <strong>again from the top</strong>, and this time <code>interrupt</code> returns the customer’s answer, <code>{"confirmed": true}</code> or <code>false</code>. That is why nothing before <code>interrupt</code> may change data: it runs twice.</p>'],
  ['if answer.get("confirmed"):', '<p>Yes: run the action with the customer’s token from this second request’s context.</p>'],
  ['pending["tool_call_id"]', '<p>The id of the model’s tool request, reused as the bank’s <strong>Idempotency-Key</strong>. The bank remembers keys, so if the same Confirm is processed twice (a retry, a double click), the second call replays the first answer and the card is removed once.</p>'],
  ['{"confirmed_by_customer": True, **done}', '<p>Builds a new dictionary from the bank’s result plus one extra key. <code>**done</code> inside <code>{ }</code> copies all of <code>done</code>’s keys in. The extra key tells the model that the customer has confirmed, so it reports the outcome plainly.</p>'],
  ['result = DECLINED', '<p>No: a fixed result saying the customer chose not to go ahead. Nothing at the bank is called.</p>'],
])}

<h2>Resuming: the confirm endpoint</h2>
${code({ title: 'app/services/agent/api.py', src: `
async def confirm(
    body: ConfirmRequest, request: Request, customer: Customer = Depends(require_customer)
) -> ChatReply:
    await own_conversation(request, body.conversation_id, customer)
    pending = await pending_action(get_graph(), body.conversation_id)
    if pending is None:
        raise AppError(409, "NO_PENDING_ACTION", "There is no action waiting for an answer")
` })}
<p>The endpoint checks, in order: a signed-in customer, a conversation they own, and a graph that is actually paused. Only then does it resume it, with <code>Command(resume={"confirmed": …})</code> in <code>run_turn</code>. <code>Command</code> is LangGraph’s way of saying “do not start a new run; continue the paused one and hand this value to <code>interrupt</code>”.</p>
<p>The chat endpoint has the mirror-image rule: while an action is pending, a new message gets 409 <code>ACTION_PENDING</code>, so the conversation is never in two states at once.</p>
${pyNote('<p><strong>Two functions called <code>confirm</code>.</strong> <code>graph.py</code> has a node called <code>confirm</code> and <code>api.py</code> has an endpoint called <code>confirm</code>. They live in different <strong>modules</strong> (files), so their names do not clash: each file only sees its own unless it imports the other’s.</p>')}

<h2>The real thing</h2>
<p>These are real responses from a local CardVault running Claude (<code>claude-haiku-5-5</code>), for a test customer with one credit card in the wallet:</p>
TERMINAL_CONFIRM

${keyIdea('<p>“Never act without the customer’s yes” is enforced by the graph, not asked of the model. The model can only propose; code checks the proposal, writes the summary from bank data, pauses, and runs the action only on Confirm, at most once.</p>')}

${testerEye('<p>The Confirm flow is a small state machine, and every transition is a test: propose then confirm, propose then cancel, confirm twice, chat while pending, confirm with nothing pending, propose an action on another customer’s card, and confirm someone else’s conversation. The most important assertion is the one between the two requests: the bank data has <em>not</em> changed yet.</p>')}

${interview({
  say: `<p>“Destructive tools never run directly. When the model proposes one, we validate the input, fetch the card as the customer to check ownership, and build the confirmation text from bank data. Then the graph calls interrupt(), which checkpoints it and ends the request with a pending action. The customer’s Confirm is a second request that resumes the graph with Command(resume=...). The action then runs with the customer’s token and the tool call id as the idempotency key, so it happens at most once.”</p>`,
  qa: [
    ['Why does code before interrupt() have to be safe to run twice?', '<p>On resume, LangGraph re-runs the interrupted node from its start; <code>interrupt</code> then returns the resume value. Anything before it runs again, so it must not change data or send anything.</p>'],
    ['What does an idempotency key protect against here?', '<p>The same confirmed action being applied twice, for example after a network retry or a double click. The bank stores the key with its first response and replays that response for a repeat, so the card is removed once.</p>'],
    ['Why not let the model write the confirmation message?', '<p>Because the customer is approving what the text says. If the model wrote it, a mistake or an injection could describe one thing and do another. Building it from the action name and the bank’s card data makes the text match the action exactly.</p>'],
  ],
})}
`,
};
