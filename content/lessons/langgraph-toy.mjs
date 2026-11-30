import { code, keyIdea, mixUp, checkYourself, interview, lines, terminal, pyNote } from '../../src/components.mjs';

export default {
  minutes: 10,
  lede: 'LangGraph has four building blocks: a state, nodes, edges and routing functions. CardVault’s graph uses all four, together with Claude, tools, a database and a pause for Confirm, which is a lot at once. This lesson takes the toy agent you already know and rebuilds it as a LangGraph graph of about 40 lines, with no model and no API key, so you can see each building block on its own and predict every line of the output.',
  youWill: 'You will be able to name the four building blocks of a LangGraph graph, read a small graph from top to bottom, and predict what it prints.',
  body: `
<h2>The plan</h2>
<p>The toy agent had one loop: Think, then Act if a tool was wanted, then Think again. In LangGraph you draw that loop instead of writing it:</p>
${code({ title: 'The toy graph', lang: 'text', src: `
START → think ──(tool wanted?)── yes → act ─┐
          ▲            │                    │
          │            no → END             │
          └─────────────────────────────────┘
` })}
<p>Two <strong>nodes</strong> (<code>think</code> and <code>act</code>), arrows between them called <strong>edges</strong>, one decision after <code>think</code> made by a <strong>routing function</strong>, and a <strong>state</strong> that carries the data from node to node.</p>

<h2>The code</h2>
${code({ title: 'toys/toy_graph.py', src: `
from typing import TypedDict

from langgraph.graph import END, START, StateGraph


class State(TypedDict):
    question: str
    tool_wanted: str  # which tool the "model" asked for ("" if none)
    balance: int
    answer: str


def think(state: State) -> dict:
    print("think     sees:", state)
    if state["balance"] == 0:  # no data yet, so ask for the tool
        return {"tool_wanted": "get_balance"}
    return {"tool_wanted": "", "answer": f"You can spend \${state['balance']} on your credit card."}


def act(state: State) -> dict:
    print("act       runs:", state["tool_wanted"])
    balances = {"credit": 1250, "debit": 310}
    return {"balance": balances["credit"]}


def after_think(state: State) -> str:
    if state["tool_wanted"]:
        return "act"
    return END


builder = StateGraph(State)
builder.add_node("think", think)
builder.add_node("act", act)
builder.add_edge(START, "think")  # always start by thinking
builder.add_conditional_edges("think", after_think, ["act", END])  # then act, or stop
builder.add_edge("act", "think")  # after acting, think again (this is the loop)
graph = builder.compile()

final = graph.invoke({"question": "How much can I spend?", "tool_wanted": "", "balance": 0, "answer": ""})
print("answer:", final["answer"])
` })}
${terminal([['pip install langgraph', ''], ['python toy_graph.py', `think     sees: {'question': 'How much can I spend?', 'tool_wanted': '', 'balance': 0, 'answer': ''}
act       runs: get_balance
think     sees: {'question': 'How much can I spend?', 'tool_wanted': 'get_balance', 'balance': 1250, 'answer': ''}
answer: You can spend $1250 on your credit card.`]], 'Terminal (real output, LangGraph 1.2.24, the version CardVault uses)')}
<p>Here <code>think</code> plays the model with a simple rule: if there is no balance yet, ask for the tool; otherwise answer. That keeps the graph deterministic, so you can check every line.</p>

<h2>Block 1: the state</h2>
${lines([
  ['class State(TypedDict):', '<p>The <strong>state</strong> is the graph’s shared memory: one dictionary that every node reads. <code>TypedDict</code> describes which keys it has and what type each holds. At run time it is a plain dictionary.</p>'],
  ['graph.invoke({"question": …, "tool_wanted": "", "balance": 0, "answer": ""})', '<p>The starting state. Every key gets a first value.</p>'],
])}
${pyNote('<p><strong><code>TypedDict</code></strong> is a type hint for a dictionary with fixed keys (see <a href="/learn/py-functions-classes/">Functions, classes and @ decorators</a>). It lets your editor warn you about a misspelt key; it does not change how the dictionary behaves.</p>')}

<h2>Block 2: the nodes</h2>
${lines([
  ['def think(state: State) -> dict:', '<p>A <strong>node</strong> is a plain function. LangGraph calls it with the current state.</p>'],
  ['return {"tool_wanted": "get_balance"}', '<p>A node returns <em>only the keys it changes</em>. LangGraph merges them into the state; every other key keeps its value. That is why the second <code>think</code> line still shows the question.</p>'],
  ['def act(state: State) -> dict: … return {"balance": …}', '<p>The tool node: it does the work (here, reads a dictionary) and writes the result into the state. That is Act and Observe in one: the result is now in the state for <code>think</code> to see.</p>'],
])}
${mixUp('<p>Nodes do not call each other. <code>think</code> never calls <code>act</code>. Each node only reads the state and returns changes; the edges decide what runs next. That separation is what lets LangGraph save the state between nodes and pause the graph, which CardVault needs for Confirm.</p>')}

<h2>Block 3: edges and routing</h2>
${lines([
  ['builder.add_edge(START, "think")', '<p>A fixed <strong>edge</strong>: the graph always begins at <code>think</code>. <code>START</code> and <code>END</code> are LangGraph’s names for the way in and the way out.</p>'],
  ['def after_think(state: State) -> str:', '<p>A <strong>routing function</strong>: it reads the state and returns the <em>name</em> of the next node, or <code>END</code>. It changes nothing.</p>'],
  ['builder.add_conditional_edges("think", after_think, ["act", END])', '<p>After <code>think</code>, ask <code>after_think</code> where to go. The list names every possible destination.</p>'],
  ['builder.add_edge("act", "think")', '<p>After <code>act</code>, always back to <code>think</code>. This one arrow is the loop: no <code>while</code> or <code>for</code> anywhere.</p>'],
])}

<h2>Block 4: compile and run</h2>
${lines([
  ['graph = builder.compile()', '<p>Turns the description into a runnable graph. LangGraph checks it here, for example that every edge points at a node that exists.</p>'],
  ['final = graph.invoke(…)', '<p>Runs the graph from <code>START</code> until it reaches <code>END</code>, and returns the final state.</p>'],
])}

<h2>From the toy to CardVault</h2>
<p>CardVault’s <code>graph.py</code> has the same four blocks, with real work inside them. When you read it in the next lesson, look for these matches:</p>
${code({ title: 'Toy graph → CardVault graph', lang: 'text', src: `
toy_graph.py                      app/services/agent/graph.py
-------------------------------   ---------------------------------------------
State: question, balance, ...     State: messages, tool_calls, steps, pending
think (a simple rule)             call_model (asks Claude)            THINK
act (reads a dictionary)          run_tools (calls the bank APIs)     ACT + OBSERVE
after_think                       after_model, after_tools
-                                 confirm (pauses for the customer's Confirm)
builder.compile()                 builder.compile(checkpointer=...)   saves state
` })}
${keyIdea('<p>A LangGraph graph is four things: a <strong>state</strong> (one shared dictionary), <strong>nodes</strong> (functions that return changes to it), <strong>edges</strong> (fixed arrows) and <strong>routing functions</strong> (which read the state and pick the next node). The loop is an arrow back, not a <code>while</code>.</p>')}

${checkYourself([
  {
    q: 'In the toy graph, the starting state has `"balance": 500` instead of `0`. What is printed?',
    options: [
      'think sees the state, act runs, then think again',
      'think sees the state once, then `answer: You can spend $500 on your credit card.`',
      '`answer: You can spend $1250 on your credit card.`',
      'Nothing: the graph fails',
    ],
    answer: 1,
    why: '<p><code>think</code> sees a balance that is not 0, so it answers straight away and sets <code>tool_wanted</code> to <code>""</code>. <code>after_think</code> returns <code>END</code>, so <code>act</code> never runs.</p>',
  },
  {
    q: '`act` returns `{"balance": 1250}`. What happens to `question` in the state?',
    options: ['It is deleted', 'It keeps its value', 'It becomes `1250`', 'It becomes empty'],
    answer: 1,
    why: '<p>A node returns only the keys it changes; LangGraph merges them in. Every other key keeps its value.</p>',
  },
  {
    q: 'Which line makes the toy graph loop?',
    options: ['`builder.add_edge(START, "think")`', '`builder.add_edge("act", "think")`', '`graph.invoke(...)`', '`return END`'],
    answer: 1,
    why: '<p>The edge from <code>act</code> back to <code>think</code> is the loop. The conditional edge after <code>think</code> is how it ends.</p>',
  },
])}

${interview({
  say: `<p>“In LangGraph you model the agent as a graph: a typed state shared by all nodes, nodes that are plain functions returning partial updates, and edges, some fixed and some conditional, where a routing function reads the state and returns the next node’s name. The agent loop is simply an edge from the tools node back to the model node.”</p>`,
  qa: [
    ['What does a LangGraph node return?', '<p>A dictionary with only the state keys it changes. LangGraph merges it into the shared state; keys it did not return keep their values. Some keys can have a reducer, such as the messages list, which appends instead of replacing.</p>'],
    ['What is the difference between add_edge and add_conditional_edges?', '<p><code>add_edge</code> is a fixed transition that always happens. <code>add_conditional_edges</code> calls a routing function that reads the state and returns which node to run next, which is how an agent decides between calling a tool and finishing.</p>'],
  ],
})}
`,
};
