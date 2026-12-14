import { figure, keyIdea, testerEye, interview, checkYourself, code } from '../../src/components.mjs';
import { chat, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { agentTables } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'The model forgets everything between calls, and a bank must always be able to say what its assistant said and did. Both needs have the same answer: the assistant writes things down in a database. CardVault uses Postgres, the most common database behind Python services.',
  body: `
<h2>A moment in the chat</h2>
${chat([
  ['you', 'How much is left on my debit card?'],
  ['tool', 'list_cards', '{}', 'DEBIT ending 2045, 157928 cents available'],
  ['bot', 'Your debit card ending 2045 has $1,579.28 available.'],
  ['you', 'Is that enough for a $1,200 purchase?'],
  ['bot', 'Yes. $1,200 is less than the $1,579.28 available on your debit card ending 2045.'],
], { play: true, caption: '“That” only makes sense if the assistant still has the first question and its answer.' })}
<p>Claude keeps nothing between calls. To know what “that” means, the assistant must load the earlier messages from somewhere and send them again. And if alice later complains about an answer, the bank needs a record of what the assistant looked up. That somewhere, for both, is the agent’s database.</p>

<h2>The idea in one picture</h2>
<p><strong>Postgres</strong> is a relational database: data lives in <strong>tables</strong> of rows and columns, and you read and write it with <strong>SQL</strong>, a language for asking databases questions. Each CardVault service has its own database. The assistant’s holds no bank data, only what the assistant itself produces.</p>
${figure({ svg: agentTables(), caption: 'The first version of the agent database. The arrows mean “belongs to”: each message and each turn belongs to one conversation.' })}
<ul>
<li><strong>conversations</strong>: one row per chat, with its owner, so nobody can continue someone else’s chat.</li>
<li><strong>messages</strong>: every message in order, reloaded and resent on each turn.</li>
<li><strong>turns</strong>: one row per customer message, with the reply and the ${w('trace')}: which tools ran, the tokens, the cost and the time.</li>
</ul>
<p>Two database ideas hold this together. A <strong>foreign key</strong> is a column that must match a row in another table, so the database itself refuses a turn for a chat that does not exist. And a <strong>transaction</strong> groups several writes so they are saved all together or not at all.</p>

<h2>Try it small</h2>
<p>Postgres runs as its own server, so this toy uses <strong>SQLite</strong>, a small database built into Python, with the same SQL. It creates two of the tables, saves one turn and reads it back, then tries a turn for a chat that does not exist. Three new things:</p>
<ul>
<li>Text in triple quotes, <code>"""…"""</code>, can run over several lines, which suits long SQL.</li>
<li>Each <code>?</code> in the SQL is filled from the tuple after it. The values travel separately from the SQL, so text alice types can never run as SQL (that attack is called <strong>SQL injection</strong>).</li>
<li><code>with db:</code> is a transaction: if any line inside fails, none of its writes are kept.</li>
</ul>
${runPy({
  file: 'svc_postgres.py',
  output: `('c1', 'Hi', 'Hello! How can I help?')
refused: FOREIGN KEY constraint failed
turns stored: 1`,
  task: '<p>Delete the line <code>db.execute("PRAGMA foreign_keys = ON")</code> and press <b>Run</b>. Now nothing is refused and two turns are stored, one for a chat that does not exist. SQLite checks foreign keys only when asked; Postgres always checks them.</p>',
})}
${predict('In the first `with db:` block, suppose the second INSERT failed. How many conversations would be stored?', '<p><b>None.</b> Both inserts are in one transaction, so a failure in the second undoes the first too. That is the point: the database never holds a conversation without the turn that created it.</p>')}

<h2>See it in CardVault</h2>
<p>At the end of every turn, the first version of the assistant saves the new messages and the turn, inside one transaction. It uses <strong>SQLAlchemy</strong>, the usual Python library for talking to SQL databases: you describe the query in Python, and it writes the SQL.</p>
${codeWalk({
  title: 'app/services/agent/api.py (step 1)',
  src: `
    async with db.transaction() as s:
        await s.execute(
            messages.insert(),
            [
                {
                    "conversation_id": conversation_id,
                    "role": m["role"],
                    "content": m["content"],
                    "created_at": now,
                }
                for m in turn.new_messages
            ],
        )
        await s.execute(
            turns.insert().values(
                trace_id=trace_id,
                conversation_id=conversation_id,
                customer_id=customer.customer_id,
                user_message=body.message,
                reply=turn.reply,
                model=model.model,
                trace=turn.trace(model.model, latency_ms),
                created_at=now,
            )
        )
`,
  notes: [
    ['async with db.transaction() as s:', '<p>The transaction, like <code>with db:</code> in the toy. <code>s</code> is a <strong>session</strong>, one conversation with the database. <code>async</code> and <code>await</code> let other chats run while the database works (<a href="/learn/py-async/">async and await</a>).</p>'],
    ['messages.insert(),', '<p>Builds an <code>INSERT</code> into the <code>messages</code> table. The list after it holds one dictionary per row; each key is a column name.</p>'],
    ['for m in turn.new_messages', '<p>A <strong>list comprehension</strong>: square brackets around “make this dictionary, for each message”. It builds the whole list in one expression, one row for each new message in this turn.</p>'],
    ['turns.insert().values(', '<p>One row for the turn, with each value given by column name.</p>'],
    ['trace=turn.trace(model.model, latency_ms),', '<p>The trace is a dictionary. Its column has the Postgres type <strong>JSONB</strong>, which stores a whole JSON document and can still be searched.</p>'],
  ],
})}
<p>Because both writes share one transaction, a failure in the middle can never leave messages without their turn. The next turn would otherwise resend a chat that does not match its records.</p>
<p>The tables on a running CardVault look a little different, because a later step of the build changed them. This is real output from a laptop, through <code>psql</code>, Postgres’s command-line tool:</p>
${code({ title: 'psql, agent database (real output, ids shortened with …)', lang: 'sql', src: `
SELECT user_message, model,
       trace->>'tool_calls' AS tool_calls,
       trace->>'cost_usd' AS cost
FROM turns ORDER BY created_at DESC LIMIT 2;
 user_message                                 | model            | tool_calls | cost
----------------------------------------------+------------------+------------+----------
 Please remove my credit card from the wallet | claude-haiku-5-5 | 2          | 0.000402
 Why was my last payment declined?            | claude-haiku-5-5 | 2          | 0.000967
` })}
<p><code>trace-&gt;&gt;'cost_usd'</code> reads one field out of the JSONB document. That is how you ask questions of a trace without a column for every field.</p>
${keyIdea('<p>The agent’s database is its memory and its record. Store the conversation because the model keeps none, store a trace per turn so “what did the assistant do?” always has an answer, and write each turn in one transaction.</p>')}
${testerEye('<p>The database is a second place to check a result. After a chat through the API, a test can read <code>turns</code> to confirm which tool ran and that the cost was recorded. Read it with a read-only login, and never use it to set up data the API could set up.</p>')}

${checkYourself([
  {
    q: 'Why does the assistant need a `messages` table at all, when Claude replied a moment ago?',
    options: ['To make replies faster', 'Because Claude keeps nothing between calls, so the history must be stored and resent', 'Because the bank requires a copy of every message', 'To count tokens'],
    answer: 1,
    why: '<p>The Messages API is stateless: each call must carry the whole conversation. Storing it does not make replies faster, and tokens are counted by Claude, not by this table. Audit records live in <code>turns</code>.</p>',
  },
  {
    q: 'A bug makes the service crash between the two inserts. What is in the database afterwards?',
    options: ['The messages, but no turn', 'The turn, but no messages', 'Neither: the transaction is rolled back', 'Both, because each insert saves at once'],
    answer: 2,
    why: '<p>Both inserts are inside one transaction, so either both are saved or neither is. The first two options are exactly the half-written state a transaction prevents, and inserts in a transaction are not saved one by one.</p>',
  },
])}

${doIt({
  task: '<p>In the toy, add a second turn for conversation <code>"c1"</code> (trace id <code>"t5"</code>, any message and reply, <code>"{}"</code> as the trace) inside its own <code>with db:</code> block, before the <code>for</code> loop. Run it. What does <code>turns stored</code> say now?</p>',
  hint: '<p>Copy the <code>db.execute("INSERT INTO turns …")</code> line and change the values. Conversation <code>"c1"</code> exists, so the foreign key allows it.</p>',
  answer: '<pre><code>with db:\n    db.execute("INSERT INTO turns VALUES (?, ?, ?, ?, ?)",\n               ("t5", "c1", "Thanks", "You are welcome!", "{}"))</code></pre><p>The loop now prints two rows, the refused line is unchanged, and <code>turns stored: 2</code>. One conversation can have many turns, which is exactly what the arrow in the picture means.</p>',
})}

${interview({
  say: `<p>“The agent has its own Postgres database, separate from the bank’s. It stores each conversation with its owner, the messages the model needs resent every turn, and one row per turn with the reply and a JSONB trace. Each turn is written in one transaction, so it is all or nothing.”</p>`,
  qa: [
    ['Why store the trace as JSONB instead of separate columns?', '<p>Its shape varies from turn to turn: one model call or five, different tools. JSONB keeps it in one column and still lets you query inside it, such as <code>trace-&gt;&gt;\'cost_usd\'</code>.</p>'],
    ['What is a transaction, and where does the agent need one?', '<p>A group of writes saved together or not at all. The agent writes a turn’s messages and its trace in one, so the stored chat and its record never disagree after a failure.</p>'],
  ],
})}
`,
};
