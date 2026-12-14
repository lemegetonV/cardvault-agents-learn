import { figure, table, keyIdea, testerEye, interview, checkYourself } from '../../src/components.mjs';
import { codeWalk, w, predict, doIt } from '../../src/blocks.mjs';
import { agentLoop } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'You have the toy loop, the tools and the bank. Now read CardVault’s real loop: the function that turns one message from alice into one reply. It is written by hand, in plain Python, so you can see every step before a framework hides them later in the course.',
  body: `
<h2>The idea in one picture</h2>
${figure({ svg: agentLoop(), caption: 'One turn. After every model call the loop asks one question: did it ask for tools? The two red exits are a refusal and the safety limit.' })}
<p>This is the toy’s loop from <a href="/learn/agent-from-scratch/">An agent in 40 lines</a>, grown up. The model call is Think; running the tools and adding their results is Act and Observe. The real version adds three things the toy did not need: the customer’s token, a ${w('trace')} of every step, and more than one way to finish.</p>

<h2>See it in CardVault</h2>
<p>This is the heart of <code>run_turn</code>, the function that runs one ${w('turn')}. Click the numbers in order, or press Next. Scroll inside the code box if your screen is small.</p>
${codeWalk({
  title: 'app/services/agent/agent.py (step 1)',
  src: `
async def run_turn(
    model: ClaudeModel | FakeModel, history: list[dict], user_message: str, token: str
) -> Turn:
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
...
        turn.new_messages.append({"role": "assistant", "content": response.content})

        if response.stop_reason == "refusal":
            turn.reply = REFUSAL_REPLY
            return turn
        tool_uses = [block for block in response.content if block["type"] == "tool_use"]
        if not tool_uses:  # the model answered: the turn is done
            turn.reply = text_of(response.content) or NO_ANSWER_REPLY
            return turn

        results = []
        for call in tool_uses:
            tool_calls += 1
            started = time.monotonic()
            if tool_calls > MAX_TOOL_CALLS:
                result = {"error": "TOOL_LIMIT_REACHED"}
            else:
                result = await tools.run_tool(call["name"], call["input"], token)
...
            results.append(
                {"type": "tool_result", "tool_use_id": call["id"], "content": json.dumps(result)}
            )
        turn.new_messages.append({"role": "user", "content": results})

        if tool_calls > MAX_TOOL_CALLS:
...
            turn.reply = LIMIT_REPLY
...
            return turn
