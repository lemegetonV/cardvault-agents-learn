import { figure, code, keyIdea, testerEye, interview, checkYourself } from '../../src/components.mjs';
import { chat, codeWalk, w, predict, doIt } from '../../src/blocks.mjs';
import { agentGraph } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'You built a toy graph from a state, nodes, edges and a routing function. Now open CardVault’s real graph.py to see how Claude, the bank’s tools, the 8-call limit and alice’s login token fit into those exact blocks.',
  body: `
<h2>A moment in the chat</h2>
<p>Here is alice’s declined-payment question again, this time running through LangGraph. Press <b>Next message</b>.</p>
${chat([
  ['you', 'Why was my last payment declined?'],
  ['tool', 'list_wallet_transactions', '{"status": "DECLINED", "limit": 1}', 'Tailspin Air, 9021575 cents, INSUFFICIENT_FUNDS, card ca4d…0002'],
  ['tool', 'list_cards', '{}', 'DEBIT ending 2045, 157928 cents available'],
  ['bot', 'Your payment of $90,215.75 to Tailspin Air was declined because your debit card ending 2045 had $1,579.28 available.'],
], { play: true, caption: 'Behind the scenes, this turn visits call_model → run_tools → call_model → run_tools → call_model → END.' })}
<p>The customer sees the exact same reply as in <a href="/learn/agent-loop/">The real loop, stop by stop</a>. Under the hood, each step of the loop is now a LangGraph node.</p>

<h2>The idea in one picture</h2>
${figure({ svg: agentGraph(), caption: 'CardVault’s graph. Gold routes are Claude asking for tools or an action; the dashed red route is the 8-call safety limit.' })}
<p>Match each box to <a href="/learn/langgraph-toy/">A toy graph first</a>: <code>call_model</code> is Think, <code>run_tools</code> is Act and Observe, and <code>confirm</code> is the new pause step covered in <a href="/learn/langgraph-interrupts/">Asking the customer first: interrupts</a>. Notice the safety limit is enforced by a routing function in code, never left to the prompt.</p>

<h2>Try it small</h2>
<p>In the toy graph, every returned key replaced the old value. For a chat history, copying the whole message list in every node would be clumsy. LangGraph solves this with a ${w('reducer')}, declared with Python’s <strong><code>Annotated</code></strong> type hint (a new construct here):</p>
${code({ title: 'Example · the shape of LangGraph’s MessagesState', src: `
from typing import Annotated, TypedDict

from langchain_core.messages import AnyMessage
from langgraph.graph.message import add_messages


class MessagesState(TypedDict):
    messages: Annotated[list[AnyMessage], add_messages]
` })}
<p>Read <code>Annotated[list[AnyMessage], add_messages]</code> in two parts. The first item, <code>list[AnyMessage]</code> (a list of any kind of message), is the normal type hint; anything after the comma is extra metadata for a library. LangGraph reads <code>add_messages</code> and <em>appends</em> returned messages instead of overwriting the list.</p>
${predict('`state["messages"]` currently holds 2 messages and `state["tool_calls"]` is `0`. A node returns `{"messages": [reply], "tool_calls": 1}`. What is in `state` after LangGraph merges it?', '<p><code>state["messages"]</code> now holds <strong>3</strong> messages (the old 2 plus <code>reply</code>, thanks to the <code>add_messages</code> reducer). <code>state["tool_calls"]</code> has no reducer, so it is replaced and becomes <code>1</code>.</p>')}

<h2>See it in CardVault</h2>
<p>First, look at what goes into <code>State</code>, what stays out in <code>Context</code>, and how <code>call_model</code> runs Think. Click the numbered stops in order.</p>
${codeWalk({
  title: 'app/services/agent/graph.py',
  src: `
class State(MessagesState):
...
    tool_calls: int  # tool calls so far in this turn
    steps: list[dict]  # the trace: one entry per model call and per tool call
    pending: dict | None  # an action waiting for the customer's Confirm


@dataclass
class Context:
    """Per-request values the nodes need but that must never be saved in the checkpoint."""

    model: BaseChatModel
    token: str  # the customer's access token, passed on to the bank APIs
