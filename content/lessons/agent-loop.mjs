import { figure, code, keyIdea, testerEye, interview, table, lines, pyNote } from '../../src/components.mjs';
import { agentLoop } from '../diagrams/agents.mjs';

export default {
  minutes: 10,
  lede: 'You have met the model call and the tools. The agent loop is the short piece of code that joins them: call the model, run any tools it asks for, call it again, until it answers. CardVault’s loop is written by hand, in about 80 lines, so you can see every step before a framework hides them.',
  youWill: 'You will be able to read agent.py line by line, explain each way a turn can end, and say what the trace records and why.',
  body: `
<h2>The loop as a picture</h2>
${figure({ svg: agentLoop(), caption: 'One turn. The gold question is asked after every model call; the red exit is the safety limit.' })}
<p>This is the toy agent’s loop from <a href="/learn/agent-from-scratch/">An agent in 40 lines</a>, grown up: step 1 below is Think, step 3 is Act and Observe. The file’s own opening comment says it in three lines:</p>
${code({ title: 'app/services/agent/agent.py (step 1)', src: `
"""The agent loop: how one customer message becomes one reply.

1. Send the conversation so far, plus the tool definitions, to the model.
2. If the model answers with text, that is the reply: stop.
3. If the model asks for tools, run each one, send the results back, and go to 1.
` })}

<h2>What a turn produces</h2>
<p>Before the loop, the file defines what it returns. A <strong>dataclass</strong> is a Python class that mostly holds data: you list the fields with their types, and Python writes the constructor for you.</p>
${code({ title: 'app/services/agent/agent.py (step 1)', src: `
@dataclass
class Turn:
    """The result of one turn: the reply, the new messages to store, and the trace."""

    reply: str = ""
    new_messages: list[dict[str, Any]] = field(default_factory=list)
    steps: list[dict[str, Any]] = field(default_factory=list)
    input_tokens: int = 0
    output_tokens: int = 0
` })}
${table(['Field', 'Holds'], [
  ['`reply`', 'the text the customer will see'],
  ['`new_messages`', 'every message added this turn: the customer’s, the model’s, the tool results. api.py stores them so the next turn can resend them'],
  ['`steps`', 'one entry per model call and per tool call: the trace'],
  ['`input_tokens`, `output_tokens`', 'totals for the turn, for cost'],
])}
${lines([
  ['@dataclass', '<p>A <strong>decorator</strong>: a line starting with <code>@</code> placed above a function or class to add behaviour to it. <code>@dataclass</code> reads the fields listed below and writes the <code>__init__</code> for you, so <code>Turn()</code> or <code>Turn(reply="Hi")</code> just work.</p>'],
  ['reply: str = ""', '<p>A field: its name, its type (<code>str</code>, text) and its starting value (an empty string).</p>'],
  ['list[dict[str, Any]]', '<p>The type “a list of dictionaries whose keys are strings and whose values can be anything”. <code>Any</code> means any type.</p>'],
  ['input_tokens: int = 0', '<p>A whole number (<code>int</code>) starting at 0.</p>'],
])}
<p><code>field(default_factory=list)</code> gives each <code>Turn</code> its own new empty list. (Writing <code>= []</code> would make every turn share one list, a classic Python trap.)</p>

<h2>Think: call the model</h2>
${code({ title: 'app/services/agent/agent.py (step 1)', src: `
    turn = Turn()
    turn.new_messages.append({"role": "user", "content": [{"type": "text", "text": user_message}]})
    tool_calls = 0

    while True:
        started = time.monotonic()
        response = await model.reply(
            SYSTEM_PROMPT, history + turn.new_messages, tools.TOOL_DEFINITIONS
        )
        turn.input_tokens += response.input_tokens
        turn.output_tokens += response.output_tokens
` })}
${lines([
  ['turn = Turn()', '<p>Creates an empty result for this turn, using the dataclass above.</p>'],
  ['turn.new_messages.append({...})', '<p><code>.append</code> adds one item to the end of a list. The item is the customer’s message as a dictionary, in the Messages API format: role <code>user</code>, content a list holding one text block.</p>'],
  ['tool_calls = 0', '<p>A counter for this turn, checked against the limit later.</p>'],
  ['while True:', '<p>A loop that repeats the indented block for ever. The only way out is a <code>return</code>, which ends the whole function.</p>'],
  ['history + turn.new_messages', '<p><code>+</code> on two lists makes one new list: the stored conversation followed by this turn’s messages.</p>'],
  ['turn.input_tokens += response.input_tokens', '<p><code>+=</code> means “add to what is already there”, a running total.</p>'],
])}
<ul>
<li>The customer’s message is added first, in the same block format the API uses.</li>
<li><code>while True:</code> repeats forever until a <code>return</code> leaves the function. Every exit is one of the <code>return turn</code> lines below.</li>
<li>Each call sends the <strong>whole</strong> conversation: the stored <code>history</code> plus everything added this turn. The model has no memory, so this is how it “remembers” the tool result it asked for a moment ago.</li>
<li>Tokens are added up across calls, because one turn can make several.</li>
</ul>
<p>Straight after, the call is written to the trace (stop reason, tokens, time) and the model’s answer is added to the conversation as an <code>assistant</code> message.</p>

<h2>Three ways to finish</h2>
${code({ title: 'app/services/agent/agent.py (step 1)', src: `
        if response.stop_reason == "refusal":
            turn.reply = REFUSAL_REPLY
            return turn
        tool_uses = [block for block in response.content if block["type"] == "tool_use"]
        if not tool_uses:  # the model answered: the turn is done
            turn.reply = text_of(response.content) or NO_ANSWER_REPLY
            return turn
` })}
${lines([
  ['if response.stop_reason == "refusal":', '<p><code>==</code> compares two values (a single <code>=</code> assigns one). If the model refused, the turn ends here.</p>'],
  ['[block for block in response.content if block["type"] == "tool_use"]', '<p>A <strong>list comprehension</strong>, read from the middle: “for each <code>block</code> in the content, keep it if its type is <code>tool_use</code>, and make a list of the kept ones”. It is a short form of a <code>for</code> loop that appends to a list.</p>'],
  ['if not tool_uses:', '<p>An empty list counts as false, so <code>not tool_uses</code> is true when the model asked for no tools.</p>'],
  ['text_of(response.content) or NO_ANSWER_REPLY', '<p><code>text_of</code> joins the text blocks into one string. <code>or</code> picks the right-hand value when the left one is empty.</p>'],
])}
<p>Then:</p>
<ul>
<li>If the model <strong>refused</strong>, the customer gets a fixed polite sentence.</li>
<li>If it asked for <strong>no tools</strong>, its text is the answer and the turn ends. <code>NO_ANSWER_REPLY</code> covers the rare case of an empty answer.</li>
<li>Otherwise it wants tools, and the loop carries on.</li>
</ul>
<p>The loop checks for <code>tool_use</code> blocks instead of trusting <code>stop_reason</code> alone. What matters is what the model actually asked for.</p>

<h2>Act and observe: run the tools</h2>
${code({ title: 'app/services/agent/agent.py (step 1)', src: `
        results = []
        for call in tool_uses:
            tool_calls += 1
            started = time.monotonic()
            if tool_calls > MAX_TOOL_CALLS:
                result = {"error": "TOOL_LIMIT_REACHED"}
            else:
                result = await tools.run_tool(call["name"], call["input"], token)
` })}
${lines([
  ['results = []', '<p>An empty list to collect one result per tool.</p>'],
  ['for call in tool_uses:', '<p>Runs the indented block once for each tool request, with <code>call</code> holding the current one, a dictionary like <code>{"name": "list_cards", "input": {}, "id": "toolu_…"}</code>.</p>'],
  ['if tool_calls > MAX_TOOL_CALLS: … else: …', '<p>Over the limit, the tool is not run and the result is an error. Otherwise <code>run_tool</code> (from the tools lesson) runs it with the customer’s token.</p>'],
  ['call["name"], call["input"]', '<p>Square brackets with a key read one value from a dictionary. Unlike <code>.get</code>, this fails if the key is missing, which is fine here because the API always sends both.</p>'],
])}
<p>The model may ask for several tools at once, so each one is run in turn. Each gets the customer’s <code>token</code>, passed down from api.py. After the run, the call is added to the trace with its name, input and a short summary of the result, such as <code>"1 items"</code>. Then every result is sent back in one <code>user</code> message, each <code>tool_result</code> tagged with the <code>tool_use_id</code> it answers, so the model can match answers to questions.</p>

<h2>The safety limit</h2>
${code({ title: 'app/services/agent/agent.py (step 1)', src: `
        if tool_calls > MAX_TOOL_CALLS:
            # Stop here. The stored conversation still ends with an assistant message, so
            # the next turn can carry on normally.
            turn.reply = LIMIT_REPLY
            turn.new_messages.append(
                {"role": "assistant", "content": [{"type": "text", "text": LIMIT_REPLY}]}
            )
            return turn
` })}
<p><code>MAX_TOOL_CALLS</code> is 8. A model that keeps asking for tools, because it is confused or because something in the data has misled it, would otherwise loop until the bill or the timeout stopped it. The ninth call is not run: it gets the error result <code>TOOL_LIMIT_REACHED</code>, and the customer gets “Sorry, I could not finish looking that up.” The fixed assistant message at the end keeps the stored conversation in a valid shape for the next turn.</p>
${keyIdea('<p>The model only proposes; the loop decides. It runs the tools, enforces the limit, picks the fallback replies and records every step. That is why the loop, not the prompt, is where an agent’s guarantees live.</p>')}

<h2>What the trace adds up to</h2>
<p>When the turn ends, api.py calls <code>turn.trace(model, latency_ms)</code>, which returns the steps with totals: how many tool calls, tokens in and out, <code>cost_usd</code> from the price table, and the time the turn took. That dictionary is stored with the turn, and the next lesson reads a real one.</p>

${testerEye('<p>Every exit of the loop is a test case: a normal answer, a refusal, an empty answer, a tool error, and the limit. With a real model most of them are hard to cause on purpose. With a scripted model they are one request each, which is exactly how CardVault tests them.</p>')}

${interview({
  say: `<p>“The loop sends the whole conversation and the tool definitions to the model. If it answers with text, that is the reply. If it asks for tools, the loop runs them with the customer’s token, sends the results back and calls the model again. A turn is capped at 8 tool calls, refusals and empty answers get fixed replies, and every model call and tool call goes into a trace with tokens, cost and latency.”</p>`,
  qa: [
    ['How do you stop an agent looping forever?', '<p>A hard limit in code on tool calls per turn, here 8, with a fixed reply when it is reached. You can add a time or cost budget too. The limit must be in the loop, because a prompt cannot guarantee the model stops.</p>'],
    ['Why record a trace for every turn?', '<p>The reply alone does not show how it was reached. The trace shows which tools ran, with what input, and what it cost, so you can debug a wrong answer, measure cost and latency, and let evaluations check the steps, for example that the right tool was used.</p>'],
    ['Why write the loop by hand before using a framework?', '<p>So you know what the framework does for you. Frameworks such as LangGraph add saved state, pauses for human approval and branching, but underneath they run this same loop. Knowing it makes framework errors and traces easy to read.</p>'],
  ],
})}
`,
};
