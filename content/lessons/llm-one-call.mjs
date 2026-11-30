import { figure, code, keyIdea, testerEye, interview, table, lines, pyNote } from '../../src/components.mjs';
import { oneCall } from '../diagrams/agents.mjs';

export default {
  minutes: 10,
  lede: 'Every agent, however clever it looks, is built from one repeated action: send some text to the model and read what comes back. This lesson takes that one call apart, using the exact code CardVault’s assistant runs, and shows what it costs.',
  youWill: 'You will be able to read a call to the Claude Messages API, name each part of the request and the response, and work out its cost.',
  body: `
<h2>One request, one response</h2>
<p>Claude is reached over the internet through the <strong>Messages API</strong>: an HTTP endpoint, like the CardVault APIs you already know, that takes JSON and returns JSON. Instead of writing the HTTP yourself, you use Anthropic’s <strong>Python SDK</strong> (software development kit), the <code>anthropic</code> library. It builds the request, adds your API key, retries on temporary errors and turns the JSON answer into Python objects.</p>
${figure({ svg: oneCall(), caption: 'What travels in each direction. Green is CardVault’s code; Claude is an outside service.' })}

<h2>The smallest call</h2>
<p>Here is a complete call, outside CardVault, so every part is visible:</p>
${code({ title: 'Example · first_call.py', src: `
import anthropic

client = anthropic.Anthropic()  # reads the key from ANTHROPIC_API_KEY

response = client.messages.create(
    model="claude-haiku-5-5",
    max_tokens=1000,
    system="You are a friendly bank support assistant. Answer in two sentences.",
    messages=[
        {"role": "user", "content": "What does a declined payment mean?"},
    ],
)

print(response.content[0].text)
print(response.stop_reason, response.usage.input_tokens, response.usage.output_tokens)
` })}
${lines([
  ['import anthropic', '<p>Loads the <code>anthropic</code> library so this file can use it. Python code is shared in <strong>modules</strong>; <code>import</code> makes one available under its name.</p>'],
  ['client = anthropic.Anthropic()', '<p>Creates a <strong>client</strong>, an object that knows how to talk to the API, and stores it in the variable <code>client</code>. The brackets <em>call</em> <code>Anthropic</code>, which builds a new object. It reads your secret key from the environment variable <code>ANTHROPIC_API_KEY</code>, so the key never appears in code. Everything after <code>#</code> is a comment for humans.</p>'],
  ['client.messages.create(...)', '<p>The dots walk into the object: the client has a <code>messages</code> part, which has a <code>create</code> method (a function that belongs to an object). Calling it sends one HTTP request and waits for the answer.</p>'],
  ['model="claude-haiku-5-5",', '<p>A <strong>keyword argument</strong>: <code>name=value</code> inside a call. Naming each argument makes the call readable, and their order does not matter. <code>model</code> picks which Claude model answers.</p>'],
  ['max_tokens=1000,', '<p>A ceiling on the length of the answer. The model stops if it reaches it, mid-sentence if need be.</p>'],
  ['system="You are a friendly…"', '<p>The <strong>system prompt</strong>: standing instructions that apply to the whole conversation. Text in quotes is a <strong>string</strong>.</p>'],
  ['messages=[{"role": …, "content": …}]', '<p>The conversation so far. Square brackets make a <strong>list</strong> (an ordered row of values); curly brackets make a <strong>dictionary</strong> (pairs of <code>"key": value</code>, like a JSON object). Each message has a <code>role</code>, either <code>"user"</code> (the person) or <code>"assistant"</code> (the model), and its <code>content</code>.</p>'],
  ['response.content[0].text', '<p><code>[0]</code> takes the first item of the <code>content</code> list (Python counts from 0), and <code>.text</code> reads its text. <code>print</code> writes it to the terminal.</p>'],
])}

<h2>What comes back</h2>
<p>The response is an object with three parts you will use all the time:</p>
${table(['Field', 'What it holds'], [
  ['`content`', 'a list of **content blocks**. A `text` block holds words. Later you will meet `tool_use` blocks, where the model asks your code to run a tool, and `thinking` blocks, where the model reasoned before answering.'],
  ['`stop_reason`', 'why it stopped: `end_turn` (finished), `tool_use` (wants a tool run), `max_tokens` (hit the ceiling) or `refusal` (declined the request)'],
  ['`usage`', 'how many tokens went in (`input_tokens`) and came out (`output_tokens`)'],
])}
${keyIdea('<p>The API has no memory. Each call is independent, so to continue a conversation you send the whole conversation again, with the model’s last answer added as an <code>assistant</code> message.</p>')}

<h2>The same call inside CardVault</h2>
<p>CardVault’s assistant makes the same call in <code>llm.py</code>, wrapped in a small <strong>class</strong> so the rest of the code can simply ask “model, reply to this”. (A code title ending in “(step 1)” shows the first, hand-written version of the assistant, which the modules before LangGraph teach. The LangGraph module explains what changed after it.)</p>
${code({ title: 'app/services/agent/llm.py (step 1)', src: `
class ClaudeModel:
    def __init__(self, model: str) -> None:
        self.model = model
        self.client = anthropic.AsyncAnthropic()  # reads ANTHROPIC_API_KEY

    async def reply(self, system: str, messages: list[dict], tools: list[dict]) -> ModelReply:
        response = await self.client.messages.create(
            model=self.model,
            max_tokens=4000,
            system=system,
            messages=messages,
            tools=tools,
            # Support chat needs quick, short answers: low effort means less thinking.
            output_config={"effort": "low"},
        )
` })}
${lines([
  ['class ClaudeModel:', '<p>Defines a <strong>class</strong>: a blueprint for objects that hold some data and the functions that work on it. Everything indented below belongs to it.</p>'],
  ['def __init__(self, model: str) -> None:', '<p><code>def</code> defines a function. <code>__init__</code> is the special one Python runs when you create an object, as in <code>ClaudeModel("claude-haiku-5-5")</code>. <code>self</code> is the new object itself. <code>model: str</code> is a <strong>type hint</strong>: a note that <code>model</code> should be a string. <code>-> None</code> says the function returns nothing. Python does not enforce hints; they help readers and tools.</p>'],
  ['self.model = model', '<p>Stores the model name <em>on the object</em>, so its other methods can read it later as <code>self.model</code>.</p>'],
  ['anthropic.AsyncAnthropic()', '<p>The <strong>async</strong> version of the client from the example above. Same methods, but they are awaited (see the note below).</p>'],
  ['async def reply(self, system, messages, tools) -> ModelReply:', '<p>The one method the agent uses. It takes the system prompt, the conversation and the tool list, and returns a <code>ModelReply</code>. <code>list[dict]</code> in the full signature means “a list of dictionaries”.</p>'],
  ['response = await self.client.messages.create(', '<p>The same call as before, with <code>await</code> in front and two new arguments, explained next.</p>'],
])}
${pyNote('<p><strong><code>async</code> and <code>await</code>.</strong> A call to Claude takes a second or more, mostly spent waiting for the network. A function declared with <code>async def</code> can pause at each <code>await</code>, and while it waits the service gets on with other customers’ requests. Read <code>await</code> as “wait here until this finishes, and let others work meanwhile”. You can only <code>await</code> inside an <code>async def</code>, which is why async spreads: the loop, the tools and the endpoint are all <code>async</code> too.</p>')}
<p>Two things are new. <code>tools</code> lists what the model may ask CardVault to do; the next module is about them. <code>output_config={"effort": "low"}</code> sets how hard the model thinks before it answers. More effort means better reasoning on hard problems, but more tokens and a longer wait. A support chat wants quick, short answers, so CardVault chooses low.</p>
<p>The method then copies what it needs into a small <code>ModelReply</code> object: the content blocks as plain dictionaries, the stop reason and the token counts. It keeps every block, thinking blocks included, because the API needs them sent back unchanged in the next call of the same conversation.</p>

<h2>What one call costs</h2>
<p>Price is per million tokens, and output costs more than input. CardVault keeps the prices in a table and works out each call’s cost:</p>
${code({ title: 'app/services/agent/llm.py (step 1)', src: `
PRICES = {
    "claude-opus-5-5": (4.00, 20.00),
    "claude-sonnet-5-5": (2.00, 10.00),
    "claude-haiku-5-5": (0.10, 0.50),
    "fake": (0.0, 0.0),
}
...
def cost_usd(model: str, input_tokens: int, output_tokens: int) -> float:
    input_price, output_price = PRICES.get(model, (0.0, 0.0))
    return round((input_tokens * input_price + output_tokens * output_price) / 1_000_000, 6)
` })}
${lines([
  ['PRICES = { "…": (4.00, 20.00), … }', '<p>A dictionary from model name to its two prices. <code>(4.00, 20.00)</code> is a <strong>tuple</strong>: a fixed pair of values, here the input price and the output price per million tokens. Names in capitals mark a value that never changes (a constant).</p>'],
  ['input_price, output_price = PRICES.get(model, (0.0, 0.0))', '<p><code>.get(key, default)</code> looks the model up and returns the default when it is missing, instead of failing. Two names on the left <strong>unpack</strong> the pair: the first value goes to <code>input_price</code>, the second to <code>output_price</code>.</p>'],
  ['… / 1_000_000', '<p>Underscores in a number are only for reading: <code>1_000_000</code> is one million. Prices are per million tokens, so the total is divided by it.</p>'],
  ['round(…, 6)', '<p>Rounds to 6 decimal places, enough for fractions of a cent.</p>'],
])}
<p>A worked example: a call that sends 2,000 tokens and gets 150 back. On <code>claude-opus-5-5</code> it costs 2,000 × $4 / 1,000,000 + 150 × $20 / 1,000,000 = $0.008 + $0.003 = <strong>$0.011</strong>, about a cent. On <code>claude-haiku-5-5</code>, CardVault’s default, the same call costs 2,000 × $0.10 / 1,000,000 + 150 × $0.50 / 1,000,000 = $0.0002 + $0.000075 = <strong>$0.000275</strong>, forty times less. Both sound tiny, but an agent makes several calls per question, and an evaluation runs hundreds of questions several times each, so the choice of model is a real cost decision.</p>

${testerEye('<p>Every call has a cost and a wait time, and both appear in CardVault’s trace for each turn. Treat them like response time in a performance test: something you measure, set a budget for, and check does not creep up when someone changes the prompt or the model.</p>')}

${interview({
  say: `<p>“A model call is an HTTP request to the Messages API. I send the model name, a system prompt with the standing instructions, the conversation as a list of user and assistant messages, the tools it may use and a token ceiling. It returns content blocks, a stop reason and token usage. The API keeps no state, so the app stores the conversation and resends it. Cost is per token, output dearer than input, so I track tokens and cost per turn.”</p>`,
  qa: [
    ['What is the difference between the system prompt and a user message?', '<p>The system prompt holds the operator’s standing instructions for the whole conversation, such as the assistant’s role and rules. User messages are what the customer typed. The model gives the system prompt more weight, which is why rules go there and not in the chat.</p>'],
    ['What does stop_reason tell you, and why test for it?', '<p>Why the model stopped: finished, wants a tool, hit max_tokens or refused. Code must handle each one. A test should cover, for example, that a refusal gives the customer a polite fixed reply instead of an empty message.</p>'],
    ['How would you keep the API key safe?', '<p>Never in code or the repo. Locally in a git-ignored <code>.env</code> file, in CI as a secret, on a server in its environment file. The SDK reads it from <code>ANTHROPIC_API_KEY</code>. Add a spend limit on the key so a bug cannot run up a large bill.</p>'],
  ],
})}
`,
};
