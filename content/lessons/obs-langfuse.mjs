import { code, lines, terminal, figure, table, keyIdea, mixUp, testerEye, pyNote, checkYourself, interview } from '../../src/components.mjs';
import { langfuseFlow } from '../diagrams/agents.mjs';

export default {
  minutes: 11,
  lede: 'Langfuse is a tracing tool made for language-model apps. You send it your traces, and it gives you a web screen to browse every conversation as a tree of steps, with the exact prompts, the replies, token counts, cost and time, and filters across all of them. This lesson shows how CardVault sends each turn to Langfuse with a few lines of code, how card data stays out, and two real surprises from switching it on.',
  youWill: 'You will be able to explain how LangGraph reports to Langfuse through callbacks, read CardVault’s tracing.py, and read a real Langfuse trace of a support-assistant turn.',
  body: `
<h2>From our trace to a tracing tool</h2>
<p>In <a href="/learn/obs-traces/">Traces: what the agent did</a> you saw that CardVault’s own trace is flat, per turn and has no screen. Langfuse fills those gaps. It is open source and can run on your own servers; CardVault uses the hosted version, Langfuse Cloud. Teams use tools like it to debug a bad answer, to watch cost and speed, and later to collect examples for evaluations.</p>
${figure({ svg: langfuseFlow(), caption: 'Each turn is traced twice under one id: our own trace in the turns table, and a detailed tree in Langfuse, sent after the reply.' })}

<h2>How it connects: callbacks</h2>
<p>You do not have to add tracing code to every node. LangGraph, like the LangChain library it is built on, reports what it is doing to <strong>callbacks</strong>: objects you hand it that are told “this node started”, “the model returned this”, “this finished”. Langfuse ships one, the <code>CallbackHandler</code>. CardVault passes it in for each request:</p>
${code({ title: 'app/services/agent/tracing.py', src: `
def callbacks(trace_id: uuid.UUID) -> list:
    """The callback handlers for one request: Langfuse's, or none when tracing is off."""
    if _client is None:
        return []
    from langfuse.langchain import CallbackHandler

    return [CallbackHandler(trace_context={"trace_id": langfuse_trace_id(trace_id)})]


def metadata(name: str, conversation_id: uuid.UUID, customer_id: uuid.UUID, model: str) -> dict:
    """Trace attributes Langfuse reads from the run's metadata: a conversation is a
    Langfuse *session*, a customer a *user*, so both can be filtered on."""
    return {
        "langfuse_trace_name": name,
        "langfuse_session_id": str(conversation_id),
        "langfuse_user_id": str(customer_id),
        "langfuse_tags": ["support-assistant", model],
    }
` })}
${lines([
  ['if _client is None: return []', '<p>No Langfuse client means tracing is off, so the graph gets no callbacks and sends nothing.</p>'],
  ['from langfuse.langchain import CallbackHandler', '<p>An import inside a function runs only when the function does, so a service without Langfuse keys never loads it.</p>'],
  ['trace_context={"trace_id": langfuse_trace_id(trace_id)}', '<p>Tells Langfuse to use <em>our</em> trace id, written as 32 hex characters (a UUID without dashes). A row in <code>turns</code> and its Langfuse trace can be found from each other.</p>'],
  ['"langfuse_session_id": str(conversation_id)', '<p>Langfuse groups traces into <strong>sessions</strong>. One conversation is one session, so all of a chat’s turns appear together.</p>'],
  ['"langfuse_tags": ["support-assistant", model]', '<p>Tags to filter on, including the model name, so fake-model test runs and real Claude turns are easy to tell apart.</p>'],
])}
<p>In <code>api.py</code>, the request makes the trace id first, then runs the graph with both:</p>
${code({ title: 'app/services/agent/api.py', src: `
    trace_id = uuid.uuid4()  # also the Langfuse trace id, when tracing is on
    name = "chat" if message is not None else "confirm"
    started = time.monotonic()
    try:
        turn: Turn = await run_turn(
            get_graph(),
            conversation_id,
            context,
            message,
            confirmed,
            callbacks=tracing.callbacks(trace_id),
            metadata=tracing.metadata(name, conversation_id, customer.customer_id, model_name),
        )
` })}
<p><code>run_turn</code> adds them to the graph’s run configuration, as you saw in <a href="/learn/langgraph-graph/">The agent as a graph</a>, and LangGraph does the rest.</p>

<h2>Off unless the keys are set</h2>
<p>Langfuse needs two keys, a public one and a secret one, from the Langfuse project. CardVault starts the client at service start-up only when both are present:</p>
${code({ title: 'app/services/agent/tracing.py', src: `
def start() -> None:
    """Create the Langfuse client at service start-up, if the keys are set."""
    global _client
    if not configured():
        log.info("langfuse tracing off (no keys)")
        return
    from langfuse import Langfuse, is_langfuse_span  # imported only when used

    # Export only Langfuse's own spans. The Anthropic SDK also creates an OpenTelemetry span
    # for every API call; by default Langfuse would send each one as a separate, second
    # trace ("anthropic.messages.create"), so every model call would appear twice.
    _client = Langfuse(mask=mask, should_export_span=is_langfuse_span)
    log.info("langfuse tracing on")
` })}
${lines([
  ['global _client', '<p>Lets the function change the module-level variable <code>_client</code> instead of creating a local one with the same name.</p>'],
  ['Langfuse(mask=mask, …)', '<p>Every piece of data is passed through <code>mask</code> before it leaves the service (next section).</p>'],
  ['should_export_span=is_langfuse_span', '<p>Langfuse is built on <strong>OpenTelemetry</strong>, the common standard for traces. Other libraries can create spans too, and the Anthropic SDK does, one per API call. With the default settings each of those arrived as a second, separate trace, so the list showed every model call twice. This setting sends only Langfuse’s own spans.</p>'],
])}
<p>So local runs, the smoke test and CI, which have no keys, send nothing anywhere. The spans are sent in the background, in batches, so a slow or unreachable Langfuse never slows a reply; <code>stop()</code> flushes the last batch when the service shuts down.</p>

<h2>Card data never leaves</h2>
<p>A trace contains everything: prompts, tool results, replies. Messages and replies are already masked, but tool results and prompts pass through the trace too. So the same filter from <a href="/learn/safety-pii-and-limits/">Masking card numbers, and limits</a> runs over every value sent:</p>
${code({ title: 'app/services/agent/tracing.py', src: `
def mask(*, data: Any, **kwargs: Any) -> Any:
    """Hide card numbers and tokens in anything sent to Langfuse, however deeply nested."""
    if isinstance(data, str):
        return safety.mask_card_data(data)[0]
    if isinstance(data, dict):
        return {key: mask(data=value) for key, value in data.items()}
    if isinstance(data, list | tuple):
        return [mask(data=value) for value in data]
    return data
` })}
${pyNote('<p>The <code>*</code> in <code>(*, data, **kwargs)</code> means <code>data</code> must be passed by name, <code>mask(data=...)</code>, which is how Langfuse calls it. <code>**kwargs</code> accepts any other named arguments Langfuse may add, so a new Langfuse version cannot break the function. Calling <code>mask</code> on each value of a dictionary or list is recursion again, which is how it reaches text nested at any depth.</p>')}

<h2>Naming the tool steps</h2>
<p>CardVault’s tools are plain functions called from inside the <code>run_tools</code> node, so at first Langfuse showed only “run_tools”, not which tool ran. A small helper reports each call as its own TOOL step, using the same callbacks:</p>
${code({ title: 'app/services/agent/graph.py', src: `
    for call in state["messages"][-1].tool_calls:
        async with tracing.tool_span(call["name"], call["args"]) as span:
` })}
<p><code>tool_span</code> tells the callbacks “tool <code>list_wallet_transactions</code> started with this input” when the block starts, and sends what it returned when the block ends, or the error if it fails. An <code>async with</code> block is a set-up and clean-up pair around some code, like <code>try … finally</code> in the toy tracer, made reusable.</p>

<h2>A real trace</h2>
<p>Here are the steps of one turn, read back from Langfuse in the order they started. The fake model was asked something that made it search the help articles, then list declined transactions, then answer:</p>
${terminal([['(observations of one trace, from the Langfuse API)', `CHAIN LangGraph
CHAIN call_model
GENERATION FakeModel
CHAIN after_model
CHAIN run_tools
TOOL search_help_articles
CHAIN after_tools
CHAIN call_model
GENERATION FakeModel
CHAIN after_model
CHAIN run_tools
TOOL list_wallet_transactions
CHAIN after_tools
CHAIN call_model
GENERATION FakeModel
CHAIN after_model`]], 'Real output (16 observations)')}
<p>Langfuse calls each span an <strong>observation</strong>, of three main types here. A CHAIN is a graph step: a node, or a routing function such as <code>after_model</code>. A GENERATION is a model call, with its prompt, reply and tokens. A TOOL is a tool call. Read it as Think, Act, Observe: <code>call_model</code>, then <code>run_tools</code>, then back to <code>call_model</code>.</p>
<p>With the real model, alice asked “Why was my last payment declined?”. Langfuse showed 14 observations, three of them Claude calls:</p>
${table(['Model call', 'Tokens in / out', 'Cost (Langfuse)'], [
  ['1: decide to look', '3,426 / 124', '$0.000405'],
  ['2: after the first tool', '2,628 / 132', '$0.000329'],
  ['3: the answer', '2,114 / 79', '$0.000251'],
  ['Total', '8,168 / 335', '$0.000985'],
])}
<p>The totals match CardVault’s own trace of that turn exactly, which is a useful check that both record the same thing.</p>
${mixUp('<p>“The trace says DECLINED, so something failed.” The word was in the <em>data</em>: alice’s transactions have the status DECLINED, and every graph step’s input carries the whole conversation, so one word appears dozens of times. Whether a step failed is shown by its level and status message, and every step here was normal.</p>')}

${keyIdea('<p>LangGraph reports every node, model call and tool call to callbacks; Langfuse’s CallbackHandler turns them into a trace under our own trace id, with the conversation as session and the customer as user. Tracing is off without keys, everything sent is masked, and only Langfuse’s own spans are exported.</p>')}

${testerEye('<p>Langfuse shows the exact prompt each model call received, so “why did it say that?” can be answered from evidence. Because it shares the trace id with the <code>turns</code> table, a failing test or evaluation can print a link straight to the full trace. Check traces too: the duplicate traces here were found by looking, not by a test.</p>')}

${checkYourself([
  {
    q: 'The agent runs in CI with no Langfuse keys. What happens to its traces?',
    options: ['They are queued until keys are added', 'Nothing is sent; the turns table still has our own trace', 'The service fails to start', 'They go to a default Langfuse project'],
    answer: 1,
    why: '<p><code>start()</code> creates no client without both keys, so <code>callbacks()</code> returns an empty list and nothing is sent. Our own trace is stored either way.</p>',
  },
  {
    q: 'Why does CardVault pass its own trace_id to Langfuse instead of letting Langfuse make one?',
    options: ['Langfuse cannot make ids', 'So a turns row and its Langfuse trace can be found from each other', 'It is faster', 'To hide the conversation id'],
    answer: 1,
    why: '<p>One id in both places means a test failure, a log line or a customer complaint can lead straight to the detailed trace.</p>',
  },
  {
    q: 'Every model call showed up twice in Langfuse. What was the cause?',
    options: ['The graph ran twice', 'The Anthropic SDK’s own OpenTelemetry spans were also exported, as separate traces', 'The mask copied each span', 'Langfuse always does this'],
    answer: 1,
    why: '<p>Langfuse exports spans from known model libraries by default. Setting <code>should_export_span</code> to send only Langfuse’s own spans removed the duplicates.</p>',
  },
])}

${interview({
  say: `<p>“We trace the agent with Langfuse. LangGraph reports each node, model call and tool call to a callback handler, so wiring it in was a few lines: the handler and some metadata go in the run config, with our own trace id, the conversation as the session and the customer as the user. It is off without keys, a mask runs our card-number filter over everything sent, and spans are sent in the background so tracing never slows a reply. Switching it on we found every model call traced twice, from the Anthropic SDK’s own spans, and fixed it with an export filter.”</p>`,
  qa: [
    ['How do you make sure traces do not leak sensitive data?', '<p>Mask before sending, not after. The tracing client takes a mask function that runs over every input, output and metadata value; ours reuses the same card-number filter as the replies. Also send only the spans you mean to, and keep customer identifiers to ids, not names.</p>'],
    ['What would you look at in a trace when an agent gives a wrong answer?', '<p>The tool calls and their outputs first: did it call the right tool with the right input, and did the data contain the answer? Then the generation’s exact prompt: was the needed fact there, and was the instruction clear? That separates a data problem, a retrieval problem and a model or prompt problem.</p>'],
  ],
})}
`,
};
