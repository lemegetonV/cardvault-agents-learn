import { figure, code, keyIdea, testerEye, interview, lines, pyNote } from '../../src/components.mjs';
import { checkpointsLine } from '../diagrams/agents.mjs';

export default {
  minutes: 11,
  lede: 'In step 1, api.py loaded the conversation from a messages table before each turn and saved the new messages after it. In step 2 that code is gone. LangGraph’s checkpointer saves the whole graph state to Postgres after every step, and that saved state is what lets a paused conversation wait for Confirm. This lesson shows how it is set up and what it actually writes.',
  youWill: 'You will be able to explain what a checkpoint and a thread are, read the checkpointer setup, find a conversation’s checkpoints in Postgres, and say why the customer’s token never appears in them.',
  body: `
<h2>Checkpoints and threads</h2>
<p>A <strong>checkpoint</strong> is a snapshot of the graph’s whole state (the messages, the trace so far, any pending action) taken after a step. A <strong>thread</strong> is the series of checkpoints for one conversation, identified by a <code>thread_id</code>. CardVault uses the <code>conversation_id</code> as the thread id, so “load this conversation” simply means “load the latest checkpoint of this thread”.</p>
${figure({ svg: checkpointsLine(), caption: 'One remove-card conversation. Every step leaves a checkpoint; the second request continues from the last one.' })}

<h2>Setting up the checkpointer</h2>
${code({ title: 'app/services/agent/checkpoints.py', src: `
async def start(database_url: str) -> None:
    global _pool, _graph
    _pool = AsyncConnectionPool(
        psycopg_url(database_url),
        min_size=1,
        max_size=5,
        open=False,
        # The settings AsyncPostgresSaver needs (see its documentation).
        kwargs={"autocommit": True, "prepare_threshold": 0, "row_factory": dict_row},
    )
    await _pool.open()
    saver = AsyncPostgresSaver(_pool)
    await saver.setup()  # creates or upgrades its tables; safe to run every start
    _graph = build_graph(saver)
` })}
${lines([
  ['async def start(database_url: str) -> None:', '<p>Runs once, when the service starts (<code>main.py</code> registers it as a startup hook). It builds the graph a single time; every request then uses that same graph.</p>'],
  ['global _pool, _graph', '<p>The function assigns to two variables defined at the top of the file, not to new local ones. <code>global</code> says so. Module-level variables like these hold things that live as long as the service.</p>'],
  ['AsyncConnectionPool(psycopg_url(database_url), min_size=1, max_size=5, …)', '<p>A <strong>connection pool</strong>: a few open database connections that requests borrow and give back, instead of connecting each time. The checkpointer uses <strong>psycopg</strong>, a different Postgres driver from the rest of CardVault (asyncpg), so it gets its own small pool. <code>psycopg_url</code> rewrites the database address into the form psycopg expects.</p>'],
  ['kwargs={"autocommit": True, …}', '<p>Connection settings that LangGraph’s Postgres saver requires, copied from its documentation.</p>'],
  ['saver = AsyncPostgresSaver(_pool)', '<p>The checkpointer itself, from the <code>langgraph-checkpoint-postgres</code> package.</p>'],
  ['await saver.setup()', '<p>Creates its tables if they are missing (or upgrades them). These tables belong to LangGraph; CardVault’s own Alembic migrations do not touch them.</p>'],
  ['_graph = build_graph(saver)', '<p>Compiles the graph with the checkpointer, as in the previous lesson. From now on every <code>ainvoke</code> saves a checkpoint after each step.</p>'],
])}
${pyNote('<p><strong><code>global</code>.</strong> Inside a function, assigning <code>x = 1</code> normally creates a new variable that disappears when the function ends. <code>global x</code> makes the assignment change the variable defined at the top of the file instead. Use it sparingly; here it holds the one pool and the one graph the whole service shares, and <code>get_graph()</code> hands the graph to the endpoints.</p>')}

<h2>What it wrote, in Postgres</h2>
<p>These are real queries against the agent database after the remove-card conversation from the last lesson (<code>c97cc39c-…</code>), on a local CardVault:</p>
${code({ title: 'psql, agent database (real output)', lang: 'text', src: `
agent=# SELECT checkpoint_id, metadata->>'step' AS step, metadata->>'source' AS source
        FROM checkpoints WHERE thread_id = 'c97cc39c-f94c-42a9-aee4-cd64b0eeadc7'
        ORDER BY checkpoint_id;

            checkpoint_id             | step | source
--------------------------------------+------+--------
 1f1ecc44-dc5f-6bd3-bfff-b6fda38231ee | -1   | input
 1f1ecc44-dc60-6c48-8000-9d64864aaada | 0    | loop
 1f1ecc44-e5f8-61e3-8001-3e8724e64360 | 1    | loop
 1f1ecc44-e608-6a50-8002-4959e3cefa80 | 2    | loop
 1f1ecc44-ee72-64ef-8003-30d5835123b3 | 3    | loop
 1f1ecc44-ee86-64c2-8004-4b5c20a66468 | 4    | loop
 1f1ecc44-ef47-6125-8005-ab72871b4dc0 | 5    | loop
 1f1ecc44-f749-6c9b-8006-401390d69064 | 6    | loop
(8 rows)
` })}
<p>Eight checkpoints for one conversation of two requests: one when the customer’s message came in (<code>source = input</code>), then one per step of the graph (<code>loop</code>), numbered in order. The ids sort in time order, so “the latest checkpoint” is simply the largest id.</p>
${code({ title: 'psql, agent database (real output)', lang: 'text', src: `
agent=# SELECT DISTINCT channel FROM checkpoint_writes
        WHERE thread_id = 'c97cc39c-f94c-42a9-aee4-cd64b0eeadc7' ORDER BY 1;

       channel
----------------------
 __interrupt__
 __resume__
 branch:to:call_model
 branch:to:confirm
 branch:to:run_tools
 messages
 pending
 steps
 tool_calls
(9 rows)
` })}
<p><code>checkpoint_writes</code> records what each step wrote, by <strong>channel</strong>. Four channels are the fields of <code>State</code> (<code>messages</code>, <code>pending</code>, <code>steps</code>, <code>tool_calls</code>). The <code>branch:to:…</code> ones are the routing decisions. <code>__interrupt__</code> is the pause, holding the summary that became <code>pending_action</code>, and <code>__resume__</code> is the customer’s answer. The values themselves are stored in a compact binary form, so you read them through LangGraph rather than with SQL.</p>

<h2>Reading the saved state from code</h2>
${code({ title: 'app/services/agent/graph.py', src: `
async def pending_action(graph: Any, conversation_id: uuid.UUID) -> dict | None:
    """The action this conversation is waiting to have confirmed, if any."""
    snapshot = await graph.aget_state(config_for(conversation_id))
    if not snapshot.next:  # the graph is not paused
        return None
    return snapshot.values.get("pending")
` })}
${lines([
  ['await graph.aget_state(config_for(conversation_id))', '<p>Loads the latest checkpoint of this thread. <code>snapshot.values</code> is the state as a dictionary.</p>'],
  ['if not snapshot.next:', '<p><code>next</code> lists the nodes waiting to run. A finished graph has none; a graph paused at <code>confirm</code> has one. So this one line answers “is this conversation waiting for Confirm?”</p>'],
  ['return snapshot.values.get("pending")', '<p>The action and its summary, as saved before the pause.</p>'],
])}
<p>Both endpoints use this: <code>POST /v1/chat</code> refuses a new message with 409 <code>ACTION_PENDING</code> when it returns something, and <code>POST /v1/chat/confirm</code> refuses with 409 <code>NO_PENDING_ACTION</code> when it returns <code>None</code>. The database is the single source of truth, so it does not matter which copy of the service handles which request.</p>

<h2>What is never saved: the token</h2>
<p>The previous lesson kept the customer’s access token in the runtime context, not the state, precisely so it would not be checkpointed. That is easy to claim and easy to check. CardVault’s login tokens all start with the same characters, <code>eyJhbGci</code> (the encoded start of <code>{"alg":</code>), so a search through every stored value shows whether any slipped in:</p>
${code({ title: 'psql, agent database (real output)', lang: 'text', src: `
agent=# SELECT count(*) FROM checkpoint_blobs
        WHERE position('eyJhbGci' in encode(blob, 'escape')) > 0;
 count
-------
     0

agent=# SELECT count(*) FROM checkpoint_writes
        WHERE position('eyJhbGci' in encode(blob, 'escape')) > 0;
 count
-------
     0

agent=# SELECT count(*) AS blobs, (SELECT count(*) FROM checkpoint_writes) AS writes
        FROM checkpoint_blobs;
 blobs | writes
-------+--------
   114 |    208
` })}
<p>Zero matches across 114 stored values and 208 writes. When the customer confirms, the action runs with the token from the <em>second</em> request’s context, which is why a token is never needed from storage.</p>

<h2>Goodbye, messages table</h2>
<p>With the conversation in checkpoints, step 1’s <code>messages</code> table had no job left. It was removed the way schema changes are always made, with a migration:</p>
${code({ title: 'app/services/agent/migrations/versions/0002_drop_messages.py', src: `
revision = "0002"
down_revision = "0001"
...
def upgrade() -> None:
    op.drop_index("ix_messages_conversation_id", table_name="messages")
    op.drop_table("messages")
` })}
<p>The <code>conversations</code> table (who owns a chat) and <code>turns</code> (the trace per request) stay, because checkpoints answer “where is the graph?”, not “who may see this?” or “what did each request cost?”.</p>
${keyIdea('<p>The checkpointer is the agent’s memory: the full state after every step, keyed by conversation, in Postgres. It is what makes pausing safe, because the paused state lives in the database rather than in the memory of one server. Anything secret stays out of the state and travels in the per-request context.</p>')}

${testerEye('<p>Treat stored agent state like any stored data. Check that a pause survives a service restart (stop the agent between the two requests and confirm afterwards), that two conversations never see each other’s state, and, as above, that no secret reaches the tables. A query like the token search is cheap to add to a test suite.</p>')}

${interview({
  say: `<p>“We use LangGraph’s AsyncPostgresSaver as the checkpointer. After every node it saves the full graph state under a thread id, which is our conversation id. A paused conversation is just a thread whose latest checkpoint has a next node, so any instance of the service can resume it. The customer token is passed in the runtime context, never the state, and we verified no token is in the checkpoint tables. Our own tables keep conversation ownership and per-request traces.”</p>`,
  qa: [
    ['Why not keep the paused agent in memory until the customer confirms?', '<p>The customer may confirm minutes later, the service may restart, or a different instance may get the second request. In-memory state would be lost or on the wrong server. A database checkpoint survives all three.</p>'],
    ['What is a thread_id in LangGraph?', '<p>The key that groups checkpoints into one conversation. Every call with the same thread id continues from that thread’s latest checkpoint; a new thread id starts fresh.</p>'],
    ['Do checkpoints replace your own audit tables?', '<p>No. Checkpoints are LangGraph’s internal format for resuming, stored in a binary form. Ownership checks and the per-request trace with tokens and cost stay in our own tables, where they are easy to query and report on.</p>'],
  ],
})}
`,
};
