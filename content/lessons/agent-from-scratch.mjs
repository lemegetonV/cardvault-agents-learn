import { code, keyIdea, mixUp, testerEye, checkYourself, interview, lines, terminal } from '../../src/components.mjs';

export default {
  minutes: 10,
  lede: 'Before reading CardVault’s agent, with its web service, login tokens and database, it helps to see an agent with everything else taken away. This lesson builds a complete one in about 40 lines of plain Python: a pretend model, one tool and the loop. It runs on your own computer with no API key and nothing to install, and every line of its output maps to the Think, Act, Observe cycle from the last lesson.',
  youWill: 'You will be able to write the agent loop from memory, point to where the model thinks, where your code acts and where the result is observed, and say what the real agent adds on top.',
  body: `
<h2>The whole program</h2>
<p>Download the file, run <code>python toy_agent.py</code>, and compare your output with the one below. The “model” here is a list of two prepared replies, so the run is the same every time. That makes it easy to follow; a real model would decide those replies itself.</p>
${code({ title: 'toys/toy_agent.py', src: `
def get_balance(args):
    balances = {"credit": 1250, "debit": 310}
    return balances[args["card"]]


TOOLS = {"get_balance": get_balance}

SCRIPT = [
    {"think": "I need the credit card balance.", "tool": "get_balance", "args": {"card": "credit"}},
    {"think": "I have the number, so I can answer.", "answer": "You can spend $1250 on your credit card."},
]


def fake_model(messages):
    replies_so_far = len([m for m in messages if m["role"] == "assistant"])
    return SCRIPT[replies_so_far]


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


answer = run_agent("How much can I spend on my credit card?")
print("Answer: ", answer)
` })}
${terminal([['python toy_agent.py', `Think:   I need the credit card balance.
Act:     get_balance {'card': 'credit'}
Observe: 1250
Think:   I have the number, so I can answer.
Answer:  You can spend $1250 on your credit card.`]], 'Terminal (real output)')}

<h2>The three parts</h2>
<p><strong>The tool.</strong> <code>get_balance</code> is an ordinary function. It takes a dictionary of arguments, because that is the shape a model sends them in. <code>TOOLS</code> maps each tool’s name to its function, so the loop can find the one the model names.</p>
<p><strong>The pretend model.</strong> <code>fake_model</code> counts how many times “the model” has already replied and returns the next prepared reply. Each reply either asks for a tool (it has <code>"tool"</code> and <code>"args"</code>) or gives the final answer (it has <code>"answer"</code>). A real model returns the same two kinds of reply; only the way it chooses differs.</p>
<p><strong>The loop.</strong> <code>run_agent</code> is the agent. Read it line by line:</p>
${lines([
  ['messages = [{"role": "user", "content": question}]', '<p>The conversation starts with the customer’s question. Everything that happens is added to this one list, and the model is shown the whole list every time.</p>'],
  ['for step in range(5):', '<p>At most five rounds. <code>range(5)</code> counts 0 to 4. Without a limit, a model that keeps asking for tools would loop forever and run up a bill. CardVault’s limit is 8 tool calls.</p>'],
  ['reply = fake_model(messages)', '<p><strong>Think.</strong> The model reads the conversation so far and decides what to do next.</p>'],
  ['messages.append({"role": "assistant", …})', '<p>The model’s reply is added to the conversation, so next time it can see what it asked for.</p>'],
  ['if "answer" in reply: return reply["answer"]', '<p>The way out: the model has enough to answer. <code>in</code> checks whether a key exists in a dictionary.</p>'],
  ['result = tool(reply["args"])', '<p><strong>Act.</strong> Your code, not the model, runs the tool. This is where a real agent checks permissions, uses the customer’s login and handles errors.</p>'],
  ['messages.append({"role": "tool", "content": result})', '<p><strong>Observe.</strong> The result is added to the conversation, and the loop goes round to Think again.</p>'],
  ['return "Sorry, I could not finish."', '<p>Reached only if five rounds pass without an answer: the safety limit stopped the agent.</p>'],
])}
${mixUp('<p>“The model calls the tool” is how people talk, but it never happens. The model only <em>writes</em> a request (here, a dictionary with a tool name). Your loop decides whether to run it. Take the <code>result = tool(…)</code> line away and the model can ask all day; nothing changes.</p>')}
${mixUp('<p>The model has no memory between calls. It “remembers” the tool result only because the loop appends it to <code>messages</code> and sends the whole list again. Forget the append on the Observe line and the model would ask for the same tool every round, until the safety limit stops it.</p>')}

<h2>From the toy to CardVault</h2>
<p>CardVault’s agent is this same loop. Everything extra exists for a real bank and real customers:</p>
${code({ title: 'What CardVault adds', lang: 'text', src: `
Toy agent                       CardVault's agent
----------------------------    ----------------------------------------------
fake_model (prepared list)      Claude, through the Anthropic API (or the fake
                                model in tests, which works like this one)
a dictionary of balances        HTTP calls to the bank's APIs
any card, any customer          alice's own login token, so only her data
print() lines                   a saved trace: every step, tokens, cost, time
messages in a Python list       messages saved in Postgres between requests
run from the terminal           a FastAPI endpoint: POST /v1/chat
5 rounds                        8 tool calls, then a polite stop
` })}
<p>The next lessons take these one at a time: the service around the agent, real tool definitions and the bank APIs behind them, the real loop, and the fake model used in tests.</p>
${keyIdea('<p>An agent is a loop around a model. Think: the model reads the conversation and replies. Act: if the reply asks for a tool, your code runs it. Observe: the result goes into the conversation. Repeat until the model answers or a limit stops it.</p>')}

${testerEye('<p>Because the fake model is scripted, this toy is already testable: assert the answer, the number of rounds, which tool ran with which arguments. Change <code>SCRIPT</code> to ask for a tool that does not exist, or to never answer, and you have the two classic failure tests: an unknown tool and a runaway loop.</p>')}

${checkYourself([
  {
    q: 'In the toy agent, you change `SCRIPT` so the first reply asks for `"get_balance"` with `{"card": "debit"}`. What is the Observe line?',
    options: ['`Observe: 1250`', '`Observe: 310`', '`Observe: debit`', 'An error'],
    answer: 1,
    why: '<p>The loop runs <code>get_balance({"card": "debit"})</code>, which reads <code>balances["debit"]</code>: 310. The model’s second reply would still say $1250, because it is scripted. A real model would read the 310 and answer with it.</p>',
  },
  {
    q: 'Every scripted reply asks for a tool and none gives an answer. What does `run_agent` return?',
    options: ['It never returns', 'An error', '`"Sorry, I could not finish."`', '`None`'],
    answer: 2,
    why: '<p><code>for step in range(5)</code> stops after five rounds, then the last line returns the sorry message. (With this two-reply script, Python would actually fail on the third round with an <code>IndexError</code>; with a real model that keeps asking, the limit is what saves you.)</p>',
  },
  {
    q: 'Which line is the “Act” step?',
    options: ['`reply = fake_model(messages)`', '`result = tool(reply["args"])`', '`messages.append({"role": "tool", …})`', '`return reply["answer"]`'],
    answer: 1,
    why: '<p>Act is your code running the tool. The model call is Think; appending the result is Observe; returning the answer ends the loop.</p>',
  },
])}

${interview({
  say: `<p>“At its core an agent is a loop: send the conversation to the model, and if it asks for a tool, run the tool in our code, append the result and call the model again, until it answers or hits a step limit. This is the ReAct pattern, reasoning and acting in turns. Everything else in a production agent, authentication, tracing, persistence, the API, wraps that loop.”</p>`,
  qa: [
    ['What is the ReAct pattern?', '<p>Reason and Act: the model alternates between thinking about what it needs, asking for an action (a tool call), and observing the result, until it can answer. Modern tool-calling APIs implement it with structured tool requests instead of parsing text.</p>'],
    ['Why must an agent have a step limit?', '<p>A model can get stuck asking for tools again and again, for example when a tool keeps failing. Each round costs a model call, so without a limit one confused request could loop indefinitely and run up cost. The limit turns that into a clear, testable failure.</p>'],
  ],
})}
`,
};