...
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
`,
  notes: [
    ['class State(MessagesState):', '<p>Inherits the <code>messages</code> field (with its append reducer) from <code>MessagesState</code>, and adds three plain fields that nodes overwrite: <code>tool_calls</code>, <code>steps</code> and <code>pending</code>.</p>'],
    ['class Context:', '<p>A dataclass (from <a href="/learn/py-classes/">Classes, type hints and @</a>) holding the model and alice’s login ' + w('token') + '. Because <code>State</code> is saved to Postgres after every node, secrets must live in <code>Context</code> instead, which is never checkpointed.</p>'],
    ['async def call_model(', '<p>An async node (see <a href="/learn/py-async/">async and await</a>). LangGraph passes the current <code>state</code> and a <code>runtime</code> object whose <code>runtime.context</code> holds <code>model</code> and <code>token</code>.</p>'],
    ['bind_tools(tools.ALL_DEFINITIONS)', '<p>Attaches all tool definitions (read-only tools plus the three action tools) to the model for this call.</p>'],
    ['*state["messages"]', '<p>The single star <code>*</code> unpacks one list inside another, so this builds a fresh list with the ' + w('system prompt') + ' first followed by every message in the chat.</p>'],
    ['return {"messages": [response],', '<p>Returns only what changed: <code>response</code> is appended to <code>messages</code> by its reducer, while <code>steps</code> replaces the ' + w('trace') + ' list with the old items plus this new step.</p>'],
  ],
})}
<p><code>run_tools</code> runs each read-only tool with <code>runtime.context.token</code> and wraps results in <code>ToolMessage</code>, while any action tool is checked and placed in <code>pending</code> instead of running. Next, read the routing functions and how <code>run_turn</code> invokes the graph:</p>
${codeWalk({
  title: 'app/services/agent/graph.py',
  src: `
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
...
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
`,
  notes: [
    ['last = state["messages"][-1]', '<p>Index <code>-1</code> reads the newest message. If Claude refused or asked for no tools, <code>after_model</code> returns <code>END</code>; otherwise it routes to <code>run_tools</code>.</p>'],
    ['if state["tool_calls"] > tool_limit():', '<p><code>tool_limit()</code> returns <code>MAX_TOOL_CALLS</code> (8). Over the limit ends the turn; a waiting action goes to <code>confirm</code>; otherwise the loop returns to <code>call_model</code>.</p>'],
    ['config = config_for(conversation_id)', '<p>Builds <code>{"configurable": {"thread_id": "&lt;id&gt;"}}</code> so the checkpointer loads and saves under this conversation’s ' + w('thread') + '.</p>'],
    ['"messages": [HumanMessage(message)]', '<p>Because <code>messages</code> has a reducer, this appends alice’s new message to the saved chat while resetting the per-turn counters to zero.</p>'],
    ['run_config = {**config,', '<p><code>**config</code> copies the keys of <code>config</code> into a new dictionary alongside tracing callbacks (explained in <a href="/learn/obs-langfuse/">Langfuse</a>).</p>'],
    ['await graph.ainvoke(start, run_config, context=context)', '<p>Runs the graph until it hits <code>END</code> or pauses at an ' + w('interrupt') + '. The context travels for this one request only, and <code>aget_state</code> reads the saved state afterwards.</p>'],
  ],
})}
${keyIdea('<p>Claude decides <em>what</em> it wants; your routing functions decide <em>what happens next</em>. Keeping credentials in <code>Context</code> instead of <code>State</code> ensures login tokens never touch the checkpoint database.</p>')}
${testerEye('<p>Every arrow in the graph diagram is a test path: direct answer, one tool, multiple tools, refusal, tool limit, Confirm and Cancel. With the ' + w('fake model') + ', each edge is a fast, deterministic test.</p>')}

${checkYourself([
  {
    q: 'Why does CardVault put `token` in `Context` rather than `State`?',
    options: [
      '`State` can only hold integers and strings, not login tokens',
      '`State` is saved to Postgres after every node, and login tokens must never be stored in the database',
      'Nodes cannot read fields from `State`',
      'LangGraph forbids strings longer than 20 characters in `State`',
    ],
    answer: 1,
    why: '<p>Checkpoints write the entire <code>State</code> to Postgres after every step, so keeping <code>token</code> in per-request <code>Context</code> keeps credentials out of storage. <code>State</code> can hold strings of any length and every node reads it directly.</p>',
  },
  {
    q: 'After `run_tools`, `state["tool_calls"]` is `2` and `state["pending"]` holds a proposed card removal. What does `after_tools` return?',
    options: [
      '`END`',
      '`"call_model"`',
      '`"confirm"`',
      '`"run_tools"`',
    ],
    answer: 2,
    why: '<p><code>2</code> is not over 8, so the first check passes; <code>pending</code> is set, so <code>after_tools</code> returns <code>"confirm"</code>. It returns <code>END</code> only over 8 calls, <code>"call_model"</code> when nothing is pending, and never routes back to <code>"run_tools"</code>.</p>',
  },
])}

${doIt({
  task: '<p>alice asks: “Is my credit card in the wallet?” Claude calls <code>get_wallet_status</code> once, reads the result, and answers in text. Write the exact sequence of nodes and routing functions that run from <code>START</code> to <code>END</code>.</p>',
  hint: '<p>Start at <code>call_model</code>, check what <code>after_model</code> returns when a tool is requested, then follow <code>run_tools</code> and <code>after_tools</code>.</p>',
  answer: '<ol><li><code>START</code> → <code>call_model</code> (asks for <code>get_wallet_status</code>)</li><li><code>after_model</code> → returns <code>"run_tools"</code></li><li><code>run_tools</code> (runs <code>get_wallet_status</code>, sets <code>tool_calls = 1</code>, <code>pending = None</code>)</li><li><code>after_tools</code> → returns <code>"call_model"</code></li><li><code>call_model</code> (writes the text answer, no tool calls)</li><li><code>after_model</code> → returns <code>END</code></li></ol><p><code>confirm</code> is never visited because <code>get_wallet_status</code> is read-only.</p>',
})}

${interview({
  say: '<p>“Our agent is a LangGraph StateGraph with three nodes: call_model, run_tools and confirm. State inherits MessagesState so new messages append via a reducer, plus tool_calls, steps and pending. The model and customer token pass through a per-request Context so tokens are never checkpointed. Small pure routing functions enforce the 8-call limit and send actions to confirm.”</p>',
  qa: [
    ['What is a reducer in LangGraph?', '<p>A function attached to a state field with <code>Annotated</code> that defines how a node’s update merges with the current value. <code>add_messages</code> appends new messages instead of replacing the list.</p>'],
    ['Why keep the customer’s access token in runtime Context instead of State?', '<p>Because the checkpointer writes State to Postgres after every node. Putting tokens in Context keeps credentials per-request in memory and never saves them at rest.</p>'],
    ['Why write the nodes and edges explicitly instead of using a prebuilt agent helper?', '<p>Explicit nodes and routing functions make safety rules such as human confirmation and tool-call caps visible in code and easy to test edge by edge.</p>'],
  ],
})}
`,
};
