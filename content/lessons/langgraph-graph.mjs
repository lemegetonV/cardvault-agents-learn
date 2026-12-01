import { figure, code, keyIdea, testerEye, interview, lines, pyNote } from '../../src/components.mjs';
import { agentGraph } from '../diagrams/agents.mjs';

export default {
  minutes: 12,
  lede: 'You have built a toy graph with a state, two nodes, edges and a routing function. CardVault’s graph.py uses exactly those four blocks, with Claude, the bank’s tools and a Confirm step inside them. This lesson reads it from the top, and you will recognise every piece of the toy graph and of the step 1 loop in it.',
  youWill: 'You will be able to read a LangGraph StateGraph, say what State, nodes, edges and routing functions are, explain where the customer’s token travels, and trace one question through the graph.',
  body: `
<h2>The picture first</h2>
${figure({ svg: agentGraph(), caption: 'CardVault’s graph. Gold routes are the model asking for something; the dashed red route is the safety limit.' })}
<p>Compare it with the <a href="/learn/langgraph-toy/">toy graph</a>: <code>call_model</code> is the toy’s <code>think</code> (Think), <code>run_tools</code> is its <code>act</code> (Act and Observe). And with the step 1 loop: <code>call_model</code> is “call the model”, <code>run_tools</code> is “run each tool it asks for”, and the arrow back is the <code>while True</code>. The new piece is <code>confirm</code>, which the next lesson covers. The file’s own opening comment draws the same graph in text.</p>

<h2>The state: what every node can see</h2>
${code({ title: 'app/services/agent/graph.py', src: `
class State(MessagesState):
    """What the checkpointer saves for each conversation, after every node.

    \`\`messages\`\` (from \`\`MessagesState\`\`) is the whole conversation; a node that returns
    \`\`{"messages": [...]}\`\` *adds* to it. The other fields are replaced when a node returns
    them.
    """

    tool_calls: int  # tool calls so far in this turn
    steps: list[dict]  # the trace: one entry per model call and per tool call
    pending: dict | None  # an action waiting for the customer's Confirm
` })}
${lines([
  ['class State(MessagesState):', '<p>The <strong>state</strong> is the graph’s shared memory. <code>MessagesState</code> is a LangGraph class that already has one field, <code>messages</code>; <code>State</code> inherits it and adds three of CardVault’s own.</p>'],
  ['messages … adds to it', '<p>The special rule for <code>messages</code>: when a node returns new messages, LangGraph <strong>appends</strong> them instead of replacing the list. (This is called a <em>reducer</em>.) So a node returns only what it added.</p>'],
  ['tool_calls: int', '<p>How many tools ran this turn, for the limit of 8. A plain field: a node that returns it replaces the old value.</p>'],
  ['steps: list[dict]', '<p>The trace being built up, the same entries as in step 1.</p>'],
  ['pending: dict | None', '<p>An action the model proposed that waits for Confirm, or <code>None</code>.</p>'],
])}
<p>Notice what is <em>not</em> in the state: the model and the customer’s token. The state is saved to the database after every node, and a bank must never store login tokens. They travel separately:</p>
${code({ title: 'app/services/agent/graph.py', src: `
@dataclass
class Context:
    """Per-request values the nodes need but that must never be saved in the checkpoint."""

    model: BaseChatModel
    token: str  # the customer's access token, passed on to the bank APIs
` })}
<p>The <strong>context</strong> is handed to the graph for one request and is never written to the checkpoint. Nodes read it as <code>runtime.context</code>.</p>

<h2>Think: the call_model node</h2>
${code({ title: 'app/services/agent/graph.py', src: `
async def call_model(state: State, runtime: Runtime[Context]) -> dict:
    model = runtime.context.model.bind_tools(tools.ALL_DEFINITIONS)
    started = time.monotonic()
    response = await model.ainvoke([SystemMessage(SYSTEM_PROMPT), *state["messages"]])
    usage = response.usage_metadata or {}
    step = {
        "type": "model_call",
        "stop_reason": response.response_metadata.get("stop_reason"),
        "input_tokens": usage.get("input_tokens", 0),
        "output_tokens": usage.get("output_tokens", 0),
        "latency_ms": elapsed_ms(started),
    }
    return {"messages": [response], "steps": state["steps"] + [step]}
` })}
${lines([
  ['async def call_model(state: State, runtime: Runtime[Context]) -> dict:', '<p>A <strong>node</strong> is just an async function. LangGraph passes it the current state and a <code>runtime</code> holding the context. It returns a dictionary of the fields it changes.</p>'],
  ['runtime.context.model.bind_tools(tools.ALL_DEFINITIONS)', '<p>Attaches the six tool definitions (three read-only, three actions) to the model for this call. The definitions are the same Anthropic-format dictionaries as in step 1.</p>'],
  ['await model.ainvoke([SystemMessage(SYSTEM_PROMPT), *state["messages"]])', '<p><code>ainvoke</code> is LangChain’s async “call the model”. The list is the system prompt followed by the whole conversation: <code>*</code> unpacks one list into another, so <code>[a, *rest]</code> is <code>a</code> followed by every item of <code>rest</code>.</p>'],
  ['response.usage_metadata or {}', '<p>Token counts in LangChain’s standard place. <code>or {}</code> gives an empty dictionary if a model reports none.</p>'],
  ['return {"messages": [response], "steps": state["steps"] + [step]}', '<p>Two changes: the model’s message is appended to the conversation (the reducer), and <code>steps</code> is replaced by the old list plus this step.</p>'],
])}
<p><code>run_tools</code> is the step 1 tool loop as a node: for each tool request it runs the read-only tool with <code>runtime.context.token</code>, adds a <code>ToolMessage</code> with the result, and counts towards the limit. An action tool is not run there; it is checked, described and stored in <code>pending</code>.</p>

<h2>Routing: which node runs next</h2>
${code({ title: 'app/services/agent/graph.py', src: `
def after_model(state: State) -> str:
    last = state["messages"][-1]
    if last.response_metadata.get("stop_reason") == "refusal" or not last.tool_calls:
        return END  # the model answered (or refused): the turn is done
    return "run_tools"


def after_tools(state: State) -> str:
    if state["tool_calls"] > tool_limit():
        return END
    if state["pending"] is not None:
        return "confirm"
    return "call_model"
` })}
${lines([
  ['state["messages"][-1]', '<p>Index <code>-1</code> means “the last item”. Here, the message the model just wrote.</p>'],
  ['return END', '<p><code>END</code> is LangGraph’s name for “stop the graph”. The turn is over.</p>'],
  ['return "run_tools"', '<p>Otherwise the name of the next node, as a string.</p>'],
  ['after_tools …', '<p>Three ways on after the tools: stop at the limit (<code>tool_limit()</code> returns <code>MAX_TOOL_CALLS</code>, which is 8), go to <code>confirm</code> if an action is waiting, or ask the model again.</p>'],
])}
<p>These routing functions are the <code>if</code> statements of the step 1 loop, pulled out into small pure functions: they only read the state and return a name. That makes the agent’s decisions easy to test without running the model.</p>

<h2>Putting the graph together</h2>
${code({ title: 'app/services/agent/graph.py', src: `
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
` })}
${lines([
  ['StateGraph(State, context_schema=Context)', '<p>Starts a graph whose state has the shape of <code>State</code> and whose context has the shape of <code>Context</code>.</p>'],
  ['add_node("call_model", call_model)', '<p>Registers a node under a name. Note there are no brackets after <code>call_model</code>: the function itself is passed, to be called later.</p>'],
  ['add_edge(START, "call_model")', '<p>A fixed edge: the graph always begins at <code>call_model</code>.</p>'],
  ['add_conditional_edges("call_model", after_model, ["run_tools", END])', '<p>After <code>call_model</code>, call <code>after_model</code> to choose; the list names every place it may go, which lets LangGraph check and draw the graph.</p>'],
  ['add_edge("confirm", "call_model")', '<p>After the customer answers, always ask the model again, so it can tell them what happened.</p>'],
  ['builder.compile(checkpointer=checkpointer)', '<p>Turns the description into a runnable graph, with the checkpointer that saves its state (“Remembering the conversation”, later in this module).</p>'],
])}
${pyNote('<p><strong>Functions as values.</strong> <code>add_node("call_model", call_model)</code> passes the function itself, like passing a number or a string. LangGraph keeps it and calls it when that node runs. You saw the same idea in step 1’s <code>TOOL_FUNCTIONS</code> dictionary.</p>')}

<h2>Running it for one request</h2>
<p><code>api.py</code> calls <code>run_turn</code>, which starts the graph with the customer’s message, or resumes it after Confirm:</p>
${code({ title: 'app/services/agent/graph.py', src: `
    config = config_for(conversation_id)
    if message is not None:
        start: Any = {
            "messages": [HumanMessage(message)],
            "tool_calls": 0,
            "steps": [],
            "pending": None,
        }
...
    run_config = {**config, "callbacks": callbacks or [], "metadata": metadata or {}}
    await graph.ainvoke(start, run_config, context=context)

    snapshot = await graph.aget_state(config)
` })}
${lines([
  ['config_for(conversation_id)', '<p>Returns <code>{"configurable": {"thread_id": "&lt;conversation id&gt;"}}</code>. The <strong>thread id</strong> is how the checkpointer finds this conversation’s saved state.</p>'],
  ['start = {"messages": [HumanMessage(message)], "tool_calls": 0, …}', '<p>The input for a new turn: the customer’s message is <em>added</em> to the saved conversation, and the per-turn fields start again from zero.</p>'],
  ['run_config = {**config, "callbacks": …, "metadata": …}', '<p>A copy of <code>config</code> with two more keys, used for tracing: <code>**config</code> unpacks the old dictionary into the new one. They are explained in <a href="/learn/obs-langfuse/">Langfuse</a>; without tracing keys both are empty.</p>'],
  ['await graph.ainvoke(start, run_config, context=context)', '<p>Runs the graph until it reaches <code>END</code> or pauses. The context (model and token) goes in here, for this request only.</p>'],
  ['await graph.aget_state(config)', '<p>Reads the saved state afterwards: the newest assistant message becomes the reply, and if the graph is paused, <code>pending</code> becomes the <code>pending_action</code> in the response.</p>'],
])}
${keyIdea('<p>A LangGraph agent is a state, nodes that change it, and routing functions that read it. The model decides <em>what</em> it wants; the routing functions, written in plain code, decide <em>what happens next</em>.</p>')}

${testerEye('<p>The graph gives you a coverage map: every edge is a path to test. Here that means an answer with no tools, one tool then an answer, several tools, an action that pauses, Confirm, Cancel, and the limit. With the fake model each path is one scripted test, and the trace shows which nodes ran.</p>')}

${interview({
  say: `<p>“Our agent is a LangGraph StateGraph with three nodes: call_model, run_tools and confirm. The state holds the messages, the trace and any pending action, and is checkpointed after every node under the conversation id. The model and the customer token go in the runtime context instead, so they’re never saved. Conditional edges are small functions that read the state: end on an answer, go to tools, go to confirm for an action, or stop at the tool-call limit.”</p>`,
  qa: [
    ['What is a reducer in LangGraph?', '<p>A rule for combining a node’s output with the existing state field. The <code>messages</code> field appends new messages instead of replacing the list, so each node returns only what it added.</p>'],
    ['Why keep the access token out of the graph state?', '<p>The state is written to the database after every node. Storing tokens there would leave credentials at rest that someone with database access could reuse. The runtime context is per request and never saved.</p>'],
    ['Why write the graph out instead of using a prebuilt ReAct agent?', '<p>A prebuilt agent is one line, but it hides the steps. Writing the nodes and edges makes the approval step and the limit explicit and testable, which matters more than brevity for a bank.</p>'],
  ],
})}
`,
};
