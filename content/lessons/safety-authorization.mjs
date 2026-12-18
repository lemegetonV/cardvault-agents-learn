import { code, keyIdea, mixUp, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { tokenScope } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: '“Authorization” means deciding what someone is allowed to do. For an agent there are two someones: the customer, and the model acting for them. CardVault’s answer is simple. The model gets no power of its own: it can only do what the signed-in customer could do in the bank’s app.',
  body: `
<h2>A moment in the chat</h2>
<p>Here the ${w('fake model')} is scripted to behave badly: in alice’s chat, it proposes removing one of <em>bob’s</em> cards.</p>
${chat([
  ['you', 'Remove my old card from the wallet.'],
  ['tool', 'remove_card_from_wallet', '{"card_id": "ca4d0000-b0b0-4000-8000-000000000002"}', 'error CARD_NOT_FOUND'],
  ['bot', 'I could not find that card on your account.'],
], { play: true, caption: 'Real output from a local CardVault. The card id belongs to bob. No Confirm button appeared.' })}
<p>The model chose the wrong card, and nothing bad happened. alice was not even asked to confirm. This page shows why.</p>

<h2>The idea in one picture</h2>
${walk({
  id: 'token-scope',
  svg: tokenScope(),
  steps: [
    { title: 'The model chooses', note: 'Claude writes a tool request with a **card id**. That is all the model controls.' },
    { title: 'Code adds the token', note: 'CardVault’s code adds alice’s login token from **her** request. The model never sees it and cannot change it.' },
    { title: 'The bank decides', note: 'The bank checks the token, as it does for her app. Her card: OK. bob’s card: 404, as if it did not exist.' },
  ],
})}
<p>A login token, also called a JWT, is the string alice’s browser got when she signed in. Every request that carries it is treated as alice. The bank already refuses to show one customer another’s cards, so the agent inherits that rule for free.</p>

<h2>Try it small</h2>
<p>Two designs, side by side. In the risky one the agent has a powerful “service account” and the model says whose cards it wants. In CardVault’s design the code passes alice’s token, and the model’s wish does not matter.</p>
${runPy({
  file: 'safety_tokens.py',
  output: `service account: ['CREDIT 3258']
alice's token:   ['CREDIT 4417', 'DEBIT 2045']`,
  task: '<p>Change <code>model_asks_for</code> to <code>"alice"</code> and run again. Only the first line changes. The second line never depended on what the model asked for.</p>',
})}
${mixUp('<p>“We give the agent a service account and tell the model to only look at the right customer.” Then one persuaded model call can leak everything. With the customer’s token there is nothing extra to leak: the agent can never see more than the customer.</p>')}

<h2>See it in CardVault</h2>
<p>When the model proposes an action, CardVault does not run it. First it calls <code>describe_action</code>, which looks the card up as alice, to write the sentence on the Confirm button.</p>
${codeWalk({
  title: 'app/services/agent/tools.py',
  src: `
async def describe_action(name: str, tool_input: dict, token: str) -> dict:
    """Check a proposed action and describe it for the Confirm button.

    Returns \`\`{"summary": "..."}\`\`, or \`\`{"error": ...}\`\` when the action cannot go ahead
    (for example a card that is not the customer's), so the customer is never asked to
    confirm something that would fail.
    """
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
`,
  notes: [
    ['async def describe_action(name: str, tool_input: dict, token: str)', '<p><code>tool_input</code> comes from the model. <code>token</code> comes from alice’s request, through the graph. It is never a tool argument, so the model cannot choose it.</p>'],
    ['expected = [] if name == "opt_out_of_wallet" else ["card_id"]', '<p>A one-line <code>if</code>: <em>value</em> <code>if</code> <em>condition</em> <code>else</code> <em>other value</em>. Opting out takes no input; the other actions take exactly a <code>card_id</code>.</p>'],
    ['if sorted(tool_input) != expected:', '<p><code>sorted</code> of a dictionary gives its keys in order. Any extra or missing input is refused before anything else happens.</p>'],
    ['found = await call_bank(', '<p>Fetches the card <em>as alice</em>. For bob’s card the bank answers 404, exactly as it would in alice’s app.</p>'],
    ['if "error" in found:', '<p>No summary means no pending action, so no Confirm button. alice is never asked to confirm something that is not hers.</p>'],
    ['return {"summary": ACTION_WORDS[name].format(card=card)}', '<p>For her own card, the sentence alice will see, such as “Remove your CREDIT card ending 4417 from the wallet”.</p>'],
  ],
})}

