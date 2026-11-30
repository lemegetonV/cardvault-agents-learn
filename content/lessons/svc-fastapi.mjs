import { figure, code, terminal, keyIdea, testerEye, interview, table, lines, pyNote } from '../../src/components.mjs';
import { fastapiRequest } from '../diagrams/agents.mjs';

export default {
  minutes: 12,
  lede: 'An agent on its own is a Python function. To be useful it must sit behind an API that a web page or a mobile app can call, with checks on who is calling and what they sent. In CardVault, and in most Python agent teams, that API is built with FastAPI. This lesson reads the agent’s endpoint as a FastAPI developer would.',
  youWill: 'You will be able to explain what FastAPI does for you, read a route with its request and response models, say where a 401 and a 422 come from, and find the API’s documentation page.',
  body: `
<h2>What FastAPI is</h2>
<p><strong>FastAPI</strong> is a Python library for building web APIs. You write ordinary Python functions and tell FastAPI which URL and HTTP method each one answers. FastAPI then does the repetitive web work: it reads the request, turns the JSON body into Python objects, checks it, calls your function, and turns what the function returns back into JSON.</p>
<p>It leans on two things you have already met: <strong>type hints</strong> (<code>message: str</code>) and <strong>pydantic</strong>, a library that checks data against a class you describe. From those, FastAPI also writes the API’s documentation for you. Every CardVault service, the agent included, is a FastAPI app run by <strong>uvicorn</strong>, the web server that listens on the port and hands each request to FastAPI.</p>
${figure({ svg: fastapiRequest(), caption: 'What happens to one request. Your function runs only after the checks pass.' })}

<h2>Describing the request and the response</h2>
<p>Before the endpoint, <code>api.py</code> describes the JSON it accepts and the JSON it returns, as two pydantic classes:</p>
${code({ title: 'app/services/agent/api.py (step 1)', src: `
class ChatRequest(BaseModel):
    conversation_id: uuid.UUID | None = Field(
        None, description="Continue this conversation. Leave it out to start a new one."
    )
    message: str = Field(..., min_length=1, max_length=2000, description="What the customer typed")


class ChatReply(BaseModel):
    conversation_id: uuid.UUID = Field(..., description="Send it back to continue the chat")
    reply: str = Field(..., description="The assistant's answer")
    trace_id: uuid.UUID = Field(..., description="Identifies this turn's trace")
` })}
${lines([
  ['class ChatRequest(BaseModel):', '<p>A class that <strong>inherits</strong> from pydantic’s <code>BaseModel</code>: the brackets name the parent class, and <code>ChatRequest</code> gets all its checking powers. Each line inside is one JSON field.</p>'],
  ['conversation_id: uuid.UUID | None', '<p>The field’s type: a UUID, or nothing. A value like <code>"not-a-uuid"</code> is rejected before your code sees it.</p>'],
  ['= Field(None, description=...)', '<p><code>Field</code> adds rules and documentation to a field. The first argument is the default: <code>None</code> makes the field optional.</p>'],
  ['Field(..., min_length=1, max_length=2000)', '<p><code>...</code> (Python’s <code>Ellipsis</code>) as the default means “required, no default”. The message must be 1 to 2,000 characters, so an empty message or an essay is refused, which also caps what one message can cost.</p>'],
  ['class ChatReply(BaseModel):', '<p>The response shape. Three fields, all required, so the endpoint can never forget one.</p>'],
])}

<h2>The route</h2>
${code({ title: 'app/services/agent/api.py (step 1)', src: `
router = APIRouter(prefix="/v1/chat", tags=["chat"])
...
@router.post(
    "",
    summary="Send a message to the support assistant",
    response_model=ChatReply,
    responses=ERRORS,
)
async def chat(
    body: ChatRequest, request: Request, customer: Customer = Depends(require_customer)
) -> ChatReply:
` })}
${lines([
  ['router = APIRouter(prefix="/v1/chat", tags=["chat"])', '<p>A <strong>router</strong> groups related routes. Every route on it starts with <code>/v1/chat</code>, and <code>tags</code> groups them on the documentation page.</p>'],
  ['@router.post("", ...)', '<p>A decorator that registers the function below as the handler for <code>POST</code> on the prefix plus <code>""</code>, that is <code>POST /v1/chat</code>. A second route in the same file, <code>@router.post("/confirm")</code>, would answer <code>POST /v1/chat/confirm</code>.</p>'],
  ['summary=..., response_model=ChatReply, responses=ERRORS', '<p>Facts for the documentation: a one-line summary, the success shape, and the error shapes (401, 404, 422).</p>'],
  ['body: ChatRequest', '<p>A parameter typed with a pydantic class means “read the JSON body and check it against this class”. Inside the function, <code>body.message</code> is a checked string.</p>'],
  ['request: Request', '<p>The raw request, for anything else: here the <code>Authorization</code> header, whose token the tools forward to the bank.</p>'],
  ['customer: Customer = Depends(require_customer)', '<p>A <strong>dependency</strong>: before calling <code>chat</code>, FastAPI calls <code>require_customer(request)</code> and passes its result in. That function reads the bearer token, checks its signature and expiry, and returns the customer, or raises a 401.</p>'],
])}
${pyNote('<p><strong>Inheritance.</strong> <code>class ChatRequest(BaseModel)</code> creates a new class based on an existing one. The new class gets everything the parent has (here: parsing, checking and turning itself into JSON) and adds its own fields. You will see the same pattern when CardVault’s fake model inherits from LangChain’s chat model class.</p>')}

<h2>Depends: checks that run before your code</h2>
${code({ title: 'app/shared/security.py', src: `
async def require_customer(request: Request) -> Customer:
    """FastAPI dependency for customer endpoints."""
    token = bearer_token(request)
    if token is None:
        raise AppError(401, "UNAUTHORIZED", "A customer bearer token is required", headers=BEARER)
` })}
<p>This lives in CardVault’s shared code, so every service checks customers the same way. <code>raise</code> stops the function with an error; CardVault’s <code>AppError</code> carries an HTTP status and an error code, and the shared error handler turns it into the JSON error body you see in the terminal below. Putting the check in a dependency means no endpoint can forget it: the agent’s chat function cannot even start without a verified customer.</p>
${keyIdea('<p>FastAPI checks <em>who</em> is calling (dependencies) and <em>what</em> they sent (pydantic models) before your function runs. Your function only ever sees a known customer and valid input.</p>')}

<h2>What the checks look like from outside</h2>
<p>These are real calls to the agent on a local CardVault.</p>
${terminal([
  ['curl -i -X POST localhost:8006/v1/chat -H "content-type: application/json" -d \'{"message": "hi"}\'', 'HTTP/1.1 401 Unauthorized\nwww-authenticate: Bearer\n\n{"error_code":"UNAUTHORIZED","message":"A customer bearer token is required","correlation_id":"b5d406c9-…"}'],
  ['curl -i -X POST localhost:8006/v1/chat -H "Authorization: Bearer $TOKEN" -H "content-type: application/json" -d \'{"message": ""}\'', 'HTTP/1.1 422 Unprocessable Entity\n\n{"error_code":"VALIDATION_ERROR","message":"Request validation failed","correlation_id":"491b1aba-…","details":[{"loc":["body","message"],"msg":"String should have at least 1 character","type":"string_too_short"}]}'],
  ['curl -i -X POST localhost:8006/v1/chat -H "Authorization: Bearer $TOKEN" -H "content-type: application/json" -d \'{"conversation_id": "not-a-uuid", "message": "hi"}\'', 'HTTP/1.1 422 Unprocessable Entity\n\n{"error_code":"VALIDATION_ERROR","message":"Request validation failed","correlation_id":"07876841-…","details":[{"loc":["body","conversation_id"],"msg":"Input should be a valid UUID, invalid character: found `n` at 0","type":"uuid_parsing"}]}'],
], 'Terminal (alice’s token in $TOKEN; headers and ids shortened with …)')}
<ul>
<li><strong>No token:</strong> <code>require_customer</code> raised the 401. The <code>www-authenticate: Bearer</code> header tells the client which kind of login is expected.</li>
<li><strong>Empty message:</strong> pydantic refused it against <code>min_length=1</code>. <code>loc</code> says where the problem is (the body’s <code>message</code> field) and <code>msg</code> says what is wrong.</li>
<li><strong>Bad id:</strong> refused against the <code>uuid.UUID</code> type.</li>
</ul>
<p>FastAPI’s own 422 body looks a little different; CardVault’s shared error handler reshapes it into the same <code>error_code</code>, <code>message</code>, <code>correlation_id</code> format every CardVault error uses, keeping pydantic’s details. The <code>correlation_id</code> ties the response to the service’s log lines for that request. In none of the three did the agent run or Claude get called, so they cost nothing.</p>

<h2>The documentation you get for free</h2>
<p>Because the routes and models are described in code, FastAPI publishes them as an <strong>OpenAPI</strong> document at <code>/openapi.json</code>, and an interactive page at <code>/docs</code> where you can try each endpoint. Here is how it describes <code>ChatRequest</code>, built from the class above:</p>
${code({ title: 'GET /openapi.json → components.schemas.ChatRequest (real output)', lang: 'json', src: `
{
  "properties": {
    "conversation_id": {
      "anyOf": [
        {"type": "string", "format": "uuid"},
        {"type": "null"}
      ],
      "title": "Conversation Id",
      "description": "Continue this conversation. Leave it out to start a new one."
    },
    "message": {
      "type": "string",
      "maxLength": 2000,
      "minLength": 1,
      "title": "Message",
      "description": "What the customer typed"
    }
  },
  "type": "object",
  "required": ["message"],
  "title": "ChatRequest"
}
` })}
<p>Every limit in the class (the UUID format, the 1 to 2,000 characters) appears in the document, so client teams and test tools read the same rules the server enforces.</p>

<h2>How the service is put together</h2>
<p>A file of routes is not yet a running service. <code>main.py</code> builds the app with CardVault’s shared <code>create_app</code>, which every service uses:</p>
${code({ title: 'app/services/agent/main.py (step 1)', src: `
app = create_app(
    ServiceSpec(
        name="agent",
        title="CardVault agent-service",
        routers=[api_router],
        uses_db=True,
        uses_kafka=False,
    )
)
` })}
<p><code>create_app</code> makes a <code>FastAPI</code> object, adds the routers, the shared error format, request logging and the <code>/health</code> and <code>/ready</code> endpoints, and, because <code>uses_db=True</code>, opens the database connection when the service starts. When the container starts, it first brings the database tables up to date, then starts uvicorn with this <code>app</code> on port 8006.</p>

${testerEye('<p>FastAPI gives you a free test list. Each field rule in a request model is a negative test (missing, wrong type, too short, too long, unknown id format), each dependency is an authorization test (no token, expired token, another customer’s resource), and <code>/openapi.json</code> is a contract you can check responses against. None of it needs the model: these tests run against the API with the fake model and are exact.</p>')}

${interview({
  say: `<p>“The agent runs behind a FastAPI service. Request and response bodies are pydantic models, so FastAPI validates input and returns 422 before my code runs. Authentication is a dependency, <code>Depends(require_customer)</code>, so every customer endpoint gets a verified customer or a 401. FastAPI generates the OpenAPI document from the same code, and uvicorn serves the app. The agent loop is just one function call inside the handler.”</p>`,
  qa: [
    ['What is a FastAPI dependency and why use one for auth?', '<p>A function FastAPI runs before the handler, passing its result in as a parameter. For auth it means the check is declared once and reused, and a handler cannot run without it. It is also easy to replace in tests.</p>'],
    ['Where does a 422 come from in FastAPI?', '<p>From request validation: the body, path or query parameters do not match the declared types or rules, for example a missing field, a wrong type or a string that is too long. FastAPI returns it automatically with details of each failing field; CardVault reshapes it into its common error format.</p>'],
    ['Why put a length limit on the chat message?', '<p>Every character becomes input tokens on every model call of the conversation, so an unlimited message is a cost and abuse risk. A limit in the request model refuses it before any model call is made.</p>'],
  ],
})}
`,
};
