import { terminal, code, table, shot, keyIdea, interview, checkYourself } from '../../src/components.mjs';
import { walk, w, predict, doIt } from '../../src/blocks.mjs';
import { setupStack } from '../diagrams/agents.mjs';
import { existsSync } from 'node:fs';

// The screenshot arrives from a Mac; until it is in content/images, the page describes it in words.
const hasShot = existsSync(new URL('../images/setup-chat.png', import.meta.url));

export default {
  minutes: 9,
  lede: 'Every later page shows CardVault’s real code and real output. You will understand them faster if the bank and its assistant are running on your own laptop, where you can sign in as alice and try things. This page takes you there in two commands, with no API key and no cost.',
  body: `
<h2>Where you will end up</h2>
<p>At the end of this page you will have this on your screen: CardVault’s web app, signed in as alice, with the support assistant open in the corner and answering you.</p>
${hasShot ? shot({ src: 'setup-chat.png', alt: 'The CardVault web app signed in as alice: her wallet shows a credit card ending 4417 and a debit card ending 2045 as enrolled, two more cards not added, and the support assistant panel open with its greeting, alice saying Hi and the reply Hello from the fake model.', caption: 'A real screenshot from a laptop running CardVault. The reply comes from the fake model, so no API key was needed; “Hello from the fake model” had been queued first, so your own reply will read differently.' }) : '<p class="after">CardVault’s web app signed in as alice: her wallet cards, and the support assistant panel open in the corner with its greeting, alice saying “Hi” and the assistant answering.</p>'}

<h2>What you need first</h2>
<p>Four tools. Check each one in a terminal; any recent version works. These are the versions on the laptop used for this page:</p>
${terminal([
  ['docker --version', 'Docker version 29.10.1, build c48360f'],
  ['docker compose version', 'Docker Compose version v5.8.1'],
  ['make --version | head -1', 'GNU Make 3.81'],
  ['python3 --version', 'Python 3.14.10'],
], 'Terminal (real output)')}
<ul>
<li>${w('docker', 'Docker')} runs each part of the bank in its own sealed box, a ${w('container')}. On a Mac or Windows, install Docker Desktop and start it.</li>
<li>${w('make')} turns short commands like <code>make up</code> into the longer ones they stand for. Macs and Linux have it already.</li>
<li><code>python3</code> and <code>curl</code> are used by CardVault’s scripts. Both come with a Mac.</li>
</ul>
<p>Then get the code: <code>git clone https://github.com/lemegetonV/cardvault.git</code> and <code>cd cardvault</code>.</p>

<h2>The idea in one picture</h2>
<p>One command starts the whole bank: twelve containers that talk to each other, just as separate services would in a real bank. Build the picture to see what is in it.</p>
${walk({
  id: 'setup-stack',
  svg: setupStack(),
  steps: [
    { title: 'The foundations', note: '**Postgres** holds every service’s data. **Redpanda** carries events between services, and its console lets you look at them.' },
    { title: 'The bank', note: 'Five small services: sign-in (auth), cards, the wallet (enrollment), wallet purchases (wallet-txn) and profiles. The assistant’s tools call three of them.' },
    { title: 'Stand-ins for the outside world', note: 'A real bank talks to a card network and a wallet company. Here two **mocks** play those parts, so everything runs on your laptop.' },
    { title: 'The assistant', note: '**agent-service** on port 8006: the support assistant this course builds. It has its own tables in Postgres.' },
    { title: 'The web app, and you', note: 'The app alice uses, on **localhost:3000**. You open it in a browser, and its chat panel talks to the assistant.' },
  ],
})}

<h2>Start it</h2>
<p>From the <code>cardvault</code> folder, run <code>make up</code>. It builds the containers, starts them, and waits until every one reports it is healthy. The first run downloads and builds everything, which takes several minutes. After that it is quick:</p>
${terminal([
  ['time make up', `…
 Container cardvault-postgres-1 Healthy
 Container cardvault-agent-1 Healthy
 Container cardvault-web-1 Healthy
 Container cardvault-network-mock-1 Healthy
make up  0.50s user 0.36s system 3% cpu 24.592 total`],
], 'Terminal (real output, a second start, shortened with …)')}
<p>Then load the starting data: alice, bob, their cards and purchases. It is the same every time, which is what makes later pages repeatable.</p>
${terminal([
  ['make seed', `…
seeded profile
seeded enrollment
seeded wallet-txn
seeded agent
seeded network-mock
seeded wallet-operator-mock`],
], 'Terminal (real output, shortened with …)')}
${predict('`make up` printed “Healthy” for every container. Is the assistant ready to chat?', '<p>Not quite: it is running, but the bank is empty until <code>make seed</code> loads alice and her cards. Without the seed, signing in as alice fails, because she does not exist yet.</p>')}

<h2>Check it is working</h2>
${terminal([
  ['docker compose ps --format \'{{.Service}} {{.Status}}\'', `agent Up 15 seconds (healthy)
auth Up 21 seconds (healthy)
card Up 15 seconds (healthy)
console Up 20 seconds
enrollment Up 15 seconds (healthy)
network-mock Up 10 seconds (healthy)
postgres Up 24 seconds (healthy)
profile Up 15 seconds (healthy)
redpanda Up 24 seconds (healthy)
wallet-operator-mock Up 21 seconds (healthy)
wallet-txn Up 15 seconds (healthy)
web Up 9 seconds (healthy)`],
  ['curl -s localhost:8006/health', '{"status":"ok","service":"agent"}'],
  ['curl -s localhost:8006/ready', '{"status":"ready","service":"agent","checks":{"database":"ok"}}'],
], 'Terminal (real output)')}
<p>Twelve services, all up. The console has no health check, so it shows no “(healthy)”. <code>/health</code> says the assistant is running; <code>/ready</code> says it can also reach its database.</p>

<h2>Chat as alice</h2>
<p>Open <a href="http://localhost:3000">localhost:3000</a>, sign in as <strong>alice</strong> with the demo password <code>CardVault-Demo-1</code>, and open the support assistant. Say “Hi”.</p>
<p>With no API key, the assistant uses the ${w('fake model')}. A real test queues the fake model’s replies in advance. When nothing is queued it always answers <em>“This is the fake model’s answer.”</em> That is fine: the pages ahead explain how it works and what it is good for.</p>
<p>You can do the same from the terminal. First sign in, which returns alice’s ${w('token')}:</p>
${code({ title: 'Terminal', lang: 'bash', src: `curl -s localhost:8001/v1/auth/login -H 'content-type: application/json' -d '{"username":"alice","password":"CardVault-Demo-1"}'` })}
${code({ title: 'POST localhost:8001/v1/auth/login as alice (real response, tokens cut short)', lang: 'json', src: `
{
  "access_token": "eyJhbGciOiJS…",
  "token_type": "Bearer",
  "expires_in": 900,
  "refresh_token": "rt_2Xqn36tGV…",
  "refresh_expires_in": 604800,
  "customer_id": "a11ce000-0000-4000-8000-000000000001"
}
` })}
<p>Copy the <code>access_token</code> value and keep it in the terminal with <code>ALICE_TOKEN=</code> followed by the value. Then send a chat message with that token. Here a test had queued the reply “Hello from the fake model” first:</p>
${terminal([
  ['curl -s localhost:8006/v1/chat -H "Authorization: Bearer $ALICE_TOKEN" -H \'content-type: application/json\' -d \'{"message":"Hi"}\'', '{"conversation_id":"2bba665e-ccbc-49bd-9363-a5ed82a8aff0","reply":"Hello from the fake model","trace_id":"90390e9f-de55-44b2-bd9c-35112528b0f6","pending_action":null,"sources":[]}'],
], 'Terminal (real output)')}
${table(['Field', 'What it is'], [
  ['`conversation_id`', 'this chat; send it back with the next message to continue it'],
  ['`reply`', 'what alice sees'],
  ['`trace_id`', 'the saved record of every step of this turn'],
  ['`pending_action`', 'a change waiting for alice to confirm (LangGraph pages)'],
  ['`sources`', 'help articles the reply used (RAG pages)'],
])}
${keyIdea('<p>Everything runs on your laptop and nothing costs money: no API key means the fake model. Later, to see Claude itself answer, you put your own key in the <code>.env</code> file that <code>make up</code> created, as <code>ANTHROPIC_API_KEY=…</code>, and restart. Keep that key to yourself; it never goes in code, chat or screenshots.</p>')}

<h2>Stop it</h2>
<ul>
<li><code>make down</code> stops everything and keeps the data, so the next <code>make up</code> is quick.</li>
<li><code>make clean</code> stops everything and deletes the data too. Run <code>make up</code> and <code>make seed</code> to start fresh.</li>
</ul>
<p>On a Mac, keep the project outside protected folders, or allow Docker when macOS asks for access to them. If <code>make up</code> sits at “Starting” for minutes, a hidden permission prompt is the usual cause.</p>

${checkYourself([
  {
    q: 'You ran `make up` but not `make seed`, and signing in as alice fails. Why?',
    options: ['The password is wrong', 'alice does not exist until the seed loads her', 'The web app is not healthy', 'You need an API key'],
    answer: 1,
    why: '<p>The services start empty. <code>make seed</code> loads alice, bob and their cards. The password is the public demo one, and the API key only matters for the real model.</p>',
  },
  {
    q: 'You want tomorrow’s `make up` to be fast and alice’s chats kept. Which command do you run tonight?',
    options: ['`make clean`', '`make down`', '`make seed`', '`docker compose ps`'],
    answer: 1,
    why: '<p><code>make down</code> stops the containers but keeps the data. <code>make clean</code> deletes it, the seed reloads data rather than stopping anything, and <code>ps</code> only lists containers.</p>',
  },
])}

${doIt({
  task: '<p>With the stack running, sign in to the web app as alice and ask the assistant two different questions. Write down both replies. Then explain in one sentence why they are the same.</p>',
  hint: '<p>Look at what the assistant uses when there is no API key, and what that does when nothing is queued.</p>',
  answer: '<p>Both replies are “This is the fake model’s answer.” With no key, the fake model answers, and with an empty queue it always gives that fixed sentence. It proves the chat, the sign-in and the assistant service all work, but says nothing about how a real model would answer.</p>',
})}

${interview({
  say: `<p>“I run the whole system locally with Docker Compose: the bank’s services, two mocks for outside systems, Postgres, an event stream, the web app and the agent service. One command starts it and waits for health checks, and a seed loads fixed starting data, so every run starts from the same state. Without an API key the agent uses a fake model, so the stack runs offline and free, which is how the tests run in CI too (CI: the automatic test run on a build server after every change).”</p>`,
  qa: [
    ['Why run an agent locally instead of only against a shared environment?', '<p>You control the data and can reset it, it costs nothing with the fake model, and you can read logs and traces directly. A shared stage is still useful for realistic checks, but local is where you develop and debug.</p>'],
    ['What is the difference between /health and /ready?', '<p>Health says the process is running. Ready says it can also do its job, here that it can reach its database. Container platforms such as Docker Compose or Kubernetes send traffic only to ready services.</p>'],
  ],
})}
`,
};
