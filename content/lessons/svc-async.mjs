import { keyIdea, testerEye, interview, checkYourself, mixUp } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt } from '../../src/blocks.mjs';
import { asyncTimeline } from '../diagrams/agents.mjs';

export default {
  minutes: 8,
  lede: 'You met async and await on one program. Now picture a hundred customers chatting at once, all served by one Python program. This page shows why the agent service is async from top to bottom, and the one mistake that quietly turns it back into a queue.',
  body: `
<h2>A moment in the chat</h2>
${chat([
  ['you', 'Why was my last payment declined?'],
  ['note', 'About 5.5 seconds pass: three calls to Claude and two to the bank'],
  ['bot', 'Your payment to Tailspin Air was declined because your debit card ending 2045 did not have enough available.'],
], { play: true, caption: 'A real turn with the real model. Almost all of those seconds were spent waiting.' })}
<p>When CardVault’s assistant answered this with the real Claude model, the turn took about 5.5 seconds. Hardly any of that was CardVault’s Python running. It was waiting: for Claude over the internet, and for the card and wallet services. Now imagine bob sends a message one second after alice. Does he wait behind her?</p>

<h2>The idea in one picture</h2>
<p>The agent service is one Python program. Press <b>Start</b> to compare two ways it could handle alice and bob.</p>
${walk({
  id: 'async-timeline',
  svg: asyncTimeline(),
  steps: [
    { title: 'No await', note: 'The program sits idle while alice waits for Claude, and bob’s request starts only when hers is finished. The tenth customer would wait for nine others.' },
    { title: 'With await', note: 'At each `await`, alice’s request pauses and the **event loop**, the scheduler inside the program, runs bob’s. Their waits overlap, so both finish in about half the time.' },
  ],
})}
<p>Only one piece of Python runs at any moment. What overlaps is the waiting, and waiting is what an agent mostly does.</p>

<h2>Try it small</h2>
<p>This toy is a FastAPI app with two versions of a chat endpoint. Each pretends to wait one second for Claude. Three customers send a message at the same moment, using <code>asyncio.gather</code> from <a href="/learn/py-async/">async and await</a>.</p>
<ul>
<li><code>/chat/good</code> waits with <code>await asyncio.sleep(1)</code>, a polite pause that lets other requests run.</li>
<li><code>/chat/blocking</code> keeps the program busy for a second with no <code>await</code>, the way a library without async support would.</li>
<li><code>*[…]</code> unpacks a list into separate arguments: <code>gather(*[a, b, c])</code> is the same as <code>gather(a, b, c)</code>.</li>
</ul>
${runPy({
  file: 'svc_async.py',
  output: `/chat/good     3 chats took 1.0 s
/chat/blocking 3 chats took 3.0 s`,
  task: '<p>Add a fourth name, <code>"dave"</code>, to the list and press <b>Run</b>. The good endpoint still takes about 1 second; the blocking one now takes about 4.</p>',
})}
${predict('With ten customers, how long would each endpoint take?', '<p>About <b>1 second</b> for <code>/chat/good</code>, because all ten waits overlap. About <b>10 seconds</b> for <code>/chat/blocking</code>, because each request holds the program for a full second before the next can start.</p>')}

<h2>See it in CardVault</h2>
<p>Here are the waits inside the first version of the assistant’s endpoint. Every slow step has an <code>await</code> in front of it.</p>
${codeWalk({
  title: 'app/services/agent/api.py (step 1)',
  src: `
async def chat(
...
        async with db.session() as s:
            await own_conversation(s, conversation_id, customer)
            history = await load_history(s, conversation_id)
...
    turn = await run_turn(model, history, body.message, bearer_token(request) or "")
...
    async with db.transaction() as s:
        await s.execute(
`,
  notes: [
    ['async def chat(', '<p>The endpoint itself is a coroutine, so FastAPI can pause it at any <code>await</code> and serve another request meanwhile.</p>'],
    ['async with db.session() as s:', '<p>Opening a database session can wait for a free connection, so even this <code>with</code> is async.</p>'],
    ['await own_conversation(', '<p>A database read: is this alice’s chat? While Postgres answers, other chats run.</p>'],
    ['history = await load_history(', '<p>Another read: the earlier messages, from <a href="/learn/svc-postgres/">Postgres: the agent’s memory and records</a>.</p>'],
    ['turn = await run_turn(', '<p>The longest wait of all: the whole agent loop, with its calls to Claude and to the bank. Inside it, the Anthropic library’s <code>AsyncAnthropic</code> client and the <code>httpx</code> async client wait the same way.</p>'],
    ['await s.execute(', '<p>Saving the turn, the last wait before the reply goes back to alice.</p>'],
  ],
})}
<p>Every library on this path has an async version: FastAPI, the Anthropic library, httpx and the database driver. One library without one, anywhere in the chain, would make that line behave like <code>/chat/blocking</code> and every customer would queue behind it.</p>
${mixUp('<p>“It says <code>async def</code>, so it can’t block.” It can. <code>async def</code> only <em>allows</em> pausing; the pause happens at an <code>await</code>. A slow call without <code>await</code> inside an async function, such as <code>time.sleep(1)</code> or the synchronous <code>anthropic.Anthropic()</code> client, holds the whole program.</p>')}
${keyIdea('<p>An agent service spends most of its time waiting on the model, other APIs and the database. With <code>await</code> on every wait, one program serves many customers at once.</p>')}
${testerEye('<p>A blocking call is invisible with one user and obvious with ten. A small load test with several customers at once, like the toy, catches it: response times grow in a straight line with the number of users instead of staying flat.</p>')}

${checkYourself([
  {
    q: 'Inside an `async def` endpoint, someone writes `time.sleep(2)`. Ten customers send a message together. Roughly how long until the last one gets a reply (ignoring the model)?',
    options: ['About 2 seconds', 'About 20 seconds', 'Instantly', 'It crashes'],
    answer: 1,
    why: '<p><code>time.sleep</code> has no <code>await</code>, so each request holds the program for 2 seconds in turn: 10 × 2 = 20. With <code>await asyncio.sleep(2)</code> it would be about 2. Python runs it happily, so there is no crash.</p>',
  },
  {
    q: 'What does the event loop do when a request reaches `await`?',
    options: ['Stops the program until the wait ends', 'Starts a new copy of the program', 'Switches to another request that is ready to run', 'Cancels the request'],
    answer: 2,
    why: '<p>That is the whole point of <code>await</code>: the paused request waits while others run. Stopping the program is what happens <em>without</em> <code>await</code>, and async uses one program, not copies.</p>',
  },
])}

${doIt({
  task: '<p>In the toy, “fix” <code>/chat/blocking</code> so it also takes about 1 second for three chats. Change only its waiting lines.</p>',
  hint: '<p>Replace the busy loop with the same polite pause the good endpoint uses.</p>',
  answer: '<pre><code>@app.post("/chat/blocking")\nasync def blocking(customer: str) -> dict:\n    await asyncio.sleep(1)\n    return {"reply": f"Hello {customer}"}</code></pre><p>Both lines now print about 1.0 s. In real code the fix is the same idea: use the async version of the library and put <code>await</code> in front of the call.</p>',
})}

${interview({
  say: `<p>“An agent spends most of each turn waiting for the model, the bank’s APIs and the database. The service is async from top to bottom: FastAPI, the Anthropic async client, httpx and an async database driver. Each <code>await</code> lets the event loop serve other customers, so one process handles many chats. The classic mistake is a blocking call inside <code>async def</code>, which turns the service back into a queue.”</p>`,
  qa: [
    ['What happens if one library in an async service is not async?', '<p>Its calls block the event loop, so every other conversation waits behind them, and the service behaves like a queue again. Use the async version of the library, or run the blocking call in a worker thread.</p>'],
    ['How would you spot a blocking call in an async service?', '<p>Send several requests at once and watch the response times. If they grow with the number of requests even though each one only waits on the network, something is blocking the event loop.</p>'],
  ],
})}
`,
};
