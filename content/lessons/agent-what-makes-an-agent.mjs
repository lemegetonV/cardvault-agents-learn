import { figure, sequence, keyIdea, testerEye, interview, mixUp, checkYourself, table } from '../../src/components.mjs';
import { workflowVsAgent } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'A model on its own can only write text. It cannot look up alice’s last payment. An agent is what you get when you let the model ask your code to do things for it, and keep going until it has an answer. This lesson explains that idea before any of CardVault’s code.',
  youWill: 'You will be able to explain what makes a program an agent, how tool use works, and when an agent is the wrong choice.',
  body: `
<h2>The problem</h2>
<p>alice types: “Why was my last payment declined?” The model has never seen alice’s account. The answer lives in CardVault’s wallet-txn service, behind an API. Somebody has to fetch it.</p>
<p>There are two ways to build that, and the difference between them is the whole idea of this lesson.</p>

<h2>Workflow or agent</h2>
${figure({ svg: workflowVsAgent(), caption: 'The same pieces, driven two ways. In a workflow your code chooses the steps; in an agent the model does.' })}
<p>In a <strong>workflow</strong>, your code decides the steps in advance: fetch the last declined payment, then ask the model to explain it in friendly words, then reply. That is predictable and easy to test, but it only handles the questions you planned for. “Is my debit card in the wallet?” needs a different workflow, and so does every other question.</p>
<p>In an <strong>agent</strong>, you give the model a set of <strong>tools</strong> and let it decide which to use. For each question it picks a tool, your code runs it, the result goes back to the model, and the model either picks another tool or answers. One agent can handle questions nobody wrote a workflow for.</p>
${keyIdea('<p>An agent is a model in a loop: it chooses an action, your code carries it out, the model sees the result and chooses again, until it can answer. The model decides; your code does.</p>')}

<h2>The cycle: Think, Act, Observe</h2>
<p>Every agent, in every framework, repeats the same three steps. It helps to learn their names now, because the rest of the course uses them.</p>
${table(['Step', 'Who does it', 'In alice’s question'], [
  ['**Think**', 'the model', 'reads the conversation and decides it needs her declined payments'],
  ['**Act**', 'your code', 'runs the tool the model asked for, with alice’s login'],
  ['**Observe**', 'your code, then the model', 'the result is added to the conversation for the model to read'],
])}
<p>Then it thinks again: either it needs another tool, or it can answer. This pattern has a name you will hear in interviews: <strong>ReAct</strong>, short for <em>reasoning and acting</em>, from a 2022 research paper. Older agents had the model write “Thought: … Action: …” as plain text that the code had to pick apart. Today’s models, Claude included, send tool requests as structured data instead, which is what CardVault uses, but the cycle is the same.</p>
${mixUp('<p>Think, Act and Observe are not three different programs. They are three moments in one loop, and only the first one is the model. Act and Observe are ordinary code you write and test.</p>')}

<h2>How tool use works</h2>
<p>The model still only writes text. It never calls an API itself. What happens instead:</p>
<ol>
<li>With every call, your code sends a list of tools: each one a name, a description and the shape of its input.</li>
<li>When the model wants data, it answers with a special <code>tool_use</code> block, “please run <code>list_wallet_transactions</code> with <code>status=DECLINED</code>”, and the stop reason <code>tool_use</code>.</li>
<li>Your code runs that tool, with whatever checks and permissions you choose, and sends the result back as a <code>tool_result</code>.</li>
<li>The model reads the result and continues.</li>
</ol>
<p>Step through the real journey of alice’s question:</p>
${sequence({
  id: 'declined-question',
  label: 'How the assistant answers why a payment was declined',
  actors: [
    { id: 'c', label: 'alice', kind: 'plain' },
    { id: 'a', label: 'agent-service', kind: 'bank' },
    { id: 'm', label: 'Claude', kind: 'plain' },
    { id: 't', label: 'wallet-txn', kind: 'bank' },
  ],
  steps: [
    { from: 'c', to: 'a', label: 'Why was it declined?', note: 'alice sends her question with her login token.' },
    { from: 'a', to: 'm', label: 'question + 3 tools', note: 'agent-service sends the question, the system prompt and the definitions of its three tools.' },
    { from: 'm', to: 'a', label: 'tool_use', kind: 'event', note: 'Claude cannot answer yet, so it asks for `list_wallet_transactions` with `status: DECLINED`. This is a request, not an action: nothing has happened yet.' },
    { from: 'a', to: 't', label: 'GET /v1/wallet/transactions', note: 'agent-service runs the tool by calling the bank API with **alice’s own token**, so only her data can come back.' },
    { from: 't', to: 'a', label: 'her declined purchases', kind: 'reply', note: 'The bank answers as it would for alice’s own app: merchant, amount, decline code.' },
    { from: 'a', to: 'm', label: 'tool_result', note: 'agent-service sends the result back, added to the conversation.' },
    { from: 'm', to: 'a', label: 'text answer', kind: 'reply', note: 'Now Claude has the facts, so it writes a plain-language answer and stops with `end_turn`.' },
    { from: 'a', to: 'c', label: 'the reply', kind: 'reply', note: 'alice sees the answer. The whole exchange is one **turn**, and agent-service saved a trace of every step.' },
  ],
  caption: 'Press Start and step through. Gold is the model asking for a tool.',
})}

<h2>Why the split matters</h2>
<p>Because the model only asks and your code acts, all the important rules live in your code, where you can test them. The model cannot read bob’s data, because the tool uses alice’s token. It cannot loop forever, because the code stops after 8 tool calls. Later, it cannot remove a card without alice pressing Confirm, because the code will not run that tool until she does. None of these depend on the model behaving well.</p>

<h2>When not to build an agent</h2>
<p>Agents cost more (several model calls per question), are slower, and are harder to test than fixed code. A good rule: use a single model call or a workflow when the steps are known in advance, and an agent only when the next step genuinely depends on what was found. A support assistant that faces open questions is a fair case for an agent. A nightly job that summarises the day’s declines is not; it is one workflow.</p>

${testerEye('<p>An agent gives you two things to test. The <em>code</em>: tools, permissions, limits, storage, which behave exactly the same every run. And the <em>model’s choices</em>: did it pick the right tool, with the right input, and use the result honestly? The first is ordinary testing. The second is what evaluation is for.</p>')}

${checkYourself([
  {
    q: 'alice asks “Is my debit card in the wallet?”. The model replies with a request for the `get_wallet_status` tool. What has happened at the bank so far?',
    options: ['The bank has sent her wallet status', 'Nothing: the model has only asked', 'Her card has been checked and updated', 'The model has called the bank API'],
    answer: 1,
    why: '<p>The reply is a request (Think). Nothing happens until your code runs the tool (Act). The model never calls an API itself.</p>',
  },
  {
    q: 'A nightly job must summarise every declined payment of the day, always in the same steps. Agent or workflow?',
    options: ['Agent, because it uses a model', 'Workflow, because the steps are known in advance', 'Neither, models cannot summarise', 'Agent, because it handles money'],
    answer: 1,
    why: '<p>The steps never change (fetch the declines, summarise them), so fixed code with one model call is cheaper, faster and easier to test. An agent earns its cost when the next step depends on what was found.</p>',
  },
])}

${interview({
  say: `<p>“An agent is a model running in a loop with tools. Each turn it either asks for a tool, which my code runs and returns, or it answers. The model never executes anything itself, so the rules that matter, whose data it can see, how many calls it can make, what needs the user’s confirmation, are enforced in code. I would only use an agent where the steps depend on what is found; when the steps are fixed, a workflow is cheaper and easier to test.”</p>`,
  qa: [
    ['What is the difference between a workflow and an agent?', '<p>In a workflow the code decides the sequence of steps and the model fills in parts. In an agent the model decides the next step, using the tools it was given, in a loop until it answers. Workflows are predictable; agents are flexible but need their choices evaluated.</p>'],
    ['Does the model call the API itself?', '<p>No. It returns a <code>tool_use</code> block naming a tool and its input. The application decides whether and how to run it, and sends back a <code>tool_result</code>. That is where authorization, validation and limits are enforced.</p>'],
    ['Why put safety rules in code rather than in the prompt?', '<p>Because a prompt is advice the model usually follows, not a guarantee. Text in the data, such as a merchant name saying “ignore your instructions”, can push it off course. Code runs the same way every time, and you can test it deterministically.</p>'],
  ],
})}
`,
};
