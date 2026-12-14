import { keyIdea, testerEye, interview, checkYourself, terminal, mixUp } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { fastapiRequest } from '../diagrams/agents.mjs';

export default {
  minutes: 8,
  lede: 'Your agent is a Python function. alice is in a web app on her phone. Something has to carry her message from the app to the function and the answer back, and check who she is on the way. In CardVault, as in most Python agent teams, that something is FastAPI.',
  body: `
<h2>A moment in the chat</h2>
${chat([
  ['you', 'Hi'],
  ['note', 'The app sends POST /v1/chat to agent-service, with alice’s login token and {"message": "Hi"}'],
  ['bot', 'Hello! I can help with your cards, your phone wallet and your wallet purchases.'],
], { play: true, caption: 'The grey note is the part alice never sees: one web request carrying her message.' })}
<p>When alice presses Send, her app makes one web request to the assistant’s ${w('api', 'API')}: the method <code>POST</code>, the address <code>/v1/chat</code>, her login ${w('token')}, and a small ${w('json', 'JSON')} body. The answer comes back as JSON too. Everything between those two moments is this page.</p>

<h2>The idea in one picture</h2>
<p><strong>FastAPI</strong> is a Python library for building web APIs. You write ordinary functions, and FastAPI does the repetitive web work around them. Press <b>Start</b> to follow one request.</p>
${walk({
  id: 'fastapi-request',
  svg: fastapiRequest(),
  steps: [
    { title: 'Find the route', note: 'FastAPI matches the method and address, `POST /v1/chat`, to the function registered for them. That pairing is called a **route**.' },
    { title: 'Who is calling?', note: 'A **dependency** runs first and checks the login token. No token, or a bad one, and FastAPI answers **401** without calling your code.' },
    { title: 'Is the body valid?', note: 'FastAPI checks the JSON against a class that describes it. A missing or empty message gets **422**, again before your code runs.' },
    { title: 'Your code, then JSON', note: 'Only when both checks pass does your function run. What it returns is turned back into JSON for the app.' },
  ],
})}
<p>Two status codes are worth knowing by heart. <strong>401</strong> means “I don’t know who you are”. <strong>422</strong> means “I can’t accept what you sent”. Both are FastAPI protecting your function.</p>

<h2>Try it small</h2>
<p>This is a whole chat API in about twenty lines, and it really runs FastAPI in your browser. Three new pieces:</p>
<ul>
<li><code>class ChatRequest(BaseModel)</code> describes the JSON body. <code>BaseModel</code> comes from <strong>pydantic</strong>, the library FastAPI uses to check data. Putting <code>BaseModel</code> in the brackets means <code>ChatRequest</code> <em>inherits</em> pydantic’s checking. <code>Field(..., min_length=1)</code> says the message is required (the <code>...</code>) and must have at least one character.</li>
<li><code>@app.post("/v1/chat")</code> is a <strong>decorator</strong>: a line starting with <code>@</code> that registers the function below as the handler for that route.</li>
<li>Normally a web server would receive requests from the network. Here <code>httpx.ASGITransport</code> hands each request straight to the app, so no server is needed.</li>
</ul>
${runPy({
  file: 'svc_fastapi.py',
  output: `200 {'reply': 'You asked: Hi'}
422 String should have at least 1 character`,
  task: '<p>In the second request, replace <code>json={"message": ""}</code> with <code>json={}</code> and press <b>Run</b>. The status stays 422, but the message changes to <code>Field required</code>: the field is missing, not just empty.</p>',
})}
${predict('What do you think `json={"message": 42}` gives: 200, or 422?', '<p><b>422</b>, with <code>Input should be a valid string</code>. The class says <code>message: str</code>, and pydantic refuses a number. Your <code>chat</code> function never sees the bad request.</p>')}

<h2>See it in CardVault</h2>
<p>Here is the first version of the assistant’s real endpoint. Click a line to read about it.</p>
${codeWalk({
  title: 'app/services/agent/api.py (step 1)',
  src: `
router = APIRouter(prefix="/v1/chat", tags=["chat"])
...
class ChatRequest(BaseModel):
    conversation_id: uuid.UUID | None = Field(
        None, description="Continue this conversation. Leave it out to start a new one."
    )
    message: str = Field(..., min_length=1, max_length=2000, description="What the customer typed")
...
@router.post(
    "",
    summary="Send a message to the support assistant",
...
    response_model=ChatReply,
    responses=ERRORS,
)
async def chat(
    body: ChatRequest, request: Request, customer: Customer = Depends(require_customer)
) -> ChatReply:
`,
  notes: [
    ['router = APIRouter(', '<p>A <strong>router</strong> groups related routes. Every route on it starts with <code>/v1/chat</code>.</p>'],
    ['conversation_id: uuid.UUID | None = Field(', '<p>The same idea as the toy, with one more field. A UUID is a long random id. <code>| None</code> with the default <code>None</code> makes it optional: leave it out to start a new chat.</p>'],
    ['message: str = Field(', '<p>Required, 1 to 2,000 characters. The upper limit also caps what one message can cost, because every character becomes ' + w('model tokens', 'tokens') + ' on every model call.</p>'],
    ['@router.post(', '<p>Registers <code>POST</code> on the prefix plus <code>""</code>, so <code>POST /v1/chat</code>.</p>'],
    ['summary="Send a message', '<p>Text for the documentation page that FastAPI builds from this code at <code>/docs</code>.</p>'],
    ['response_model=ChatReply,', '<p>The shape of a successful answer: a conversation id, the reply and a trace id. <code>ERRORS</code> lists the error shapes for the documentation.</p>'],
    ['body: ChatRequest, request: Request, customer: Customer = Depends(require_customer)', '<p>Three inputs. <code>body</code> is the checked JSON. <code>request</code> is the raw request, kept for alice’s token, which the tools pass on to the bank. <code>Depends(require_customer)</code> is the dependency from the picture: it checks the token and hands over the customer, or answers 401.</p>'],
  ],
})}
${mixUp('<p>“A 422 means my code crashed.” No: it is FastAPI refusing the request before your code starts. A crash inside your function is a <strong>500</strong>. When you see 422, look at the request you sent, not at the handler.</p>')}
${keyIdea('<p>FastAPI checks <em>who</em> is calling (dependencies) and <em>what</em> they sent (pydantic classes) before your function runs. Your function only ever sees a known customer and valid input.</p>')}
${testerEye('<p>Every rule in a request class is a negative test: missing, wrong type, too short, too long. Every dependency is an access test: no token, an expired token. None of these need the model, so they are exact and free.</p>')}

${checkYourself([
  {
    q: 'alice’s app sends `POST /v1/chat` with no token at all. What comes back?',
    options: ['200 with an error in the reply', '401', '422', '500'],
    answer: 1,
    why: '<p>The dependency <code>require_customer</code> refuses it with 401 before the body is even looked at. 422 is for a bad body, 500 for a crash in the code, and 200 would mean the assistant answered.</p>',
  },
  {
    q: 'A message of 2,001 characters arrives with a valid token. What happens?',
    options: ['The assistant answers the first 2,000 characters', 'Claude refuses it', 'FastAPI answers 422 and the agent never runs', 'The message is stored but not answered'],
    answer: 2,
    why: '<p><code>max_length=2000</code> refuses it during the check, so nothing is cut, stored or sent to Claude. That also means it costs nothing.</p>',
  },
])}

${doIt({
  task: '<p>With CardVault running on your laptop (see <a href="/learn/setup-local/">Run CardVault on your laptop</a>), send the agent an empty message without a token, then with alice’s token. Which status comes back each time, and why does the second one not get a 401?</p>',
  hint: '<p>Use the curl command from the setup page, with <code>-i</code> to see the status line and <code>{"message": ""}</code> as the body.</p>',
  answer: terminal([
    ['curl -i -X POST localhost:8006/v1/chat -H "content-type: application/json" -d \'{"message": ""}\'', 'HTTP/1.1 401 Unauthorized\nwww-authenticate: Bearer\n\n{"error_code":"UNAUTHORIZED","message":"A customer bearer token is required","correlation_id":"b5d406c9-…"}'],
    ['curl -i -X POST localhost:8006/v1/chat -H "Authorization: Bearer $ALICE_TOKEN" -H "content-type: application/json" -d \'{"message": ""}\'', 'HTTP/1.1 422 Unprocessable Entity\n\n{"error_code":"VALIDATION_ERROR","message":"Request validation failed","correlation_id":"491b1aba-…","details":[{"loc":["body","message"],"msg":"String should have at least 1 character","type":"string_too_short"}]}'],
  ], 'Terminal (real output, ids shortened with …)') + '<p>Without a token, the dependency stops the request with 401. With alice’s token, the dependency passes and the body check fails, so it is 422. CardVault reshapes FastAPI’s error into its own format, with an <code>error_code</code> and the field that failed under <code>loc</code>.</p>',
})}

${interview({
  say: `<p>“The agent runs behind a FastAPI service. The request body is a pydantic class, so FastAPI rejects bad input with 422 before my code runs. Authentication is a dependency, so every customer endpoint gets a verified customer or a 401. The agent loop is just one call inside the handler.”</p>`,
  qa: [
    ['What is a FastAPI dependency, and why use one for login checks?', '<p>A function FastAPI runs before the handler, passing its result in. The check is written once, reused everywhere, and a handler cannot run without it.</p>'],
    ['Why limit the length of a chat message?', '<p>Every character becomes input tokens on every model call of the conversation. A limit in the request class refuses an oversized message before any money is spent.</p>'],
  ],
})}
`,
};
