import { figure, code, keyIdea, testerEye, interview, table } from '../../src/components.mjs';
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
<ul>
<li><code>anthropic.Anthropic()</code> creates a <strong>client</strong>, an object that knows how to talk to the API. It reads your secret key from the environment variable <code>ANTHROPIC_API_KEY</code>, so the key never appears in code.</li>
<li><code>model</code> picks which Claude model answers.</li>
<li><code>max_tokens</code> is a ceiling on the length of the answer. The model stops if it reaches it, mid-sentence if need be.</li>
<li><code>system</code> is the <strong>system prompt</strong>: standing instructions that apply to the whole conversation.</li>
<li><code>messages</code> is the conversation so far, as a list of dictionaries. Each has a <code>role</code>, either <code>"user"</code> (the person) or <code>"assistant"</code> (the model), and its <code>content</code>.</li>
</ul>

<h2>What comes back</h2>
<p>The response is an object with three parts you will use all the time:</p>
${table(['Field', 'What it holds'], [
  ['`content`', 'a list of **content blocks**. A `text` block holds words. Later you will meet `tool_use` blocks, where the model asks your code to run a tool, and `thinking` blocks, where the model reasoned before answering.'],
  ['`stop_reason`', 'why it stopped: `end_turn` (finished), `tool_use` (wants a tool run), `max_tokens` (hit the ceiling) or `refusal` (declined the request)'],
  ['`usage`', 'how many tokens went in (`input_tokens`) and came out (`output_tokens`)'],
])}
${keyIdea('<p>The API has no memory. Each call is independent, so to continue a conversation you send the whole conversation again, with the model’s last answer added as an <code>assistant</code> message.</p>')}

<h2>The same call inside CardVault</h2>
<p>CardVault’s assistant makes this call in <code>llm.py</code>. It uses the <strong>async</strong> client: <code>async def</code> and <code>await</code> let the service wait for Claude’s answer without holding up other customers’ requests. Read <code>await</code> as “wait here until this finishes”.</p>
${code({ title: 'app/services/agent/llm.py', src: `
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
<p>Two things are new. <code>tools</code> lists what the model may ask CardVault to do; the next module is about them. <code>output_config={"effort": "low"}</code> sets how hard the model thinks before it answers. More effort means better reasoning on hard problems, but more tokens and a longer wait. A support chat wants quick, short answers, so CardVault chooses low.</p>
<p>The method then copies what it needs into a small <code>ModelReply</code> object: the content blocks as plain dictionaries, the stop reason and the token counts. It keeps every block, thinking blocks included, because the API needs them sent back unchanged in the next call of the same conversation.</p>

<h2>What one call costs</h2>
<p>Price is per million tokens, and output costs more than input. CardVault keeps the prices in a table and works out each call’s cost:</p>
${code({ title: 'app/services/agent/llm.py', src: `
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
