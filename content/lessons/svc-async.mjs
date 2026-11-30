import { figure, code, keyIdea, testerEye, interview, lines, pyNote } from '../../src/components.mjs';
import { asyncTimeline } from '../diagrams/agents.mjs';

export default {
  minutes: 10,
  lede: 'You have seen async def and await in every file of the agent. This lesson explains why. An agent spends almost all its time waiting: for Claude, for the bank’s APIs and for the database. Async Python lets one process use those waits to serve other customers, and it is a standard interview topic for anyone building agent services.',
  youWill: 'You will be able to explain what async and await do, why an agent service needs them, what blocks the event loop and how to avoid it, and how independent waits can overlap.',
  body: `
<h2>Where the time goes</h2>
<p>When CardVault’s assistant answered alice’s “Why was my last payment declined?” with the real Claude model, the turn took about 5.5 seconds, across three model calls and two tool calls. Almost none of that was CardVault’s Python running. It was the service <strong>waiting</strong>: for Claude to answer over the internet, and for the card and wallet services to reply.</p>
<p>The agent service runs as one Python process. If that process simply stopped during each wait, it could serve one chat at a time, and the tenth customer would wait for nine others. Async Python fixes this without extra processes or threads.</p>
${figure({ svg: asyncTimeline(), caption: 'Two chats, one process. With async, each wait lets the other request run.' })}

<h2>The idea in three words</h2>
<ul>
<li><strong><code>async def</code></strong> defines a <strong>coroutine</strong>: a function that can pause part-way and carry on later.</li>
<li><strong><code>await</code></strong> marks a place where it may pause: “start this slow thing, and while it is not finished, let something else run”.</li>
<li>The <strong>event loop</strong> is the scheduler that runs inside the process. It keeps a list of paused coroutines and, whenever the one running reaches an <code>await</code>, switches to another that is ready to continue.</li>
</ul>
<p>Only one piece of Python runs at any instant; what overlaps is the waiting. That is exactly what an agent needs, because its work is waiting.</p>

<h2>The await points in one chat</h2>
<p>Every slow step in the agent is awaited. Here are three you have already read:</p>
${code({ title: 'app/services/agent/api.py (step 1)', src: `
    turn = await run_turn(model, history, body.message, bearer_token(request) or "")
` })}
${code({ title: 'app/services/agent/llm.py (step 1)', src: `
        response = await self.client.messages.create(
` })}
${code({ title: 'app/services/agent/tools.py (step 1)', src: `
    async with http_client.client(base_url) as client:
        response = await client.get(
            path, params=params, headers={"Authorization": f"Bearer {token}"}
        )
` })}
${lines([
  ['await run_turn(...)', '<p>The endpoint waits for the whole agent loop. While it does, other requests run.</p>'],
  ['await self.client.messages.create(...)', '<p>The longest wait of all: a call to Claude, often a second or more. <code>AsyncAnthropic</code> is the SDK’s async client; the plain <code>Anthropic</code> client would stop the whole process instead.</p>'],
  ['async with … / await client.get(...)', '<p>The bank call, made with <code>httpx</code>’s async client. The database is reached with <code>asyncpg</code> through SQLAlchemy’s async engine, so <code>await s.execute(...)</code> waits the same way.</p>'],
])}
<p>That is why every library in the request path has an async version: FastAPI, the Anthropic SDK, httpx, SQLAlchemy with asyncpg. One blocking library in the chain undoes the benefit.</p>

<h2>The mistake to recognise: blocking the loop</h2>
${code({ title: 'Example · blocking.py (do not do this)', src: `
import time
import anthropic

client = anthropic.Anthropic()  # the synchronous client


async def chat(message: str) -> str:
    time.sleep(1)  # blocks: nothing else can run for a second
    response = client.messages.create(  # blocks too: no await, sync client
        model="claude-haiku-5-5",
        max_tokens=500,
        messages=[{"role": "user", "content": message}],
    )
    return response.content[0].text
` })}
<p>This is inside <code>async def</code>, yet it serves one customer at a time, because neither slow line has an <code>await</code>. <code>time.sleep</code> and the synchronous client hold the process until they finish, so the event loop cannot switch. The fixes are the async versions: <code>await asyncio.sleep(1)</code> and <code>anthropic.AsyncAnthropic()</code> with <code>await</code>.</p>
${pyNote('<p><strong>Calling a coroutine without <code>await</code>.</strong> Writing <code>run_turn(...)</code> without <code>await</code> does not run it; it only creates a coroutine object, and Python later warns “coroutine was never awaited”. If a value looks like <code>&lt;coroutine object …&gt;</code> instead of a result, a missing <code>await</code> is the first thing to check.</p>')}

<h2>Overlapping independent waits</h2>
<p>Inside one turn, CardVault runs the tools the model asked for one after another. When the model asks for two tools at once and they do not depend on each other, they could run together with <code>asyncio.gather</code>, which starts several coroutines and waits for all of them:</p>
${code({ title: 'Example · gather.py', src: `
import asyncio

from services.agent.tools import get_wallet_status, list_cards


async def look_up_both(token: str) -> tuple[dict, dict]:
    cards, wallet = await asyncio.gather(
        list_cards(token),
        get_wallet_status(token),
    )
    return cards, wallet
` })}
<p>The two bank calls now overlap, so the step takes as long as the slower one rather than both added together. CardVault keeps the simpler one-at-a-time version because its tool calls take tens of milliseconds against a model call of a second or more; the saving would be small, and a sequential trace is easier to read. That is the usual trade-off: overlap the waits that matter, and keep the rest simple.</p>
${keyIdea('<p>An agent service is mostly waiting, so it is async from top to bottom: each slow call is awaited, and while one chat waits for Claude, the same process serves the next. One blocking call in that chain makes every customer wait in line.</p>')}

${testerEye('<p>Async problems hide in single-user tests and appear under load. A blocked loop shows up as latency that grows with the number of concurrent chats, even though each chat alone is fast. A small load test (ten chats at once with the fake model, so it is free) that checks the slowest response is how you catch it.</p>')}

${interview({
  say: `<p>“The agent service is I/O-bound: it spends its time waiting on the model API, the bank APIs and Postgres. So it is fully async: FastAPI handlers are coroutines, and the Anthropic SDK, httpx and SQLAlchemy are used through their async clients, awaited at every call. While one chat waits for Claude, the event loop serves others in the same process. The thing to avoid is a blocking call inside async code, which stalls every request.”</p>`,
  qa: [
    ['What is the difference between async and multithreading here?', '<p>Async runs one thing at a time in one thread and switches only at <code>await</code> points, which suits work that is mostly waiting on the network. Threads run in parallel and switch at any moment, which brings locking problems. For an I/O-bound service like an agent, async serves many connections cheaply.</p>'],
    ['What happens if you call a synchronous HTTP client inside an async endpoint?', '<p>It blocks the event loop for the whole request, so every other request on that process waits. The service still works with one user, which is why the bug is easy to miss until a load test.</p>'],
    ['When would you use asyncio.gather in an agent?', '<p>When independent slow calls can run together, for example several read-only tool calls requested at once, or the same evaluation question sent to the model several times. Not for steps that depend on each other’s results.</p>'],
  ],
})}
`,
};
