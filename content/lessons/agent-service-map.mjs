import { tree, keyIdea, testerEye, interview, checkYourself } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { serviceMap } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'You have now met each piece of the service around the agent: FastAPI at the door, Postgres for memory, async for many customers at once. This page puts them together. You will follow one message from alice’s app through the service and back, and see how little of it is AI.',
  body: `
<h2>A moment in the chat</h2>
${chat([
  ['you', 'Which of my cards are in my phone wallet?'],
  ['tool', 'get_wallet_status', '{}', 'CREDIT ending 4417 and DEBIT ending 2045 are added'],
  ['bot', 'Your credit card ending 4417 and your debit card ending 2045 are in your phone wallet.'],
], { play: true, caption: 'One message, one tool call, one reply. Behind it, five parts of one service work in order.' })}
<p>To alice this is one question and one answer. To the bank it is a web request that must be checked, a conversation that must be found, an agent loop that calls the bank on her behalf, and a record that must be saved. All of that lives in one service: <strong>agent-service</strong>, on port 8006.</p>

<h2>The idea in one picture</h2>
<p>Press <b>Start</b> to see who agent-service talks to.</p>
${walk({
  id: 'service-map',
  svg: serviceMap(),
  steps: [
    { title: 'The door', note: 'alice’s app sends `POST /v1/chat` with her login token. FastAPI checks both before anything else happens.' },
    { title: 'The model', note: 'agent-service sends the conversation to Claude, or to the ' + w('fake model') + ' when no API key is set.' },
    { title: 'The bank', note: 'Tools call the bank’s existing customer APIs **with alice’s own token**. The assistant can see only what alice could see in her app.' },
    { title: 'Its own database', note: 'Conversations and traces go in the agent’s own Postgres database. It holds no bank data at all.' },
  ],
})}
<p>The service is built like every other CardVault service, from a handful of files:</p>
${tree([
  ['app/services/agent/', 0, 'the support assistant'],
  ['api.py', 1, 'the door: `POST /v1/chat`'],
  ['agent.py', 1, 'the **agent loop**'],
  ['tools.py', 1, 'the three tools that call the bank'],
  ['llm.py', 1, 'the model: real Claude or the fake model'],
  ['prompts.py', 1, 'the ' + w('system prompt')],
  ['models.py', 1, 'the database tables (“models” here means tables, not AI models)'],
  ['main.py', 1, 'wires it all together'],
], 'app/services/agent (first version)')}
<p>Only <code>agent.py</code>, <code>tools.py</code> and <code>llm.py</code> are the agent. The rest is an ordinary web service.</p>

<h2>Try it small</h2>
<p>This toy is the whole service in miniature: a FastAPI endpoint, a SQLite table of messages, and a stand-in for the agent loop that just counts the chat so far. It sends three messages: one new chat, a reply in the same chat, then a second new chat. Two small new pieces of Python:</p>
<ul>
<li><code>body.conversation_id or str(uuid.uuid4())</code>: <code>or</code> gives the left side if it has a value, otherwise the right side. So a missing id becomes a fresh random one.</li>
<li><code>//</code> divides and drops the remainder: <code>3 // 2</code> is <code>1</code>. Each turn stores two messages, so <code>len(history) // 2</code> counts earlier turns.</li>
</ul>
${runPy({
  file: 'svc_mini.py',
  output: `This is message 1 of our chat. You said: Hi
This is message 2 of our chat. You said: Thanks
This is message 1 of our chat. You said: Hello?`,
  task: '<p>In the last request, add the first chat’s <code>conversation_id</code>, the same way <code>same_chat</code> does, and press <b>Run</b>. The last line now says <code>message 3</code>: the service found the earlier messages by their id.</p>',
})}
${predict('What would the second line say if the `with db:` block were deleted?', '<p><code>This is message 1 of our chat.</code> Nothing would be saved, so the second request would find no history. The model side would be just as forgetful: without stored messages, every turn starts from nothing.</p>')}

<h2>See it in CardVault</h2>
<p>Here is the real endpoint from the first version of the assistant, a little shortened. It does what the toy does, with real checks. Click a line.</p>
${codeWalk({
  title: 'app/services/agent/api.py (step 1)',
  src: `
async def chat(
    body: ChatRequest, request: Request, customer: Customer = Depends(require_customer)
) -> ChatReply:
    db = _db(request)
    if body.conversation_id is None:
        conversation_id = uuid.uuid4()
...
        history: list[dict] = []
    else:
        conversation_id = body.conversation_id
        async with db.session() as s:
            await own_conversation(s, conversation_id, customer)
            history = await load_history(s, conversation_id)

    model = llm.get_model(customer.customer_id)
