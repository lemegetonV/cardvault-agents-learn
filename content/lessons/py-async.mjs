import { code, keyIdea, mixUp, checkYourself, interview, lines } from '../../src/components.mjs';

export default {
  minutes: 9,
  lede: 'Nearly every function in CardVault’s agent starts with async def, and nearly every call has await in front of it. That is because an agent spends most of its time waiting: for Claude, for a bank API, for the database. This lesson shows what async and await mean with one small timing example, before you meet them in real code.',
  youWill: 'You will be able to say what async def and await do, why waiting code uses them, and what asyncio.gather adds.',
  body: `
<h2>The problem: waiting</h2>
<p>When the agent asks Claude a question, the answer takes one to several seconds. A call to the bank takes a fraction of a second. During those waits the program is doing nothing at all. If a service handles one chat at a time and simply waits, a second customer has to queue behind the first.</p>
<p><strong>Async</strong> code lets the program say “I am waiting here; do something else meanwhile”. Python does the switching for you, in one thread, using a scheduler called the <strong>event loop</strong>.</p>

<h2>Two words: async and await</h2>
${code({ title: 'Example · async and await', src: `
import asyncio
import time

async def fetch(name, seconds):
    print("start", name)
    await asyncio.sleep(seconds)  # waiting, like a slow API call
    print("done ", name)
    return name

async def main():
    started = time.monotonic()
    await fetch("cards", 1)
    await fetch("transactions", 1)
    print(f"one after the other: {time.monotonic() - started:.1f}s")

    started = time.monotonic()
    results = await asyncio.gather(fetch("cards", 1), fetch("transactions", 1))
    print(results)
    print(f"together: {time.monotonic() - started:.1f}s")

asyncio.run(main())
` })}
${code({ title: 'Output', lang: 'text', src: `
start cards
done  cards
start transactions
done  transactions
one after the other: 2.0s
start cards
start transactions
done  cards
done  transactions
['cards', 'transactions']
together: 1.0s
` })}
${lines([
  ['async def fetch(name, seconds):', '<p><code>async def</code> makes a <strong>coroutine function</strong>: a function that is allowed to pause. Calling it does not run it straight away; it must be awaited.</p>'],
  ['await asyncio.sleep(seconds)', '<p><code>await</code> means “run this and wait for its result, and while it waits, let other work run”. <code>asyncio.sleep</code> stands in for a slow network call.</p>'],
  ['await fetch("cards", 1)  then  await fetch("transactions", 1)', '<p>Two awaits in a row still run one after the other: the second starts when the first has finished. Total: 2 seconds.</p>'],
  ['asyncio.gather(fetch(…), fetch(…))', '<p>Starts both and waits for all of them. Both waits overlap, so the total is 1 second. The results come back as a list, in the order you passed them.</p>'],
  ['asyncio.run(main())', '<p>Starts the event loop and runs <code>main</code> until it finishes. In CardVault you never write this line: the web server (uvicorn) runs the loop for you.</p>'],
])}
${mixUp('<p><code>await</code> does not make one task faster, and two <code>await</code>s in a row are not parallel. What async buys is that <em>other</em> work (another customer’s request, or a second call you started with <code>gather</code>) can run while this one waits.</p>')}

<h2>Where you will see it in CardVault</h2>
<p>Every place the agent waits on something outside itself:</p>
<ul>
<li><code>await model.ainvoke(…)</code>: asking Claude (the <code>a</code> in <code>ainvoke</code> stands for async).</li>
<li><code>await client.get(…)</code>: a tool calling a bank API through <code>httpx</code>.</li>
<li><code>await s.execute(…)</code>: reading or writing Postgres (<code>s</code> is a database session).</li>
<li><code>async def chat(…)</code>: the FastAPI endpoint itself, so the server can serve other chats while this one waits on Claude.</li>
</ul>
<p>The rule that follows: a function that awaits something must itself be <code>async def</code>, and whoever calls it must await it. That is why <code>async</code> spreads from the bottom (a network call) to the top (the endpoint). The service-layer lesson on async goes deeper into how the server uses this.</p>
${keyIdea('<p><code>async def</code> marks a function that may pause; <code>await</code> marks the pause. While one request waits on Claude or the bank, the same process serves others. <code>asyncio.gather</code> starts several waits together.</p>')}

${checkYourself([
  {
    q: 'Two bank calls each take 1 second. The code is `await get_cards()` then `await get_transactions()`. About how long does it take?',
    options: ['1 second', '2 seconds', '0 seconds', 'It depends on the model'],
    answer: 1,
    why: '<p>Awaits in a row run one after the other. To overlap them you would use <code>asyncio.gather(get_cards(), get_transactions())</code>, which takes about 1 second.</p>',
  },
  {
    q: 'You call an `async def` function without `await` in front. What happens?',
    options: ['It runs normally', 'It runs twice', 'It does not run; you get an un-awaited coroutine object', 'Python waits automatically'],
    answer: 2,
    why: '<p>Calling a coroutine function only creates a coroutine. It runs when awaited (or handed to something like <code>gather</code>). Python warns “coroutine was never awaited”.</p>',
  },
])}

${interview({
  say: `<p>“The agent service is async end to end. Model calls, bank API calls and database queries are all awaited, so while one conversation waits on Claude, the same process keeps serving other requests. Where calls do not depend on each other, asyncio.gather can run them together.”</p>`,
  qa: [
    ['Why is async a good fit for an LLM service?', '<p>Most of the time is spent waiting on the network: a model call can take seconds. Async lets one process handle many requests during those waits, instead of one thread blocked per request.</p>'],
    ['Does async make code run in parallel?', '<p>Not on several CPU cores. It interleaves tasks on one thread while they wait on input and output. For heavy computation you would use processes or threads; for waiting on networks, async is the right tool.</p>'],
  ],
})}
`,
};
