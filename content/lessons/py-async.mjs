import { keyIdea, interview, checkYourself, mixUp } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { awaitTimeline } from '../diagrams/python.mjs';

export default {
  minutes: 8,
  lede: 'Nearly every function in CardVault’s assistant starts with async def, and nearly every call has await in front of it. The reason is simple: an agent spends most of its time waiting, for Claude, for the bank, for the database. This page shows what those two words do, with a small timing program you can run.',
  body: `
<h2>A moment in the chat</h2>
${chat([
  ['you', 'How much is left on my debit card?'],
  ['note', 'Waiting for Claude…'],
  ['tool', 'list_cards', '{}', 'DEBIT ending 2045, 157928 cents available'],
  ['note', 'Waiting for the bank, then for Claude again…'],
  ['bot', 'Your debit card ending 2045 has $1,579.28 available.'],
], { play: true, caption: 'Two calls to Claude and one to the bank. During each one, the assistant is only waiting.' })}
<p>To answer even this simple question, the assistant waits for Claude twice and for the bank once. A call to Claude can take a few seconds. If the service could only wait for one customer at a time, everyone else would queue behind alice. Async code lets one program wait for many things at once.</p>

<h2>The idea in one picture</h2>
${walk({
  id: 'await-timeline',
  svg: awaitTimeline(),
  steps: [
    { title: 'One after the other', note: '`await` means “wait here for the result”. Two awaits in a row run in turn: the second call starts only when the first has finished. Two one-second waits take two seconds.' },
    { title: 'Together', note: '`asyncio.gather` starts several calls and waits for all of them. The waits overlap, so the pair takes one second.' },
  ],
})}

<h2>Try it small</h2>
<p><code>asyncio.sleep(1)</code> stands in for a slow network call. Run it and watch the order of the lines as well as the times.</p>
${runPy({
  file: 'py_async.py',
  output: `ask  cards
got  cards
ask  purchases
got  purchases
one after the other: 2.0s
ask  cards
ask  purchases
got  cards
got  purchases
['cards', 'purchases']
together: 1.0s`,
  task: '<p>Add a third call to the <code>gather</code>: <code>call_bank("wallet", 1)</code>. Run it. The total stays at about one second, because all three waits overlap.</p>',
})}
<ul>
<li><code>async def</code> makes a function that is allowed to pause. Calling it does not run it straight away: it gives back a <strong>coroutine</strong>, a paused piece of work, and nothing happens until something <code>await</code>s it.</li>
<li><code>await</code> pauses this function until the result is ready. While it is paused, Python is free to run other work, such as another customer’s request.</li>
<li>Look at the order in the second half: both calls say <code>ask</code> before either says <code>got</code>. That is the overlap.</li>
<li><code>time.monotonic()</code> is a stopwatch reading in seconds; the difference between two readings is how long the code took.</li>
<li><code>asyncio.run(main())</code> starts everything. In CardVault you never write it, because the web server does it for you.</li>
</ul>
${mixUp('<p><code>await</code> does not make one call faster, and two awaits in a row are not parallel. What async gives you is that <em>other</em> work, another request or a second call you started with <code>gather</code>, can run while this one waits.</p>')}
${predict('A function that is not `async def` contains `await call_bank("cards", 1)`. What happens?', '<p>Python refuses to run the file: <code>await</code> is only allowed inside an <code>async def</code> function. That is why async spreads upwards, from the network call to every function that calls it.</p>')}

<h2>See it in CardVault</h2>
<p>Every tool reaches the bank through this one helper. It uses <code>await</code>, and an <code>async with</code>, which is the <code>with</code> block from the errors page for things that need waiting on.</p>
${codeWalk({
  title: 'app/services/agent/tools.py',
  src: `
async def call_bank(base_url: str, path: str, token: str, params: dict | None = None) -> dict:
    """GET a bank customer API as the customer. Errors come back as data for the model."""
    async with http_client.client(base_url) as client:
        response = await client.get(
            path, params=params, headers={"Authorization": f"Bearer {token}"}
        )
    if response.status_code != 200:
        body = response.json() if response.content else {}
        return {"error": body.get("error_code", "BANK_API_ERROR"), "status": response.status_code}
    return response.json()
`,
  notes: [
    ['async def call_bank', '<p>A function that may pause. <code>params: dict | None = None</code> means the filters are a dictionary, or nothing if left out.</p>'],
    ['async with http_client.client', '<p>Opens a connection to one bank service and makes sure it is closed afterwards, even if something fails. <code>as client</code> names the open connection.</p>'],
    ['response = await client.get(', '<p>The slow part: a request to read data from the bank’s ' + w('api', 'API') + '. While it waits, the service keeps serving other chats. alice’s login ' + w('token') + ' travels with it, exactly as her own app sends it.</p>'],
    ['if response.status_code != 200:', '<p><code>!=</code> means “is not equal to”, and 200 is the web’s code for success. Anything else becomes a small error dictionary for the model, using the bank’s own error code when it sent one.</p>'],
    ['body = response.json() if', '<p>A one-line <code>if</code>: read the error body as JSON if the bank sent one, otherwise use an empty dictionary.</p>'],
    ['return response.json()', '<p><code>.json()</code> is <code>json.loads</code> on the response text: the bank’s answer becomes a dictionary.</p>'],
  ],
})}
<p>The same pattern runs through the assistant: <code>await</code> before each call to Claude, each call to the bank and each database query, and <code>async def</code> on every function that makes one. The web service module shows how the server runs many of these at once.</p>
${keyIdea('<p><code>async def</code> marks a function that may pause; <code>await</code> marks the pause. While one chat waits on Claude or the bank, the same program serves others. <code>asyncio.gather</code> runs several waits together.</p>')}

${checkYourself([
  {
    q: 'Two bank calls each take 1 second. The code is `await get_cards()` then `await get_purchases()`. About how long does it take?',
    options: ['1 second', '2 seconds', 'Almost no time', 'It depends on the model'],
    answer: 1,
    why: '<p>Awaits in a row run in turn, so the waits add up. To overlap them you would write <code>await asyncio.gather(get_cards(), get_purchases())</code>, which takes about 1 second.</p>',
  },
  {
    q: 'You call an `async def` function without `await` in front of it. What happens?',
    options: ['It runs normally', 'It runs twice', 'It does not run; you get a coroutine object and a warning', 'Python waits automatically'],
    answer: 2,
    why: '<p>Calling an async function only creates a <strong>coroutine</strong>, a paused piece of work. Nothing happens until it is awaited, and Python warns “coroutine was never awaited”. This is a common bug in tests.</p>',
  },
])}

${doIt({
  task: '<p>In the toy, make the purchases call take 2 seconds in both halves. Predict both printed times, then run it.</p>',
  hint: '<p>One after the other, the waits add up. Together, the total is the longest single wait.</p>',
  answer: '<p>About <code>3.0s</code> one after the other (1 + 2) and <code>2.0s</code> together (the longer of 1 and 2). The order of the lines changes too: in the second half, <code>got  cards</code> now comes a second before <code>got  purchases</code>.</p>',
})}

${interview({
  say: `<p>“The agent service is async end to end. Model calls, bank API calls and database queries are all awaited, so while one conversation waits on Claude, the same process serves other requests. Calls that do not depend on each other could run together with <code>asyncio.gather</code>; CardVault awaits its calls one at a time, because each step needs the one before.”</p>`,
  qa: [
    ['Why is async a good fit for an AI assistant service?', '<p>Most of a request’s time is spent waiting on the network, and a model call can take seconds. Async lets one program handle many requests during those waits, switching to whichever is ready instead of sitting idle.</p>'],
    ['Does async make code run in parallel?', '<p>No. One worker switches between tasks while they wait, so waits overlap, but only one piece of Python runs at any moment. That suits waiting on networks; heavy number-crunching needs other tools.</p>'],
  ],
})}
`,
};