`,
  notes: [
    ['async def run_turn(', '<p>Four inputs: the model (Claude or the fake one, the loop does not care which), the chat so far (<code>history</code>), alice’s new message, and her login <code>token</code>. It returns a <code>Turn</code>: the reply, the new messages to save, and the trace.</p>'],
    ['turn.new_messages.append', '<p><code>Turn()</code> on the line above makes an empty result for this turn. alice’s message is added first, in the block format the Messages API uses: role <code>user</code>, content a list with one text block.</p>'],
    ['while True:', '<p>Repeat for ever. The only way out is one of the <code>return turn</code> lines below, which end the whole function.</p>'],
    ['started = time.monotonic()', '<p>Notes the time, so the trace can record how long the model call took.</p>'],
    ['response = await model.reply(', '<p><b>Think.</b> Every call sends the standing instructions, the <em>whole</em> chat (saved history plus this turn) and the three tool definitions. The model has no memory, so this is how it sees the tool result it asked for a moment ago.</p>'],
    ['turn.input_tokens += response.input_tokens', '<p>Running totals of ' + w('model tokens', 'tokens') + ', because one turn can make several model calls and each one costs money. <code>+=</code> means “add to what is already there”.</p>'],
    ['if response.stop_reason == "refusal":', '<p>Exit 1. If the model refused, alice gets a fixed polite sentence. <code>==</code> compares; a single <code>=</code> would assign.</p>'],
    ['tool_uses = [block for block', '<p>A <strong>list comprehension</strong>. Read it from the middle: “for each block in the reply, keep it if it is a tool request”. The loop trusts what the model actually asked for, not the stop reason alone.</p>'],
    ['if not tool_uses:', '<p>Exit 2, the normal one. No tool requests means the model answered, so its text is the reply (<code>text_of</code> joins the reply’s text blocks). <code>or NO_ANSWER_REPLY</code> covers the rare empty answer.</p>'],
    ['for call in tool_uses:', '<p><b>Act.</b> The model may ask for several tools at once, so each runs in turn, counted against the limit.</p>'],
    ['if tool_calls > MAX_TOOL_CALLS:', '<p>Over the limit of 8, the tool is not run: its result is the error <code>TOOL_LIMIT_REACHED</code> instead.</p>'],
    ['result = await tools.run_tool(', '<p>Runs the tool with alice’s token, passed down from the web request. This is the <code>run_tool</code> from <a href="/learn/agent-bank-apis/">What the bank sends back</a>.</p>'],
    ['turn.new_messages.append({"role": "user", "content": results})', '<p><b>Observe.</b> All the tool results go back in one message, each tagged with the id of its request. Then the loop goes round to Think.</p>'],
    ['turn.reply = LIMIT_REPLY', '<p>Exit 3, the safety limit. After 8 tool calls (<code>MAX_TOOL_CALLS</code>) the next request is not run; alice gets “Sorry, I could not finish looking that up. Please try a simpler question.”</p>'],
  ],
})}
<p>Lines marked <code>...</code> were left out to keep the walk short. Most write each step to the trace; the last also saves the limit reply to the chat. The <b>Full file</b> link above the code shows every line.</p>

<h2>Three ways to finish</h2>
${table(['Exit', 'When', 'alice sees'], [
  ['an answer', 'the model asked for no tools', 'the model’s own words'],
  ['a refusal', 'stop reason is `refusal`', '“Sorry, I can’t help with that request.”'],
  ['the limit', 'more than 8 tool calls in one turn', '“Sorry, I could not finish looking that up. Please try a simpler question.”'],
])}
${predict('A model asks for one tool per reply, again and again, and never answers. How many tools actually run before the turn ends?', '<p>Eight. The ninth request is counted, found to be over the limit, and answered with <code>{"error": "TOOL_LIMIT_REACHED"}</code> instead of running. The trace then shows 9 tool calls, the last one an error. CardVault’s smoke tests check exactly this.</p>')}
${keyIdea('<p>The model only proposes; the loop decides. It runs the tools, enforces the limit, picks the fallback replies and records every step. That is why the loop, not the prompt, is where an agent’s guarantees live.</p>')}

<h2>What the trace adds up to</h2>
<p>When the turn ends, the trace holds one entry per model call and per tool call, plus totals: how many tool calls, tokens in and out, the cost in dollars from a price table, and how long the turn took. It is saved with the turn. You will read a real one on the next page.</p>
${testerEye('<p>Every exit of the loop is a test case: a normal answer, a refusal, an empty answer, a tool error and the limit. With a real model most of these are hard to cause on purpose. With a scripted model each one is a single request, which is exactly how CardVault tests them.</p>')}

${checkYourself([
  {
    q: 'Why does every model call send `history + turn.new_messages`, and not only the newest message?',
    options: ['To make the call cheaper', 'Because the model has no memory between calls', 'Because the API needs at least two messages', 'To check the token'],
    answer: 1,
    why: '<p>The model sees only what each call sends. Leave out the earlier messages and it forgets the question and the tool results. Sending more makes a call more expensive, not cheaper.</p>',
  },
  {
    q: 'The model’s reply has stop reason `end_turn` and also one `tool_use` block. What does the loop do?',
    options: ['Returns the text as the reply', 'Runs the tool', 'Raises an error', 'Ends with the refusal reply'],
    answer: 1,
    why: '<p>The loop builds <code>tool_uses</code> from the content blocks, not from the stop reason. There is a tool request, so it runs the tool and goes round again.</p>',
  },
])}

${doIt({
  task: '<p>Write down, in order, the entries the trace would hold for alice’s “Why was my last payment declined?”, where the model asked for <code>list_wallet_transactions</code>, then <code>list_cards</code>, then answered.</p>',
  hint: '<p>There is one entry for each model call and one for each tool call. Count the model calls: one before each tool request, and one more for the answer.</p>',
  answer: '<ol><li>model call, stop reason <code>tool_use</code></li><li>tool call <code>list_wallet_transactions</code>, with a short summary of the result, <code>1 items</code></li><li>model call, stop reason <code>tool_use</code></li><li>tool call <code>list_cards</code></li><li>model call, stop reason <code>end_turn</code></li></ol><p>Three model calls and two tool calls. The totals add up the tokens of all three model calls.</p>',
})}

${interview({
  say: `<p>“The loop sends the whole conversation and the tool definitions to the model. If it answers with text, that is the reply. If it asks for tools, the loop runs them with the customer’s token, sends the results back and calls the model again. A turn is capped at 8 tool calls, refusals and empty answers get fixed replies, and every model call and tool call goes into a trace with tokens, cost and time.”</p>`,
  qa: [
    ['How do you stop an agent looping for ever?', '<p>A hard limit in code on tool calls per turn, here 8, with a fixed reply when it is reached. You can add a time or cost budget too. The limit must be in the loop, because a prompt cannot guarantee the model stops.</p>'],
    ['Why write the loop by hand before using a framework?', '<p>So you know what the framework does for you. Frameworks such as LangGraph add saved state, pauses for human approval and branching, but underneath they run this same loop, which makes their errors and traces easy to read.</p>'],
  ],
})}
`,
};
