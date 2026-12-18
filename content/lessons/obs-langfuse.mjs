import { table, terminal, keyIdea, mixUp, pyNote, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { langfuseFlow } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'CardVault’s own turns table is great for tests, yet it cannot give you a visual timeline across every conversation. Langfuse is an open-source tracing UI built for LLM apps. See how CardVault wires it in through LangGraph callbacks, keeps card numbers out, and caught duplicate traces on day one.',
  body: `
<h2>A moment in the chat</h2>
<p>alice asks one question. Behind the short reply, Langfuse recorded every step. Press <b>Next message</b>.</p>
${chat([
  ['you', 'Why was my last payment declined?'],
  ['tool', 'list_wallet_transactions', '{"status": "DECLINED", "limit": 1}', 'Tailspin Air, INSUFFICIENT_FUNDS'],
  ['bot', 'Your payment to Tailspin Air was declined because there was not enough money on the card.'],
  ['note', 'Behind the reply: 14 Langfuse observations, 3 Claude calls, 8,168 input / 335 output tokens, $0.000985 total.'],
], { play: true, caption: 'Retold from a real Claude Haiku turn, shortened. The numbers in the note are real, read from Langfuse.' })}
<p><strong>Langfuse</strong> can be self-hosted or used as Langfuse Cloud (CardVault uses Langfuse Cloud). It fills the three gaps from <a href="/learn/obs-traces/">Traces: what the agent did</a>: nested trees, exact prompts and replies, and cross-conversation search by customer, session, tag, cost or latency.</p>

<h2>The idea in one picture</h2>
<p>You do not sprinkle tracing calls across every graph node. LangGraph sends run events to ${w('callback', 'callbacks')}, and Langfuse ships a ready-made <code>CallbackHandler</code>. Press <b>Start</b> to follow one turn.</p>
${walk({
  id: 'langfuse-flow',
  svg: langfuseFlow(),
  steps: [
    { title: 'Create one trace_id', note: '`api.py` creates a fresh UUID and passes Langfuse’s handler and metadata into the LangGraph run.' },
    { title: 'Stream events and mask', note: 'As nodes, Claude and tools run, `CallbackHandler` receives events and masks card numbers before anything leaves.' },
    { title: 'Batch in the background', note: 'Spans upload to Langfuse Cloud in background batches after the reply, so a slow network never delays alice.' },
    { title: 'Link to turns', note: '`api.py` also writes our own trace in Postgres using the same id (32 hex chars in Langfuse), linking both views.' },
  ],
})}

<h2>One turn, step by step</h2>
<p>Here are all 16 observations of a different, scripted turn (so not the 14 above) fetched back from the Langfuse API (using the ${w('fake model')} to search help articles, list declined transactions, then answer):</p>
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
<p>Langfuse calls each ${w('span')} an <strong>observation</strong>, of three types here: <code>CHAIN</code> (graph nodes and routing functions), <code>GENERATION</code> (model calls with prompts and tokens), and <code>TOOL</code> (tool calls). Read it as Think, Act, Observe repeating until the final answer.</p>
${predict('What happens in CI or on your laptop when `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` are not set?', '<p>Tracing stays cleanly <b>off</b>. <code>tracing.start()</code> creates no client, <code>tracing.callbacks()</code> returns <code>[]</code>, nothing leaves the machine, and Postgres still saves our own <code>turns</code> trace.</p>')}

<h2>See it in CardVault</h2>
<p>Everything lives in <code>tracing.py</code> and two arguments in <code>api.py</code>. First, see how the client starts, filters duplicate spans, and masks card data at any nesting depth. Click the numbered stops.</p>
${codeWalk({
  title: 'app/services/agent/tracing.py',
  src: `
def mask(*, data: Any, **kwargs: Any) -> Any:
    """Hide card numbers and tokens in anything sent to Langfuse, however deeply nested."""
    if isinstance(data, str):
        return safety.mask_card_data(data)[0]
    if isinstance(data, dict):
        return {key: mask(data=value) for key, value in data.items()}
    if isinstance(data, list | tuple):
        return [mask(data=value) for value in data]
    return data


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
`,
  notes: [
    ['def mask(*, data: Any, **kwargs: Any)', '<p>Runs the card-number filter from <a href="/learn/safety-pii-and-limits/">Masking card numbers, and limits</a> recursively over every string inside prompts, tool results and replies before upload.</p>'],
    ['global _client', '<p>Updates the module-level <code>_client</code> variable (like <code>checkpoints.py</code> in <a href="/learn/langgraph-memory/">Remembering the conversation</a>). Without keys, the service logs “off” and skips importing Langfuse.</p>'],
    ['should_export_span=is_langfuse_span', '<p>Langfuse builds on <strong>OpenTelemetry</strong>. The Anthropic SDK also emits OpenTelemetry spans per API call, which at first showed every model call twice as separate traces. Exporting only Langfuse’s own spans fixed the duplicates.</p>'],
  ],
})}
${pyNote('<p>The bare <code>*</code> in <code>def mask(*, data, **kwargs)</code> requires <code>data</code> to be passed by name (<code>mask(data=…)</code>), matching how Langfuse invokes it. <code>**kwargs</code> accepts extra named arguments safely if Langfuse adds any later.</p>')}
<p>Next, see how each request passes our <code>trace_id</code>, conversation session, customer id and model tag, and how <code>tool_span</code> names individual tool calls inside <code>run_tools</code>:</p>
${codeWalk({
  title: 'app/services/agent/tracing.py',
  src: `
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
`,
  notes: [
    ['trace_context={"trace_id":', '<p>Reuses CardVault’s own <code>trace_id</code> as 32 lowercase hex characters so a <code>turns</code> row and its Langfuse trace link directly.</p>'],
    ['"langfuse_session_id":', '<p>Maps one conversation to one Langfuse <strong>session</strong> so multi-turn chats group together.</p>'],
    ['"langfuse_tags":', '<p>Tags each trace with the model name so fake-model test traffic stays separate from real Claude turns.</p>'],
  ],
})}
${codeWalk({
  title: 'app/services/agent/api.py',
  src: `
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
`,
  notes: [
    ['trace_id = uuid.uuid4()', '<p>Generated once before running the graph so both Langfuse and Postgres store the same id.</p>'],
    ['callbacks=tracing.callbacks(trace_id)', '<p><code>run_turn</code> forwards both into LangGraph’s config; <code>run_tools</code> wraps each plain Python tool in <code>async with tracing.tool_span(…)</code> so Langfuse shows <code>TOOL list_wallet_transactions</code> instead of only <code>run_tools</code>.</p>'],
  ],
})}
<p>Here are the three Claude calls Langfuse recorded for alice’s real “Why was my last payment declined?” turn, in the order Langfuse listed them. The totals match CardVault’s own <code>turns</code> row exactly:</p>
${table(['Model call', 'Tokens in / out', 'Cost (Langfuse)'], [
  ['Claude call', '3,426 / 124', '$0.000405'],
  ['Claude call', '2,628 / 132', '$0.000329'],
  ['Claude call', '2,114 / 79', '$0.000251'],
  ['Total', '8,168 / 335', '$0.000985'],
])}
${mixUp('<p>“The Langfuse trace says DECLINED, so something crashed.” That word is inside alice’s transaction data, repeated across every graph step’s state. Check a span’s level and status message to tell whether a step actually failed.</p>')}
${keyIdea('<p>LangGraph’s callback hook wires Langfuse into the whole agent in a few lines: shared <code>trace_id</code>, conversation sessions, recursive card-data masking, background batching, and OpenTelemetry span filtering.</p>')}
${testerEye('<p>Sharing one <code>trace_id</code> lets failing evals print a direct link to the exact prompt and tool outputs in Langfuse. Also inspect live traces with human eyes: duplicate Anthropic spans were caught by looking, not by a unit test.</p>')}

${checkYourself([
  {
    q: 'Why does `mask()` call itself when it meets a dictionary or a list?',
    options: ['To make uploads faster', 'Because a card number can sit inside nested prompts, tool results and lists, at any depth', 'Because Langfuse cannot read strings', 'To remove every number from the trace'],
    answer: 1,
    why: '<p>Data sent to Langfuse is nested: messages inside lists inside dictionaries. Calling <code>mask()</code> on every value reaches each string, wherever it sits. Only card numbers are hidden, not every number, and speed has nothing to do with it.</p>',
  },
  {
    q: 'Why does CardVault pass its own `trace_id` to Langfuse instead of letting Langfuse generate a fresh one?',
    options: ['Langfuse cannot generate ids', 'So a Postgres `turns` row, log line or failing test maps straight to the matching Langfuse trace', 'It halves token cost', 'To hide the `conversation_id`'],
    answer: 1,
    why: '<p>Using one shared id lets developers and tests jump directly between Postgres records and Langfuse. Langfuse can generate ids, ids do not affect token cost, and <code>conversation_id</code> is sent separately as <code>langfuse_session_id</code>.</p>',
  },
  {
    q: 'When Langfuse was first switched on, every Claude call appeared twice. Why?',
    options: ['LangGraph ran `call_model` twice per step', 'The Anthropic SDK emitted its own OpenTelemetry spans, which Langfuse exported as separate traces', 'The `mask()` function duplicated every span', 'Langfuse always doubles generations'],
    answer: 1,
    why: '<p>Langfuse builds on OpenTelemetry and exports spans from instrumented SDKs by default. Setting <code>should_export_span=is_langfuse_span</code> filtered out the duplicate Anthropic spans; neither LangGraph nor <code>mask()</code> ran twice.</p>',
  },
])}

${doIt({
  task: '<p>Trace <code>tracing.mask(data=…)</code> on this nested dictionary before it leaves for Langfuse: <code>{"tool": "chat", "messages": ["My card is 4111 1111 1111 1111", {"ok": True}]}</code>. Which values change, and which stay untouched?</p>',
  hint: '<p>Follow the three <code>isinstance</code> branches in <code>mask()</code>: strings get masked, dicts and lists recurse, and other types return unchanged.</p>',
  answer: '<pre><code>{"tool": "chat", "messages": ["My card is •••• 1111", {"ok": True}]}</code></pre><p><code>mask()</code> walks into the list and inner dict, replaces the card number inside the string using <code>safety.mask_card_data</code>, leaves ordinary strings like <code>"chat"</code> alone, and returns the boolean <code>True</code> unchanged.</p>',
})}

${interview({
  say: '<p>“We send every LangGraph run to Langfuse via its CallbackHandler, sharing our own trace_id with Postgres, mapping conversations to sessions and customers to users, and tagging by model. Tracing stays off without keys, uploads in background batches, masks card numbers recursively before anything leaves, and uses should_export_span to avoid duplicate OpenTelemetry traces from the Anthropic SDK.”</p>',
  qa: [
    ['How do you prevent sensitive customer data from leaking into a tracing service?', '<p>Mask before export, never afterwards. Pass a recursive mask function to the tracing client that applies the same card-number and token filter used on replies, store customer ids rather than names, and filter which spans get exported.</p>'],
    ['When an agent gives a wrong answer, what do you check first in Langfuse?', '<p>Start with the TOOL observations: did it call the right tools with the right arguments, and did the returned data contain the answer? Then open the GENERATION prompt to check whether the needed fact and rule were clear. That separates tool/data, retrieval and prompt issues.</p>'],
  ],
})}
`,
};
