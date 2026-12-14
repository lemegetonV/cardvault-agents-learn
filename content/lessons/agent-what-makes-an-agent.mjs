import { figure, keyIdea, testerEye, interview, checkYourself } from '../../src/components.mjs';
import { chat, walk, w, doIt } from '../../src/blocks.mjs';
import { workflowVsAgent, thinkActObserve } from '../diagrams/agents.mjs';

export default {
  minutes: 7,
  lede: 'A language model can only read text and write text. It cannot look up alice’s cards. This page shows the one idea that turns a model into an assistant that can: let it ask your code for help, again and again, until it knows enough to answer.',
  body: `
<h2>A moment in the chat</h2>
<p>alice is signed in to CardVault and opens the assistant. Here is a short chat. Press <b>Next message</b> to play it, and watch the gold card in the middle: alice never sees it.</p>
${chat([
  ['you', 'How much can I spend on my debit card?'],
  ['tool', 'list_cards', '', '4 cards. DEBIT ending 2045: 157928 cents available (the bank counts money in cents, so $1,579.28)'],
  ['bot', 'You have $1,579.28 available to spend on your debit card ending 2045.'],
], { play: true, caption: 'The card and the amount are alice’s real starting data. The wording of the reply changes a little from run to run.' })}
<p>The ${w('model')} did not know alice’s balance. Between her question and its answer, it asked for a ${w('tool')} called <code>list_cards</code>, CardVault’s code ran it, and the result went back to the model. That small detour is what this whole course is about.</p>

<h2>The idea in one picture</h2>
<p>Every ${w('agent')} repeats the same three moves. They have names you will hear in interviews, so it is worth learning them now: <strong>Think</strong>, <strong>Act</strong> and <strong>Observe</strong>. Press Start and build the picture one step at a time.</p>
${walk({
  id: 'think-act-observe',
  svg: thinkActObserve(),
  steps: [
    { title: 'A question', note: 'alice sends one message. The assistant does not know the answer yet.' },
    { title: 'Think', note: 'The **model** reads the whole chat so far and decides what it needs. Here: alice’s cards.' },
    { title: 'Act', note: 'Think ended with a **tool request** from the model: “please run `list_cards`”. The model cannot fetch anything itself, so now **your code** acts and runs the tool.' },
    { title: 'Observe', note: 'Your code adds the result to the chat, so the model can read it.' },
    { title: 'Think again', note: 'The model reads the chat again, now with the result in it. If it still needs something, it asks for another tool and the circle repeats.' },
    { title: 'Answer', note: 'When it has enough, the model writes a normal reply instead of a tool request. That reply ends the turn: one message from alice and everything done to answer it.' },
  ],
})}
<p>This cycle has a name: ${w('react', 'ReAct')}, short for reasoning and acting. It runs once or several times for each ${w('turn')}.</p>
${keyIdea('<p>An agent is a model in a loop. The model decides what to do next; your code does it. The model never runs anything itself.</p>')}

<h2>An agent, or a fixed list of steps?</h2>
<p>There is another way to build the same feature. You could write code that always fetches the cards, then asks the model to word the answer. That is a ${w('workflow')}: your code chooses the steps in advance.</p>
${figure({ svg: workflowVsAgent(), caption: 'The same pieces, driven two ways. In a workflow your code picks the steps. In an agent the model does.' })}
<p>A workflow is predictable and cheap, but it only handles the questions you planned for. “Why was my last payment declined?” needs different data, so it needs a different workflow. An agent is given a set of tools and picks the right ones for each question, including questions nobody wrote code for.</p>
<p>That freedom has a price. An agent makes several model calls per question, so it is slower and costs more, and you now have to check that it picks well. A good rule: if the steps are always the same, write a workflow. Use an agent when the next step depends on what the last one found.</p>

${testerEye('<p>An agent gives you two different things to test. The code (tools, logins, limits) behaves the same every run, so ordinary tests work. The model’s choices (did it pick the right tool and use the result honestly?) vary from run to run, and checking those is called evaluation, a later part of this course.</p>')}

${checkYourself([
  {
    q: 'alice asks “Is my debit card in my phone’s wallet?”. The model replies with a tool request for `get_wallet_status`, another of the assistant’s tools. What has happened at the bank so far?',
    options: ['The bank has sent her wallet status', 'Nothing yet: the model has only asked', 'Her card has been added to the wallet', 'The model has contacted the bank itself'],
    answer: 1,
    why: '<p>Writing the tool request is the end of Think. Nothing happens at the bank until your code runs the tool (Act). The model never contacts the bank itself, so the other three answers describe something it cannot do.</p>',
  },
  {
    q: 'Every night the bank wants one summary of the day’s declined payments, made the same way each time. Agent or workflow?',
    options: ['Agent, because it uses a model', 'Workflow, because the steps never change', 'Neither, a model cannot summarise', 'Agent, because it handles money'],
    answer: 1,
    why: '<p>The steps are fixed: fetch the declines, then ask the model to summarise them. A workflow does that with one model call, cheaper and easier to test. Using a model, or handling money, does not by itself call for an agent.</p>',
  },
])}

${doIt({
  task: '<p>For each request, decide: agent or workflow? Write one reason for each.</p><ol><li>A button that emails alice a monthly statement, with a short summary the model writes.</li><li>A chat box where alice can ask anything about her account.</li><li>Translating every help article into Spanish.</li></ol>',
  hint: '<p>Ask yourself: do I know every step before it starts, or does the next step depend on what the last one found?</p>',
  answer: '<ol><li><b>Workflow.</b> Same steps every month: gather the purchases, ask the model for the summary, send.</li><li><b>Agent.</b> The questions are open, so the tools needed change with each one.</li><li><b>Workflow.</b> One model call per article, always the same. No tools needed.</li></ol>',
})}

${interview({
  say: `<p>“An agent is a model running in a loop with tools. Each time round, the model either asks for a tool, which my code runs and returns, or it answers. The model never runs anything itself, so the rules that matter, like whose data it can see and how many calls it may make, live in code. I use an agent only when the next step depends on what was found. When the steps are fixed, a workflow is cheaper and easier to test.”</p>`,
  qa: [
    ['What is the difference between a workflow and an agent?', '<p>In a workflow, the code decides the steps and the model fills in parts, such as wording a reply. In an agent, the model decides the next step from the tools it was given, in a loop, until it answers. Workflows are predictable; agents are flexible, but their choices need evaluating.</p>'],
    ['Does the model call the API itself?', '<p>No. It returns a tool request naming a tool and its input. The application decides whether and how to run it, and sends back the result. That is where logins, checks and limits are enforced.</p>'],
    ['What is ReAct?', '<p>Reasoning and Acting: the model thinks about what it needs, asks for an action, observes the result, and repeats until it can answer. Modern APIs, Claude’s included, send the action as structured data rather than as text the code has to pick apart.</p>'],
  ],
})}
`,
};