...
    turn = await run_turn(model, history, body.message, bearer_token(request) or "")
...
    return ChatReply(conversation_id=conversation_id, reply=turn.reply, trace_id=trace_id)
`,
  notes: [
    ['async def chat(', '<p><strong>1. Who is asking.</strong> FastAPI has already checked the token and the body before this line runs (<a href="/learn/svc-fastapi/">FastAPI: the agent’s API</a>).</p>'],
    ['if body.conversation_id is None:', '<p><strong>2. Which conversation.</strong> No id means a new chat: a fresh UUID, saved with alice as its owner, and an empty history.</p>'],
    ['await own_conversation(', '<p>For an existing chat, first check it belongs to alice. Someone else’s chat, or one that does not exist, gets the same answer: 404 <code>CONVERSATION_NOT_FOUND</code>.</p>'],
    ['history = await load_history(', '<p>Then load its earlier messages, because the model remembers nothing (<a href="/learn/svc-postgres/">Postgres: the agent’s memory and records</a>).</p>'],
    ['model = llm.get_model(', '<p><strong>3. Which model.</strong> The real Claude, or the fake model when no API key is set.</p>'],
    ['turn = await run_turn(', '<p><strong>4. One turn.</strong> The agent loop from <a href="/learn/agent-loop/">The real loop, stop by stop</a>, with the history, the new message and alice’s token for the tools. Everything AI happens inside this one line.</p>'],
    ['return ChatReply(', '<p><strong>5. Save and answer.</strong> The skipped lines save the new messages and the trace in one transaction; then the reply goes back with the conversation id, so the app can continue the chat.</p>'],
  ],
})}
${keyIdea('<p>agent-service is an ordinary web service with a small agent inside. It owns no bank data, reaches the bank only with the customer’s own token, and records what the agent did on every turn.</p>')}
${testerEye('<p>The map shows the test boundaries. The door (status codes, who owns a conversation) is tested like any API. The tools are tested against the bank. The loop is tested with the fake model. And the stored trace lets an evaluation check the steps, not only the reply.</p>')}

${checkYourself([
  {
    q: 'bob somehow learns the id of one of alice’s conversations and sends it with his own token. What happens?',
    options: ['He continues alice’s chat', 'He gets 401', 'He gets 404 CONVERSATION_NOT_FOUND', 'A new chat starts for him'],
    answer: 2,
    why: '<p><code>own_conversation</code> checks the owner and answers 404, the same as for an id that does not exist, so it does not even confirm the chat is real. His token is valid, so it is not 401, and the service never quietly starts a new chat for a given id.</p>',
  },
  {
    q: 'Which of these does agent-service keep in its own database?',
    options: ['alice’s card balances', 'Copies of her purchases', 'Her conversations and a trace of each turn', 'Her password'],
    answer: 2,
    why: '<p>It stores only what the assistant produces. Balances and purchases stay in the bank’s services and are fetched with her token each time; passwords belong to the login service.</p>',
  },
])}

${doIt({
  task: '<p>On your local CardVault, start a chat as alice, then continue it by sending back the <code>conversation_id</code> you received. Then send a made-up id instead. What status does the made-up id get?</p>',
  hint: '<p>Use the chat command from <a href="/learn/setup-local/">Run CardVault on your laptop</a>. To continue, the body is <code>{"conversation_id": "…", "message": "…"}</code>. Any valid UUID works as a made-up id, for example <code>00000000-0000-4000-8000-000000000000</code>.</p>',
  answer: '<p>Sending the real id continues the chat. The made-up id gets <code>404</code> with <code>"error_code":"CONVERSATION_NOT_FOUND"</code>, exactly what bob would get for alice’s chat. An id that is not a UUID at all, such as <code>"abc"</code>, gets 422 instead, because FastAPI refuses it before the endpoint runs.</p>',
})}

${interview({
  say: `<p>“The assistant is its own service. A customer posts a message with their login token; the service checks it, loads the conversation, runs the agent loop, and stores the new messages and a trace. The tools call existing bank APIs with the customer’s own token, so the agent owns no bank data and sees only what the customer could see.”</p>`,
  qa: [
    ['Why give the agent its own service and database?', '<p>It has its own data, its own dependencies and its own costs and failures. Separate, it can be limited or switched off without touching the bank services.</p>'],
    ['Why answer 404, not 403, for someone else’s conversation?', '<p>403 means “I know who you are, but you may not”. A 403 would confirm the id exists. 404 gives away nothing, and it is the same answer as for an id that was never created.</p>'],
  ],
})}
`,
};
