import { figure, tree, code, table, keyIdea, testerEye, interview, lines, pyNote } from '../../src/components.mjs';
import { serviceMap } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'Before reading the agent’s code line by line, get the map: where the assistant sits among CardVault’s services, which files it is made of and what each one is for, and what happens, in order, when a customer sends a message.',
  youWill: 'You will be able to sketch agent-service on a whiteboard, name its files and their jobs, and trace one chat message from request to stored trace.',
  body: `
<h2>Where it sits</h2>
<p>The assistant is a new CardVault service, <strong>agent-service</strong>, on port 8006. It is built like the other services (Python, FastAPI, its own Postgres database), and it owns no bank data at all. Everything it knows about a customer it fetches from the existing services, as that customer.</p>
${figure({ svg: serviceMap(), caption: 'agent-service in the middle: the model on one side, the bank’s customer APIs on the other, its own database below.' })}

<h2>The files</h2>
${tree([
  ['app/services/agent/', 0, 'the support assistant'],
  ['main.py', 1, 'wires the service together, plus two **test-only** endpoints: queue fake answers, read a trace'],
  ['api.py', 1, 'the customer API: `POST /v1/chat`. Loads the conversation, runs one turn, saves the result'],
  ['agent.py', 1, 'the **agent loop**: model, tools, model, until there is an answer'],
  ['tools.py', 1, 'the three tools: what the model is told about them, and the code that runs them'],
  ['llm.py', 1, 'the model: `ClaudeModel` (the real API) or `FakeModel` (scripted, for tests), and the price table'],
  ['prompts.py', 1, 'the system prompt: the assistant’s standing instructions'],
  ['models.py', 1, 'the database tables (here “models” means tables, not AI models)'],
  ['migrations/', 1, 'creates those tables when the service starts'],
], 'app/services/agent')}
<p>Notice how small the AI part is. <code>agent.py</code>, <code>tools.py</code> and <code>llm.py</code> are the agent. Everything else is an ordinary web service, the same shape as the card or profile service.</p>

<h2>The API</h2>
<p>One endpoint does the work. The customer’s login token goes in the <code>Authorization</code> header, as for every CardVault customer API.</p>
${table(['', ''], [
  ['Request', '`POST /v1/chat` with `{"message": "Why was my last payment declined?"}`, and `conversation_id` to continue an earlier chat'],
  ['Response', '`{"conversation_id": "...", "reply": "...", "trace_id": "..."}`'],
  ['Errors', '401 without a token; 404 `CONVERSATION_NOT_FOUND` for an unknown conversation or someone else’s; 422 for an empty or over-long message'],
])}

<h2>One message, in order</h2>
<p>Here is the endpoint’s body, slightly shortened. Read it as five steps.</p>
${code({ title: 'app/services/agent/api.py (step 1)', src: `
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
    started = time.monotonic()
    turn = await run_turn(model, history, body.message, bearer_token(request) or "")
    latency_ms = int((time.monotonic() - started) * 1000)
    ...
    return ChatReply(conversation_id=conversation_id, reply=turn.reply, trace_id=trace_id)
