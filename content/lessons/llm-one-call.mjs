import { figure, table, keyIdea, testerEye, interview, checkYourself } from '../../src/components.mjs';
import { chat, runPy, codeWalk, w, predict, doIt } from '../../src/blocks.mjs';
import { oneCall } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'Every agent is built from one repeated action: send a request to the model and read what comes back. This page opens that single call, shows why your code must resend the whole chat each time, and walks through CardVault’s real call to Claude.',
  body: `
<h2>A moment in the chat</h2>
<p>Watch what happens when alice asks a follow-up question. Press <b>Next message</b> to play it through.</p>
${chat([
  ['you', 'Why was my payment to Tailspin Air declined?'],
  ['bot', 'It was declined because your debit card ending 2045 had $1,579.28 available, and the payment was $90,215.75.'],
  ['you', 'How much more would I have needed?'],
  ['note', 'Claude remembers nothing from the first reply. Your code sends all three messages again, so the question makes sense.'],
  ['bot', 'About $88,636.47 more: the payment was $90,215.75 and the card had $1,579.28 available.'],
], { play: true, caption: 'The follow-up works only because the app keeps the history and resends it on every call.' })}

<h2>The idea in one picture</h2>
<p>Your code talks to Claude through the <strong>Messages API</strong>, an ${w('api', 'API')} on the internet that takes ${w('json', 'JSON')} and returns JSON. Anthropic’s Python library, the <strong>SDK</strong> (software development kit), makes the HTTP request, sends your API key and turns the reply into Python objects.</p>
${figure({ svg: oneCall(), caption: 'What travels in each direction. Green is CardVault’s code; Claude is an outside service.' })}
<p>Each request sends five main fields: <code>model</code> (CardVault uses <code>claude-haiku-5-5</code>), <code>max_tokens</code> (a ceiling on the reply’s length), <code>system</code> (the ${w('system prompt')}), <code>messages</code> (the chat so far, as <code>user</code> and <code>assistant</code> turns) and, optionally, <code>tools</code> (the subject of <a href="/learn/agent-tool-use/">How a model asks for a tool</a>).</p>
<p>You can also set how much time Claude spends thinking before it answers, with <code>output_config={"effort": …}</code>: <code>low</code>, <code>medium</code>, <code>high</code>, <code>xhigh</code> or <code>max</code>. Haiku 5.5 uses <code>medium</code> unless told otherwise; CardVault sets <code>low</code>, so Claude spends less time thinking and support replies stay quick.</p>
${table(['Response field', 'What it holds'], [
  ['`content`', 'a list of **content blocks**, such as `text` for words, or `tool_use` when Claude wants a tool run'],
  ['`stop_reason`', 'why it stopped: `end_turn`, `tool_use`, `max_tokens`, `stop_sequence`, `pause_turn` or `refusal`'],
  ['`usage`', 'how many tokens went in (`input_tokens`) and came out (`output_tokens`)'],
])}
${keyIdea('<p>The Messages API is stateless: it keeps no memory between calls. Your code adds each reply and each new message to <code>messages</code>, and sends the whole list every time.</p>')}

<h2>Try it small</h2>
<p>This program needs no API key. It uses a ${w('dictionary')} shaped like a real response, reads the text, the stop reason and the token counts, then grows <code>messages</code> ready for the next call. Press <b>Run</b>.</p>
${runPy({
  file: 'toy_messages.py',
  output: `Reply:       It was declined because your debit card ending 2045 had $1,579.28 available.
Stop reason: end_turn
Tokens:      180 in, 18 out
Messages now: 3
 - user
 - assistant
 - user`,
  task: '<p>Press <b>Change the code</b>. Put <code># </code> at the start of the line (a <code>#</code> turns the rest of a line into a comment, which Python skips) <code>messages.append({"role": "assistant", …})</code>, then press <b>Run</b>. What does <code>Messages now:</code> print, and what would Claude be missing on the next call?</p>',
})}
${predict('What happens if you send Claude only `[{"role": "user", "content": "How much more would I have needed?"}]`, leaving out the first two messages?', '<p>Claude cannot know what payment or card alice means. The API keeps no memory, so unless the earlier messages are sent again, the Tailspin Air payment does not exist for it. It would ask, or worse, guess.</p>')}

<h2>See it in CardVault</h2>
<p>CardVault wraps the real call in one small class, so the rest of the assistant simply writes <code>await model.reply(…)</code>. Click a number, or press <b>Next</b>.</p>
${codeWalk({
  title: 'app/services/agent/llm.py (step 1)',
  src: `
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
        return ModelReply(
            # Keep every block (thinking blocks too): the API needs them back unchanged
            # on the next request of the same conversation.
            content=[b.model_dump(mode="json", exclude_none=True) for b in response.content],
            stop_reason=response.stop_reason or "end_turn",
            input_tokens=response.usage.input_tokens,
            output_tokens=response.usage.output_tokens,
            model=self.model,
        )
