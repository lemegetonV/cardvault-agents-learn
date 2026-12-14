import { figure, code, keyIdea, testerEye, interview, checkYourself } from '../../src/components.mjs';
import { chat, codeWalk, w, predict, doIt } from '../../src/blocks.mjs';
import { checkpointsLine } from '../diagrams/agents.mjs';

export default {
  minutes: 8,
  lede: 'In the toy interrupt script, InMemorySaver kept paused chats in RAM. In production, a restart or a second server would wipe RAM clean. This page shows how CardVault saves every graph step to Postgres, how it checks whether a chat is paused, and how we prove login tokens never land on disk.',
  body: `
<h2>A moment in the chat</h2>
<p>Watch what happens when <code>agent-service</code> restarts right in the middle of a confirmation. Press <b>Next message</b>.</p>
${chat([
  ['you', 'Please remove my debit card from the wallet.'],
  ['bot', 'Please confirm: Remove your DEBIT card ending 2045 from the wallet.'],
  ['note', 'agent-service restarts while alice reads the prompt. Server RAM is wiped, but the latest checkpoint sits safely in Postgres.'],
  ['tool', 'remove_card_from_wallet', 'confirmed: true', 'Resumed from Postgres checkpoint → REMOVED'],
  ['bot', 'Your DEBIT card ending 2045 has been removed from the wallet.'],
], { play: true, caption: 'Because every node’s state is stored in Postgres, a restart between Request 1 and Request 2 loses nothing.' })}

<h2>The idea in one picture</h2>
<p>A ${w('checkpoint')} is a snapshot of the graph’s entire <code>State</code> saved after one step. A ${w('thread')} is the ordered chain of checkpoints for one conversation, keyed by <code>thread_id</code>. CardVault sets <code>thread_id</code> to the <code>conversation_id</code>, so continuing a chat means loading the latest checkpoint of that thread.</p>
${figure({ svg: checkpointsLine(), caption: 'One remove-card conversation. Every step writes a checkpoint; Request 2 loads the last one and continues.' })}

<h2>Try it small</h2>
<p>Here is what LangGraph actually wrote to Postgres for one real remove-card conversation (two HTTP requests: propose, then Confirm) on a local CardVault:</p>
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
<p>Eight rows: one for the incoming message (<code>input</code>), then one per graph step (<code>loop</code>). Their ids sort in time order, so the latest checkpoint is the largest id. <code>checkpoint_writes</code> stores each step’s updates by channel: the four <code>State</code> fields, the <code>branch:to:…</code> routing choices, <code>__interrupt__</code> and <code>__resume__</code>.</p>
${predict('Suppose `agent-service` runs two copies behind a load balancer. Copy A handles Request 1 and pauses at Confirm. Copy B receives Request 2 (`POST /v1/chat/confirm`). How does Copy B know what to resume?', '<p>Copy B calls LangGraph with the same <code>thread_id</code> (the <code>conversation_id</code>). <code>AsyncPostgresSaver</code> loads the latest checkpoint from Postgres, so any server copy sees the exact paused state.</p>')}

<h2>See it in CardVault</h2>
<p>When the service boots, <code>checkpoints.py</code> opens a small database connection pool, prepares LangGraph’s tables, and compiles the graph once for every request to share. Click through the numbered stops.</p>
${codeWalk({
  title: 'app/services/agent/checkpoints.py',
  src: `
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
`,
  notes: [
    ['global _pool, _graph', '<p><code>global</code> (new Python keyword here) tells Python to update the two module-level variables at the top of the file instead of creating temporary local ones, so the one pool and one compiled graph live as long as the service.</p>'],
    ['AsyncConnectionPool(', '<p>A connection pool keeps 1 to 5 open Postgres connections ready to borrow. LangGraph’s checkpointer uses the <code>psycopg</code> driver rather than <code>asyncpg</code>, so <code>psycopg_url</code> strips <code>+asyncpg</code> from the URL.</p>'],
    ['kwargs={"autocommit": True,', '<p>Required connection settings from <code>langgraph-checkpoint-postgres</code> so each checkpoint writes cleanly without holding transactions open.</p>'],
    ['await saver.setup()', '<p>Creates or upgrades LangGraph’s own tables (<code>checkpoints</code>, <code>checkpoint_blobs</code>, <code>checkpoint_writes</code>, <code>checkpoint_migrations</code>). Safe to run on every boot; CardVault’s Alembic migrations do not touch them.</p>'],
    ['_graph = build_graph(saver)', '<p>Compiles the graph from <a href="/learn/langgraph-toy/">A toy graph first</a> with Postgres saving turned on.</p>'],
  ],
})}
<p>Both <code>POST /v1/chat</code> and <code>POST /v1/chat/confirm</code> check whether a conversation is currently paused using one tiny helper in <code>graph.py</code>:</p>
${codeWalk({
  title: 'app/services/agent/graph.py',
  src: `
def config_for(conversation_id: uuid.UUID) -> dict:
    return {"configurable": {"thread_id": str(conversation_id)}}


async def pending_action(graph: Any, conversation_id: uuid.UUID) -> dict | None:
    """The action this conversation is waiting to have confirmed, if any."""
    snapshot = await graph.aget_state(config_for(conversation_id))
    if not snapshot.next:  # the graph is not paused
        return None
    return snapshot.values.get("pending")
`,
  notes: [
    ['def config_for(', '<p>Maps CardVault’s <code>conversation_id</code> to LangGraph’s <code>thread_id</code> string.</p>'],
    ['await graph.aget_state(', '<p>Loads the latest checkpoint for this thread from Postgres. <code>snapshot.values</code> holds the saved <code>State</code> dictionary.</p>'],
    ['if not snapshot.next:', '<p><code>snapshot.next</code> lists nodes waiting to run. Empty means finished; non-empty (paused at <code>confirm</code>) means an action is waiting for alice.</p>'],
  ],
})}

<h2>What is never saved, and what stays</h2>
<p>In <a href="/learn/langgraph-graph/">The agent as a graph</a>, we kept alice’s login ${w('token')} in <code>Context</code> so it would never be checkpointed. CardVault tokens all start with <code>eyJhbGci</code>, so one query checks every stored value in Postgres:</p>
${code({ title: 'psql, agent database (real output)', lang: 'text', src: `
agent=# SELECT count(*) FROM checkpoint_blobs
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
<p>Zero matches across 114 blobs and 208 writes (and zero in <code>checkpoint_writes</code> too). Because checkpoints now store every chat’s messages, migration <code>0002</code> dropped the old <code>messages</code> table from <a href="/learn/svc-postgres/">Postgres: the agent’s memory and records</a>. The <code>conversations</code> table (who owns a chat) and <code>turns</code> table (per-request cost and ${w('trace')}) stay, because checkpoints store binary resume state rather than easy-to-query audit records.</p>
${keyIdea('<p><code>AsyncPostgresSaver</code> turns Postgres into the agent’s durable memory, keyed by <code>thread_id</code>. Paused confirmations survive restarts and multiple servers, while login tokens stay in per-request <code>Context</code> and never touch the database.</p>')}
${testerEye('<p>Test saved state like any database feature: restart <code>agent-service</code> between Request 1 and Request 2 and confirm the action still works, verify two threads never leak across each other, and run the <code>eyJhbGci</code> search in tests to prove no secret ever reaches the checkpoint tables.</p>')}

${checkYourself([
  {
    q: 'Why does CardVault use `AsyncPostgresSaver` in production instead of `InMemorySaver`?',
    options: [
      '`InMemorySaver` does not support `interrupt()`',
      'In-memory checkpoints disappear on a service restart and are invisible to other copies of the service',
      '`AsyncPostgresSaver` runs Claude calls faster',
      '`InMemorySaver` stores customer login tokens on disk',
    ],
    answer: 1,
    why: '<p>Saving checkpoints to Postgres keeps paused conversations alive across restarts and shared across every server copy. <code>InMemorySaver</code> supports <code>interrupt()</code> (as in the toy), Postgres does not speed up Claude, and <code>InMemorySaver</code> writes nothing to disk.</p>',
  },
  {
    q: 'If LangGraph checkpoints already store every conversation, why did CardVault keep the `conversations` and `turns` tables?',
    options: [
      'LangGraph crashes unless a table named `turns` exists',
      'Checkpoints only keep the last 2 messages',
      '`conversations` checks who owns a chat and `turns` stores readable traces, tokens and costs, whereas checkpoints store binary resume state',
      'Migration `0002` failed to drop them',
    ],
    answer: 2,
    why: '<p>Checkpoints store binary resume state rather than queryable ownership or cost tables. LangGraph needs only its own checkpoint tables, checkpoints keep the full chat, and migration <code>0002</code> dropped only <code>messages</code>.</p>',
  },
])}

${doIt({
  task: '<p>Write the two <code>psql</code> queries you would run after an automated Confirm test to verify: (1) how many checkpoints were saved for conversation <code>c97cc39c-f94c-42a9-aee4-cd64b0eeadc7</code>, and (2) that zero rows in <code>checkpoint_writes</code> contain a token prefix (<code>eyJhbGci</code>).</p>',
  hint: '<p>Filter <code>checkpoints</code> by <code>thread_id</code>, and use the same <code>position(\'eyJhbGci\' in encode(blob, \'escape\')) &gt; 0</code> check against <code>checkpoint_writes</code>.</p>',
  answer: '<pre><code>SELECT count(*) FROM checkpoints\nWHERE thread_id = \'c97cc39c-f94c-42a9-aee4-cd64b0eeadc7\';\n\nSELECT count(*) FROM checkpoint_writes\nWHERE position(\'eyJhbGci\' in encode(blob, \'escape\')) &gt; 0;</code></pre><p>The first should be greater than 0 (8 for a full propose-and-confirm turn); the second must always be 0.</p>',
})}

${interview({
  say: '<p>“We use LangGraph’s AsyncPostgresSaver as our checkpointer, keyed by conversation_id as the thread_id. After every node it saves the full graph state to Postgres, so paused confirmations survive restarts and work across multiple service instances. We check snapshot.next to see if a chat is paused, keep login tokens in per-request Context so zero tokens reach Postgres, and keep our own conversations and turns tables for ownership and cost traces.”</p>',
  qa: [
    ['Why not keep a paused agent in server memory while waiting for Confirm?', '<p>The customer might confirm minutes later, the container might restart, or a load balancer might send the Confirm request to another replica. Postgres checkpoints survive all three.</p>'],
    ['What is a thread_id in LangGraph?', '<p>The key that links a chain of checkpoints into one conversation. Invoking the graph with an existing <code>thread_id</code> resumes or continues from its latest checkpoint; a new <code>thread_id</code> starts a fresh conversation.</p>'],
    ['Do checkpoints replace your own database tables?', '<p>No. Checkpoints are LangGraph’s binary resume snapshots. Ownership checks (<code>conversations</code>) and queryable traces with tokens and dollar costs (<code>turns</code>) stay in our own tables.</p>'],
  ],
})}
`,
};