` })}
${lines([
  ['async def chat(body: ChatRequest, request: Request, customer: Customer = Depends(...)) -> ChatReply:', '<p>The function FastAPI runs for each <code>POST /v1/chat</code>. Its parameters are filled in by FastAPI, not by our code: <code>body</code> is the JSON the customer sent, already checked against <code>ChatRequest</code>; <code>request</code> is the raw HTTP request; <code>customer</code> is the signed-in customer. <code>-> ChatReply</code> says what it returns. The <a href="/learn/svc-fastapi/">FastAPI lesson</a> takes each of these apart.</p>'],
  ['if body.conversation_id is None:', '<p><code>None</code> is Python’s “no value”. The customer left <code>conversation_id</code> out, so this is a new chat. Use <code>is None</code> (not <code>== None</code>) to test for it.</p>'],
  ['conversation_id = uuid.uuid4()', '<p>Makes a new random id, such as <code>44ca21ba-…</code>. A <strong>UUID</strong> is practically impossible to guess or repeat.</p>'],
  ['history: list[dict] = []', '<p>An empty list, with a type hint saying it will hold dictionaries (the earlier messages). A new chat has none.</p>'],
  ['async with db.session() as s:', '<p>Opens a database session for the indented lines and closes it afterwards, even if one of them fails. <code>with</code> is Python’s “open, use, always tidy up” statement; <code>async with</code> is the version that can wait. The <a href="/learn/svc-postgres/">Postgres lesson</a> covers sessions.</p>'],
  ['turn = await run_turn(model, history, body.message, token)', '<p>Runs the agent loop and waits for it. Everything AI happens inside this one line.</p>'],
  ['time.monotonic()', '<p>A clock for measuring durations. Taking it before and after the turn gives the latency in seconds; <code>* 1000</code> and <code>int(...)</code> turn that into whole milliseconds.</p>'],
  ['return ChatReply(conversation_id=…, reply=…, trace_id=…)', '<p>Builds the response object. FastAPI turns it into JSON for the customer.</p>'],
])}
<p>So, as five steps:</p>
<ol>
<li><strong>Who is asking.</strong> <code>Depends(require_customer)</code> checks the login token before any of this runs. A missing or expired token never reaches the agent.</li>
<li><strong>Which conversation.</strong> No <code>conversation_id</code> means a new chat with an empty history. Otherwise <code>own_conversation</code> checks it belongs to this customer, and <code>load_history</code> reads its earlier messages, because the model has no memory of its own.</li>
<li><strong>Which model.</strong> <code>get_model</code> returns the real Claude, or the fake model when no API key is set.</li>
<li><strong>One turn.</strong> <code>run_turn</code> is the agent loop. It gets the history, the new message and the customer’s token, which it will hand to the tools.</li>
<li><strong>Save and answer.</strong> The new messages and a trace of the turn are stored (the part shown as <code>...</code>), and the reply goes back.</li>
</ol>

<h2>What it stores</h2>
${table(['Table', 'One row per', 'Holds'], [
  ['`conversations`', 'chat', 'which customer owns it'],
  ['`messages`', 'message', 'the conversation exactly as the model saw it, including tool requests and results'],
  ['`turns`', 'customer message', 'the reply and the **trace**: every model call and tool call, tokens, cost and time'],
])}
${keyIdea('<p>agent-service is an ordinary web service with a small agent inside. It owns no bank data, it reaches the bank only through the customer’s own token, and it records what the agent did on every turn.</p>')}

${testerEye('<p>The map tells you where the test boundaries are. The API (status codes, ownership of conversations, validation) is tested like any API. The tools are tested against the bank services. The agent loop is tested with the fake model. And the stored trace is what lets an evaluation check not just the reply, but the steps that produced it.</p>')}

${interview({
  say: `<p>“The assistant is its own service. A customer posts a message with their login token; the service loads the conversation, runs the agent loop, and stores the new messages plus a trace of the turn. The agent loop sends the chat and tool definitions to Claude and runs the tools Claude asks for, each one a call to an existing bank API with the customer’s own token. So the agent owns no bank data and can only see what the customer could see in the app.”</p>`,
  qa: [
    ['Why give the agent its own service and database?', '<p>It has its own data (conversations and traces), its own dependencies (the model SDK) and its own failure modes and cost. Keeping it separate means the bank services stay unchanged and it can be scaled, limited or switched off on its own.</p>'],
    ['Why store the whole conversation in your own database?', '<p>The model API keeps no state, so every call must resend the conversation. Storing it also gives an audit trail of what the assistant said and did, which a bank needs, and which tests and evaluations read.</p>'],
    ['What does the 404 for someone else’s conversation protect?', '<p>Without the ownership check, anyone who learned a conversation id could continue another customer’s chat and see its history. Returning 404 rather than 403 also avoids confirming that the id exists.</p>'],
  ],
})}
`,
};