`,
  notes: [
    ['class ClaudeModel:', '<p>A class that keeps the model name and the SDK client together behind one simple <code>reply</code> method.</p>'],
    ['self.client = anthropic.AsyncAnthropic()', '<p>The SDK’s async client. It reads the secret key from the environment variable <code>ANTHROPIC_API_KEY</code>, so the key never sits in the code.</p>'],
    ['async def reply(', '<p><code>async</code> and <code>await</code> (from <a href="/learn/py-async/">async and await</a>) let the service serve other customers while it waits for Claude.</p>'],
    ['max_tokens=4000,', '<p>The length ceiling for one reply. If Claude reaches it, the reply stops there with stop reason <code>max_tokens</code>.</p>'],
    ['output_config={"effort": "low"},', '<p>Replaces Haiku 5.5’s default effort, <code>medium</code>, with <code>low</code>: less thinking, faster support replies.</p>'],
    ['content=[b.model_dump(', '<p>A list comprehension that turns each SDK block into a plain dictionary, keeping every block so it can be sent back unchanged next time.</p>'],
    ['stop_reason=response.stop_reason or "end_turn",', '<p>Records why Claude stopped, with <code>"end_turn"</code> as a fallback if the field is empty.</p>'],
    ['input_tokens=response.usage.input_tokens,', '<p>Copies both token counts, so the trace can work out the cost, as <a href="/learn/llm-cost/">What a call costs</a> shows.</p>'],
  ],
})}
${testerEye('<p>Every <code>stop_reason</code> is a path your code must handle. Good tests check that <code>refusal</code> gives alice a polite fixed reply instead of a blank one, and that a reply cut short by <code>max_tokens</code> does not break anything.</p>')}

${checkYourself([
  {
    q: 'Why does CardVault resend earlier messages on the second turn of a chat?',
    options: [
      'To use fewer input tokens',
      'Because the Messages API is stateless and keeps no memory',
      'Because `claude-haiku-5-5` forgets only tool calls',
      'Because the SDK rejects a one-item `messages` list',
    ],
    answer: 1,
    why: '<p>The API keeps nothing between requests, so the app owns the history. Resending uses more input tokens, not fewer; it applies to every model and every kind of message; and a one-item list is fine for the first turn.</p>',
  },
  {
    q: 'Claude replies with `stop_reason` set to `"max_tokens"`. What happened?',
    options: [
      'Claude finished its answer normally',
      'Claude asked your code to run a tool',
      'Claude reached the `max_tokens` ceiling and stopped early',
      'Claude declined the request',
    ],
    answer: 2,
    why: '<p><code>max_tokens</code> means the reply ran into your length limit. A normal finish is <code>end_turn</code>, a tool request is <code>tool_use</code>, and a decline is <code>refusal</code>.</p>',
  },
])}

${doIt({
  task: '<p>In the toy, make <code>fake_reply</code> look like a tool request: set <code>stop_reason</code> to <code>"tool_use"</code>, with <code>220</code> input tokens and <code>35</code> output tokens. Then add a last line that prints the newest message’s role with <code>messages[-1]["role"]</code>.</p>',
  hint: '<p>Edit the <code>"stop_reason"</code> and <code>"usage"</code> entries in <code>fake_reply</code>, then add <code>print("Newest:", messages[-1]["role"])</code> at the very end.</p>',
  answer: '<pre><code>    "stop_reason": "tool_use",\n    "usage": {"input_tokens": 220, "output_tokens": 35},\n...\nprint("Newest:", messages[-1]["role"])</code></pre><p>It prints <code>Stop reason: tool_use</code>, <code>Tokens: 220 in, 35 out</code> and, at the end, <code>Newest: user</code>. (A real tool request would carry a <code>tool_use</code> block in <code>content</code> too; <a href="/learn/agent-tool-use/">How a model asks for a tool</a> shows one.)</p>',
})}

${interview({
  say: '<p>“One call to Claude’s Messages API sends the model name, max_tokens, a system prompt, the message history, optional tools and an effort setting. It returns content blocks, a stop reason and token usage. Because the API is stateless, our service stores the conversation and resends it on every call, and it checks the stop reason so refusals, tool requests and length limits are all handled.”</p>',
  qa: [
    ['What does stop_reason tell you, and why should tests check it?', '<p>Why Claude stopped: <code>end_turn</code>, <code>tool_use</code>, <code>max_tokens</code>, <code>stop_sequence</code>, <code>pause_turn</code> or <code>refusal</code>. The code needs a path for each, so a refusal or a cut-off reply never crashes the service or sends an empty message.</p>'],
    ['Why store messages in your own database instead of relying on the model?', '<p>The Messages API remembers nothing between requests. Storing the history lets the app resend earlier turns, pick a chat up later and show exactly what the model saw.</p>'],
  ],
})}
`,
};