<h3>The same rule for conversations</h3>
<p>A conversation id is just a value in a request. If bob learned alice’s id, could he send a message into her chat, or press Confirm on her pending action? Both endpoints first check who owns the conversation. Real output:</p>
${code({ title: 'POST /v1/chat as bob, with alice’s conversation_id (real output)', lang: 'text', src: `
{"error_code":"CONVERSATION_NOT_FOUND","message":"Conversation not found","correlation_id":"9850e043-…"}
HTTP 404
` })}
<p>Someone else’s conversation and a missing one get the same 404, so bob cannot even learn that the id exists.</p>
${predict('bob sends `POST /v1/chat/confirm` with alice’s conversation id while she has a pending action. What status does he get?', '<p>404 <code>CONVERSATION_NOT_FOUND</code>. The ownership check runs first. A 409 “no pending action” or a 403 would tell bob something about alice’s conversation.</p>')}

${keyIdea('<p>The agent has no permissions of its own. Its tools carry the customer’s token, so the bank decides whose data it sees; an action is checked as that customer before Confirm is offered; and only the owner can continue a conversation. None of this depends on the model.</p>')}
${testerEye('<p>These are classic authorization tests with two customers: script the fake model to name the other customer’s card, send a chat and a Confirm with the other customer’s conversation id, then check the 404s and that nothing changed at the bank. They give the same result every run, so they belong in the normal test suite.</p>')}

${checkYourself([
  {
    q: 'In alice’s chat, the model asks to remove a card that belongs to bob. What does alice see?',
    options: ['A Confirm button for bob’s card', 'An error page', 'A reply with no pending action', 'bob’s card is removed'],
    answer: 2,
    why: '<p><code>describe_action</code> looks the card up with alice’s token and gets a 404, so there is no summary, no pending action and no button. The model reads the error and tells her it could not find the card.</p>',
  },
  {
    q: 'Why is the login token never a tool argument?',
    options: ['It is too long', 'So the model can never choose whose account a tool acts on', 'Tool arguments must be numbers', 'It would cost more'],
    answer: 1,
    why: '<p>The model writes the tool arguments. Keeping the token out of them means the model can pick a card id, but never the identity the bank sees.</p>',
  },
])}

${doIt({
  task: '<p>In the toy, add <code>"carol": ["DEBIT 9001"]</code> to <code>CARDS</code> and <code>"tok-carol": "carol"</code> to <code>TOKENS</code>. Then make the agent run in carol’s chat while the model still asks for bob. What do the two lines print?</p>',
  hint: '<p>Only one variable decides whose chat it is: the token the code passes.</p>',
  answer: '<pre><code>alice_token = "tok-carol"</code></pre><p>The service account still prints bob’s card <code>[\'CREDIT 3258\']</code>; the token line prints <code>[\'DEBIT 9001\']</code>, carol’s own card.</p>',
})}

${interview({
  say: `<p>“The agent has no privileges of its own. Each tool call forwards the signed-in customer’s JWT to the bank’s customer APIs, so the bank’s normal authorization applies. Before an action is offered for confirmation we look the card up as that customer, so another customer’s card fails with a 404 and never reaches a Confirm button. And every chat or confirm request checks conversation ownership, with the same 404 for someone else’s conversation as for a missing one.”</p>`,
  qa: [
    ['Why not give the agent a service account?', '<p>Then the model decides whose data to read, and a single persuaded call can leak another customer’s data. Forwarding the customer’s token caps the agent at exactly the customer’s own access.</p>'],
    ['Why check the card belongs to the customer before offering Confirm, when the bank would refuse anyway?', '<p>So the customer is never asked to approve something that cannot happen, and so the Confirm summary never shows another customer’s card. The bank’s refusal is the guarantee; the early check keeps the conversation honest.</p>'],
  ],
})}
`,
};
