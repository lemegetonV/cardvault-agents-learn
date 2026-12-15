import { table, keyIdea, mixUp, interview, checkYourself } from '../../src/components.mjs';
import { runPy, codeWalk, w, predict, doIt } from '../../src/blocks.mjs';

export default {
  minutes: 9,
  lede: 'Before CardVault’s real agent, with its web service, logins and database, it helps to see an agent with everything else taken away. Here is a complete one in about 40 lines of plain Python. You can run it right here in the page, change it, and run it again.',
  body: `
<h2>Try it small</h2>
<p>This program has a pretend model, one tool and the loop. The “model” is a list of two prepared replies, so the run is the same every time and easy to follow. Press <b>Run</b>.</p>
${runPy({
  file: 'toy_agent.py',
  output: `Think:   I need the credit card balance.
Act:     get_balance {'card': 'credit'}
Observe: 1250
Think:   I have the number, so I can answer.
Answer:  You can spend $1250 on your credit card.`,
  task: '<p>Find <code>for step in range(5):</code>. That line is the loop’s safety limit: it allows at most five rounds. Press <b>Edit the code</b>, change the 5 to a 1, and before you press Run, guess what the last line will say.</p>',
})}
${predict('With `range(1)`, what does the last line print, and why?', '<p><code>Answer:  Sorry, I could not finish.</code> The loop gets one round. In that round the model asks for the tool, so the loop runs it and goes round again, but there are no rounds left. The safety limit ended the turn before the model could answer. Put the 5 back with <b>Restore original</b>.</p>')}

<h2>The loop, stop by stop</h2>
<p>The top of the file is setup. <code>get_balance</code> is the one tool. <code>TOOLS</code> maps each tool’s name to its function. <code>SCRIPT</code> is the list of prepared replies, and <code>fake_model</code> hands out the next one each time it is called (it counts the model’s earlier replies to know which). The agent itself is the function <code>run_agent</code>. Click a number, or press Next, to walk through it. The comments in capitals mark Think, Act and Observe.</p>
${codeWalk({
  title: 'toys/toy_agent.py',
  src: `
def run_agent(question):
    messages = [{"role": "user", "content": question}]
    for step in range(5):  # a safety limit: never loop forever
        reply = fake_model(messages)  # THINK: the model reads everything so far
        messages.append({"role": "assistant", "content": reply})
        print("Think:  ", reply["think"])
        if "answer" in reply:
            return reply["answer"]  # no tool needed: the agent is done
        tool = TOOLS[reply["tool"]]
        result = tool(reply["args"])  # ACT: our code runs the tool, not the model
        print("Act:    ", reply["tool"], reply["args"])
        messages.append({"role": "tool", "content": result})  # OBSERVE: the result goes back in
        print("Observe:", result)
    return "Sorry, I could not finish."
`,
  notes: [
    ['messages = [', '<p>The chat starts as a list holding one ' + w('dictionary') + ': alice’s question. Everything that happens is added to this one list, and the model is shown the whole list each time.</p>'],
    ['for step in range(5)', '<p>At most five rounds. <code>range(5)</code> counts 0, 1, 2, 3, 4. Without a limit, a model that keeps asking for tools would loop for ever and run up a bill.</p>'],
    ['reply = fake_model(messages)', '<p><b>Think.</b> The model reads the chat so far and replies. Here the reply is the next prepared one; a real model would decide it.</p>'],
    ['messages.append({"role": "assistant"', '<p>The model’s reply joins the chat. <code>.append</code> adds one item to the end of a list.</p>'],
    ['if "answer" in reply:', '<p>The way out. <code>in</code> checks whether the reply dictionary has the key <code>"answer"</code>. If it does, the model is done and <code>return</code> ends the function with that answer.</p>'],
    ['tool = TOOLS[reply["tool"]]', '<p>The model named a tool. <code>TOOLS</code> maps each name to its function, so this finds the function to run.</p>'],
    ['result = tool(reply["args"])', '<p><b>Act.</b> Your code, not the model, runs the tool. In a real agent this is where the login, the checks and the error handling go.</p>'],
    ['messages.append({"role": "tool"', '<p><b>Observe.</b> The result joins the chat, and the loop goes back up to Think.</p>'],
    ['return "Sorry, I could not finish."', '<p>Reached only when all five rounds pass without an answer: the safety limit stopped the agent.</p>'],
  ],
})}
<p>The toy uses simple keys, <code>"tool"</code>, <code>"args"</code> and <code>"answer"</code>, instead of the <code>tool_use</code> and <code>tool_result</code> blocks from <a href="/learn/agent-tool-use/">How a model asks for a tool</a>. The shapes are simpler; the moves are the same.</p>
${keyIdea('<p>An agent is a loop around a model. Think: the model reads the chat and replies. Act: if the reply asks for a tool, your code runs it. Observe: the result goes into the chat. Repeat until the model answers or a limit stops it.</p>')}
${mixUp('<p>The model has no memory between calls. It “remembers” the tool result only because the loop appends it to <code>messages</code> and sends the whole list again. A real model that never saw the result would ask for the same tool again, round after round. (This toy model would not notice, because its replies are prepared in advance and it never reads the chat.)</p>')}

<h2>From the toy to CardVault</h2>
<p>CardVault’s ${w('agent')} is this same loop. Everything extra exists because it serves a real bank and real customers:</p>
${table(['In the toy', 'In CardVault'], [
  ['`fake_model`, two prepared replies', 'Claude through the Anthropic API, or a fake model in tests that works much like this one'],
  ['a dictionary of balances', 'calls to the bank’s own APIs'],
  ['any card, any customer', 'alice’s own login token, so only her data comes back'],
  ['`print()` lines', 'a saved trace of every step, with tokens, cost and time'],
  ['messages in a Python list', 'messages saved in Postgres between requests'],
  ['run from the terminal', 'a web endpoint, `POST /v1/chat`'],
  ['5 rounds', '8 tool calls, then a polite stop'],
])}
<p>The next pages take these one at a time: the tools, the bank behind them, the real loop and the fake model.</p>

${checkYourself([
  {
    q: 'In the toy, you change the first prepared reply to ask for `{"card": "debit"}`. What does the Observe line print?',
    options: ['`Observe: 1250`', '`Observe: 310`', '`Observe: debit`', 'An error'],
    answer: 1,
    why: '<p>The loop runs <code>get_balance({"card": "debit"})</code>, which reads <code>balances["debit"]</code>: 310. The answer line still says $1250, because the second reply is prepared. A real model would read the 310 and answer with it. Try it in the box above.</p>',
  },
  {
    q: 'Which line is the Act step?',
    options: ['`reply = fake_model(messages)`', '`result = tool(reply["args"])`', '`messages.append({"role": "tool", ...})`', '`return reply["answer"]`'],
    answer: 1,
    why: '<p>Act is your code running the tool. The model call is Think, appending the result is Observe, and returning the answer ends the loop.</p>',
  },
])}

${doIt({
  task: '<p>Make the assistant answer about the debit card instead. Change the code in the box so the run ends with <code>Answer:  You can spend $310 on your debit card.</code> and the Think lines make sense.</p>',
  hint: '<p>The two prepared replies in <code>SCRIPT</code> need to change, and so does the question at the bottom. The tool and the loop stay as they are.</p>',
  answer: '<p>Change <code>SCRIPT</code> to the lines below, and the question on the second-to-last line to <code>"How much can I spend on my debit card?"</code> so it matches:</p><pre><code>SCRIPT = [\n    {"think": "I need the debit card balance.", "tool": "get_balance", "args": {"card": "debit"}},\n    {"think": "I have the number, so I can answer.", "answer": "You can spend $310 on your debit card."},\n]</code></pre><p>Notice that you had to write the answer yourself. That is the difference between a prepared model and a real one, and it is why tests with a prepared model check your code, never the model.</p>',
})}

${interview({
  say: `<p>“At its core an agent is a loop: send the conversation to the model, and if it asks for a tool, run the tool in our code, add the result to the conversation and call the model again, until it answers or hits a step limit. Everything else in a production agent, authentication, tracing, storage, the API, wraps that loop.”</p>`,
  qa: [
    ['Why must an agent have a step limit?', '<p>A model can get stuck asking for tools, for example when a tool keeps failing. Each round costs a model call, so without a limit one confused request could loop for ever. The limit turns that into a clear, testable failure.</p>'],
    ['How does the model remember the tool result?', '<p>It does not remember anything between calls. The loop adds each result to the conversation and sends the whole conversation with every call.</p>'],
  ],
})}
`,
};
