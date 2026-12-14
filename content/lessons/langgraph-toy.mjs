import { table, keyIdea, mixUp, interview, checkYourself } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, w, predict, doIt } from '../../src/blocks.mjs';
import { toyGraph } from '../diagrams/agents.mjs';

export default {
  minutes: 8,
  lede: 'CardVault’s real graph combines LangGraph with Claude, bank APIs, Postgres and Confirm. Before reading all of that together, rebuild the 40-line toy agent as a small graph with no API key so you can see LangGraph’s four building blocks on their own.',
  body: `
<h2>A moment in the chat</h2>
<p>This is the same tiny credit-card question from <a href="/learn/agent-from-scratch/">An agent in 40 lines</a>, now running inside a graph. Press <b>Next message</b>.</p>
${chat([
  ['you', 'How much can I spend on my credit card?'],
  ['tool', 'get_balance', '{"card": "credit"}', '1250'],
  ['bot', 'You can spend $1250 on your credit card.'],
], { play: true, caption: 'Same question, same answer, same Think → Act → Observe loop, now built from LangGraph blocks.' })}
<p>Nothing about what an ${w('agent')} does has changed. Instead of a <code>while</code> or <code>for</code> loop, you split each step into a function and connect them with arrows.</p>

<h2>The idea in one picture</h2>
<p>Every LangGraph graph is built from four pieces: a shared <strong>state</strong>, <strong>nodes</strong>, <strong>edges</strong> and <strong>routing functions</strong>. Press <b>Start</b> to build the toy graph one piece at a time.</p>
${walk({
  id: 'toy-graph-walk',
  svg: toyGraph(),
  steps: [
    { title: 'The state', note: 'One shared dictionary holding every value the graph needs: `question`, `tool_wanted`, `balance` and `answer`.' },
    { title: 'The nodes', note: 'Plain Python functions. `think` decides whether to ask for a tool or answer; `act` runs the tool and returns the balance.' },
    { title: 'Routing and edges', note: 'A fixed edge sends `START` to `think`. After `think`, a routing function (`after_think`) chooses `act` if a tool is wanted, or `END` to stop.' },
    { title: 'The loop', note: 'A fixed edge sends `act` straight back to `think`. That one arrow replaces the `for` or `while` loop.' },
  ],
})}

<h2>Try it small</h2>
<p>LangGraph needs to be installed on your laptop rather than run in the browser. Read <code>toys/toy_graph.py</code> below, then download and run it locally.</p>
${runPy({
  file: 'toy_graph.py',
  output: `think     sees: {'question': 'How much can I spend?', 'tool_wanted': '', 'balance': 0, 'answer': ''}
act       runs: get_balance
think     sees: {'question': 'How much can I spend?', 'tool_wanted': 'get_balance', 'balance': 1250, 'answer': ''}
answer: You can spend $1250 on your credit card.`,
  local: 'Runs on your laptop: pip install langgraph, then python3 toys/toy_graph.py',
  task: '<p>Change the starting <code>"balance": 0</code> on the second-to-last line to <code>"balance": 500</code> and run the file again. Notice that <code>act</code> never runs: <code>think</code> sees a balance straight away and <code>after_think</code> routes to <code>END</code>.</p>',
})}
<p>Three things to notice in that short file:</p>
<ul>
<li><strong><code>TypedDict</code> (new Python construct).</strong> <code>class State(TypedDict):</code> is a type hint for a ${w('dictionary')} with fixed keys and value types (building on the hints from <a href="/learn/py-classes/">Classes, type hints and @</a>). At run time <code>state</code> is still a normal dictionary, so nodes read <code>state["balance"]</code>.</li>
<li><strong>Partial updates.</strong> Each node returns <em>only the keys it changes</em>. When <code>act</code> returns <code>{"balance": 1250}</code>, LangGraph merges that into the state and leaves every other key untouched.</li>
<li><strong>Functions without brackets.</strong> <code>builder.add_node("think", think)</code> passes the function itself as a value, just like <code>TOOLS</code> in <a href="/learn/py-functions/">Functions, looked up by name</a>. LangGraph calls it when that node’s turn arrives.</li>
</ul>
${mixUp('<p>Nodes never call each other. <code>think</code> does not call <code>act</code>. Each node only reads the state and returns changes; edges decide what runs next. That separation is what lets LangGraph save a ' + w('checkpoint') + ' between nodes and pause the graph.</p>')}
${predict('In `toys/toy_graph.py`, `act` returns `{"balance": 1250}` without mentioning `question`. What happens to `state["question"]` on the next call to `think`?', '<p>It keeps its original value, <code>"How much can I spend?"</code>. LangGraph merges a node’s returned dictionary into the existing state, so keys you omit stay as they were.</p>')}

<h2>See it in CardVault</h2>
<p>CardVault’s real agent uses the exact same <code>StateGraph</code> builder, with one extra node for customer confirmation. Click the numbered lines to compare it with the toy.</p>
${codeWalk({
  title: 'app/services/agent/graph.py',
  src: `
def build_graph(checkpointer: Any):
    builder = StateGraph(State, context_schema=Context)
    builder.add_node("call_model", call_model)
    builder.add_node("run_tools", run_tools)
    builder.add_node("confirm", confirm)
    builder.add_edge(START, "call_model")
    builder.add_conditional_edges("call_model", after_model, ["run_tools", END])
    builder.add_conditional_edges("run_tools", after_tools, ["confirm", "call_model", END])
    builder.add_edge("confirm", "call_model")
    return builder.compile(checkpointer=checkpointer)
`,
  notes: [
    ['builder = StateGraph(State,', '<p>Declares the graph’s shared <code>State</code>, plus a per-request <code>Context</code> (covered in <a href="/learn/langgraph-graph/">The agent as a graph</a>).</p>'],
    ['builder.add_node("call_model",', '<p>Registers the three node functions by name: <code>call_model</code> (Think), <code>run_tools</code> (Act and Observe) and <code>confirm</code> (pause for Confirm).</p>'],
    ['builder.add_edge(START, "call_model")', '<p>Fixed edge: every turn begins by asking Claude.</p>'],
    ['builder.add_conditional_edges("call_model",', '<p>After Claude answers, <code>after_model</code> routes to <code>run_tools</code> if it asked for tools, or <code>END</code> if it replied with text.</p>'],
    ['builder.add_conditional_edges("run_tools",', '<p>After tools run, <code>after_tools</code> picks <code>confirm</code> for a pending action, <code>END</code> if over the limit, or back to <code>call_model</code>.</p>'],
    ['builder.compile(checkpointer=checkpointer)', '<p>Checks that every edge points to a real node and attaches the ' + w('checkpoint', 'checkpointer') + ' that saves state after each step.</p>'],
  ],
})}
${table(['toys/toy_graph.py', 'app/services/agent/graph.py', 'Agent step'], [
  ['`State` (`question`, `balance`, …)', '`State` (`messages`, `tool_calls`, `steps`, `pending`)', 'Shared memory'],
  ['`think` (simple `if` rule)', '`call_model` (calls Claude)', 'Think'],
  ['`act` (reads a dictionary)', '`run_tools` (calls bank APIs)', 'Act + Observe'],
  ['`after_think`', '`after_model` and `after_tools`', 'Routing'],
  ['(none)', '`confirm` + `checkpointer`', 'Pause and save'],
])}
${keyIdea('<p>A LangGraph graph has four parts: a typed <strong>state</strong>, <strong>node</strong> functions returning partial updates, fixed <strong>edges</strong>, and <strong>routing functions</strong> that pick the next node. The agent loop is simply an edge pointing back to Think.</p>')}

${checkYourself([
  {
    q: 'In `toys/toy_graph.py`, you invoke the graph with `"balance": 500` instead of `0`. What happens?',
    options: [
      '`think` runs, then `act` overwrites the balance with `1250`, then `think` answers',
      '`think` sets the answer to `$500` straight away, `after_think` returns `END`, and `act` never runs',
      'The graph raises a `KeyError` because `act` was skipped',
      'The graph loops forever',
    ],
    answer: 1,
    why: '<p><code>think</code> checks <code>if state["balance"] == 0</code>. Since 500 is not 0, it writes the answer with <code>$500</code> and sets <code>tool_wanted</code> to <code>""</code>, so <code>after_think</code> returns <code>END</code>. <code>act</code> is never visited, no error occurs, and the loop ends cleanly.</p>',
  },
  {
    q: 'What does `class State(TypedDict):` do when Python runs `toy_graph.py`?',
    options: [
      'Creates a special database table for the state',
      'Blocks any node from reading `state["balance"]` with square brackets',
      'Describes the dictionary’s expected keys and value types; at run time `state` is still a plain dictionary',
      'Automatically saves the state to Postgres after each node',
    ],
    answer: 2,
    why: '<p><code>TypedDict</code> is a type hint for a dictionary with known keys, so editors and LangGraph know its shape while nodes still use normal dictionary indexing. It creates no database table, does not block bracket lookups, and does not save anything without a checkpointer.</p>',
  },
  {
    q: 'Which line in `toys/toy_graph.py` creates the agent loop?',
    options: [
      '`builder.add_edge(START, "think")`',
      '`builder.add_edge("act", "think")`',
      '`graph = builder.compile()`',
      '`return END`',
    ],
    answer: 1,
    why: '<p>The fixed edge from <code>act</code> back to <code>think</code> makes the graph repeat Think after every Act. <code>START → think</code> only enters the graph, <code>compile()</code> validates and builds it, and <code>END</code> exits the loop.</p>',
  },
])}

${doIt({
  task: '<p>Change <code>toys/toy_graph.py</code> so the toy checks and reports the <b>debit</b> card balance ($310) instead of the credit card balance ($1250). Which two lines inside the nodes need editing?</p>',
  hint: '<p>Look at the return line in <code>act</code> and the answer f-string in <code>think</code>.</p>',
  answer: '<p>Edit the answer line in <code>think</code> and the return line in <code>act</code>:</p><pre><code># in think:\nreturn {"tool_wanted": "", "answer": f"You can spend ${state[\'balance\']} on your debit card."}\n\n# in act:\nreturn {"balance": balances["debit"]}</code></pre><p>Running <code>python3 toys/toy_graph.py</code> now ends with <code>answer: You can spend $310 on your debit card.</code> Neither the state definition nor any edge had to change.</p>',
})}

${interview({
  say: '<p>“In LangGraph you model an agent from four pieces: a typed state dictionary shared by all nodes, node functions that return only the keys they change, fixed edges, and conditional routing functions that read the state and return the next node’s name. The agent loop is just an edge from the tools node back to the model node.”</p>',
  qa: [
    ['What does a LangGraph node return?', '<p>A dictionary containing only the state fields it updates. LangGraph merges those updates into the shared state so untouched keys keep their values, unless a field uses a reducer that appends instead of replacing.</p>'],
    ['What is the difference between add_edge and add_conditional_edges?', '<p><code>add_edge</code> is a fixed arrow that always goes to the same next node. <code>add_conditional_edges</code> runs a routing function on the state to choose the next node or <code>END</code>, which is how the graph decides whether to run tools or finish.</p>'],
  ],
})}
`,
};
