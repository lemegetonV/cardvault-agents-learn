import { table, keyIdea, mixUp, pyNote, testerEye, reveal, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, runPy, predict, doIt } from '../../src/blocks.mjs';
import { answerMap } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'Almost every agent interview opens with the same request: tell me about an agent you built. You have built one, piece by piece, across this course. This page turns it into a two-minute spoken answer, then drills the follow-up questions an interviewer uses to find out whether you really understand it.',
  body: `
<h2>A moment in the interview</h2>
<p>Here is how the question usually arrives, and two ways to answer it. Press <b>Next message</b>.</p>
${chat([
  ['you', 'Tell me about an agent you built.'],
  ['bot', 'I built a chatbot for a bank using LangGraph and Claude. It uses RAG and has tools. I also added evals with DeepEval.'],
  ['note', 'A list of library names. It says nothing about what the agent does, what could go wrong, or how you know it works.'],
  ['bot', 'I built a support assistant for a bank’s card customers. Claude runs in a LangGraph loop with seven tools: three read the customer’s own data, one searches the help articles and three take actions. Anything that changes data waits for the customer to press Confirm. I test it in layers, and on 13 golden questions it passed 39 of 39 runs.'],
  ['note', 'The same agent, told as a problem, a design, a risk and a result. The interviewer now has four good places to dig.'],
], { title: 'Mock interview', play: true, who: { you: 'Interviewer', bot: 'You' }, caption: 'An illustration. Both answers are yours: a weak one, then a strong one.' })}
<p>The second answer is not longer because it says more words. It says more <em>things</em>: what the agent is for, how it is built, what you protected and how you measured it. Interviewers for agent and eval roles listen for exactly those four.</p>

<h2>The idea in one picture</h2>
<p>A good answer has five parts and takes about two minutes. Press <b>Start</b> to build it one part at a time.</p>
${walk({
  id: 'answer-map',
  svg: answerMap(),
  steps: [
    { title: 'The problem', note: 'One sentence a non-engineer understands: who uses it and what they need. “Bank customers ask about their cards and purchases, and can act on them.”' },
    { title: 'How it works', note: 'The loop and the tools: the model thinks, asks for a tool, the code runs it and hands back the result (Think → Act → Observe). Name the framework once.' },
    { title: 'Safety', note: 'What could go wrong and what stops it, in code: tools use the customer’s own login, actions wait for Confirm, card numbers are masked both ways.' },
    { title: 'How you know it works', note: 'The eval layers: free guardrail tests on every pull request, a paid golden dataset run several times, a red-team. This is the part most candidates skip.' },
    { title: 'Result and next step', note: 'A real number, then what you would do next. An honest “not built yet” sounds better than a claim you cannot back up.' },
  ],
})}

<h2>Try it small</h2>
<p>This toy checks a written answer for the four parts and for a real number, using plain string checks. The answer in it has the problem, the design and the safety, but stops there.</p>
${runPy({
  file: 'answer_check.py',
  output: `yes  the problem
yes  how it works
yes  safety
no   evaluation
no   a real number
missing: evaluation, a real number`,
  task: '<p>Add this line to <code>ANSWER</code>, just before the closing <code>"""</code>: <code>On 13 golden questions, run 3 times each, it passed 39 of 39 runs.</code> Press <b>Run</b>: every part says <code>yes</code> and nothing is missing. Then paste in your own answer.</p>',
})}
${pyNote('<p><code>any(...)</code> is <code>True</code> when at least one item is true. <code>any(word in text for word in words)</code> asks “does the text contain any of these words?”. In <code>has_a_number</code>, the same pattern with <code>isdigit()</code> asks “is any character a digit?”.</p>')}
${predict('Your answer says “seven tools” and “thirteen golden questions” in words. What does the toy say about “a real number”?', '<p><b>no</b>. <code>isdigit()</code> only spots the characters 0 to 9, so number words do not count. A word check is a crude stand-in for a listener: a person would hear the numbers. That gap is the same one you met in <a href="/learn/eval-why-different/">Why testing an agent is different</a>, where an exact check failed good replies.</p>')}

<h2>See it in CardVault</h2>
<p>Each part of the answer points at something you can open and show. Keep this table in mind; when an interviewer asks “how?”, these are the places to go.</p>
${table(['Part', 'What to say', 'Where it lives'], [
  ['The problem', 'A support assistant for card customers, with 26 help articles', '<a href="/learn/agent-what-makes-an-agent/">What makes it an agent</a>'],
  ['How it works', 'Claude Haiku in a LangGraph loop; 3 read tools, a help search, 3 actions', '<a href="/learn/langgraph-graph/">The agent as a graph</a>'],
  ['Safety', 'Customer’s own token, Confirm via an interrupt, at most 8 tool calls a turn, masking', '<a href="/learn/safety-authorization/">Whose data the agent can touch</a>'],
  ['How you know', 'Guardrails with a fake model, retrieval at 100% in the top 3, 13 golden cases × 3, judge, 13 + 87 attacks', '<a href="/learn/eval-golden-dataset/">A golden dataset</a>'],
  ['Result', '39 of 39 golden runs; a turn costs about a tenth of a cent', '<a href="/learn/eval-pass-rates/">Several runs and pass rates</a>'],
])}
<p>One story is worth preparing in detail, because it shows evals doing their job. On the first full run, the assistant answered “I think I lost my credit card” with “Would you like me to report it lost?” in words, instead of offering the action for Confirm. The golden case failed all three runs. A one-line rule in the system prompt fixed it, and the next run passed 3 of 3.</p>

<h2>The follow-ups</h2>
<p>A good opening answer invites questions. Try each one aloud before you open the model answer.</p>
${reveal('Why did you need an agent, and not one model call?', '<p>Because the answer depends on the customer’s own data, and the model cannot know which data it needs until it reads the question. An agent lets the model choose a tool, read the result and decide again. For a fixed question with fixed data, one call is simpler and cheaper.</p>', 'solution')}
${reveal('Why LangGraph, when you wrote the first loop by hand?', '<p>The hand-written loop showed the mechanics: call the model, run the tool it asks for, repeat. LangGraph added what was tedious to build well: pausing for Confirm with an interrupt, saving each conversation in Postgres, and resuming it later. The cost is a framework to learn and a layer between you and the model call.</p>', 'solution')}
${reveal('What stops the agent touching another customer’s data?', '<p>Code, not the prompt. Every tool call forwards the signed-in customer’s own token to the bank’s APIs, so the bank refuses any card that is not theirs. The prompt rules help the model behave, but the token is the guarantee.</p>', 'solution')}
${reveal('What was the hardest bug?', '<p>The judge failing correct answers. It scored a right “you have 4 cards” reply at 0.10 as fabricated, because it could not see what the tools returned. Passing the agent’s lookups to the judge as context fixed it, and the score rose to 0.90.</p>', 'solution')}
${reveal('How did you put it in front of real users?', '<p>On a public stage server with two cost limits: 30 turns per customer a day, checked before each new message, and a $10 monthly spend limit on the API key’s workspace, which the provider enforces even if our code has a bug. The first real turn there cost $0.000557.</p>', 'solution')}
${reveal('What would you do next?', '<p>Grow the golden dataset from real stage conversations, and run the paid evals on a schedule, so a model or prompt change is caught within a day. Say what you would do and why, and be honest that it is not built yet.</p>', 'solution')}
${mixUp('<p>“The interviewer wants the full architecture.” Not in the first answer. Two minutes that cover problem, design, safety, evals and a result let the interviewer choose where to go deeper. A ten-minute tour leaves no room for their questions.</p>')}
${keyIdea('<p>Tell the agent as a problem, a design, a risk and a result. Name the libraries once, then spend your time on what you protected and how you measured it.</p>')}
${testerEye('<p>Your testing background is the strongest part of this answer. Many agent builders can describe a loop; fewer can say how they know it works, with pass rates, a judge model checked against human labels, and attacks they ran on purpose.</p>')}

${checkYourself([
  {
    q: 'Which opening answer is most likely to impress in an agent interview?',
    options: ['A list of every library and version you used', 'The problem, the design, how it is kept safe, how it was measured, and a real result', 'A detailed walk through the Python code', 'A description of the model’s training'],
    answer: 1,
    why: '<p>Library lists and code tours tell the interviewer what you used, not what you understood. You did not train the model, so that is not your story. The five-part answer shows judgement and leaves room for follow-ups.</p>',
  },
  {
    q: 'An interviewer asks what stops the agent reading another customer’s cards. What is the strongest answer?',
    options: ['The system prompt tells it not to', 'The tools call the bank with the signed-in customer’s own token, so the bank refuses other cards', 'The model is too well trained to do that', 'We review every reply by hand'],
    answer: 1,
    why: '<p>A prompt can be talked around and training is not a guarantee. Reviewing by hand does not scale. The token is enforced by the bank’s APIs whatever the model asks for.</p>',
  },
  {
    q: 'You plan to run the paid evals on a schedule but have not built it. How should you mention it?',
    options: ['Say it is done, to sound complete', 'Leave it out entirely', 'Name it as the next step and say it is not built yet', 'Say scheduled evals do not matter'],
    answer: 2,
    why: '<p>Claiming unbuilt work falls apart at the first follow-up. Leaving it out misses a chance to show you think ahead. Saying what is next, honestly, shows you know the gap.</p>',
  },
])}

${doIt({
  task: '<p>Write your own two-minute answer in five parts, in your own words, for CardVault’s assistant. Then run it through <code>toys/answer_check.py</code>. Finally, say it aloud with a timer: aim for under two and a half minutes.</p>',
  hint: '<p>Start from the table above, one or two sentences per row. Put at least one real number in the “how you know” or “result” part.</p>',
  answer: '<p>One version: “I built a support assistant for a bank’s card customers. It answers questions about their cards, wallet and purchases, and can remove a card from the wallet or report it lost. Claude Haiku runs in a LangGraph loop with seven tools (three read the customer’s data, one searches help articles, three take actions); the tools call the bank’s APIs with the customer’s own login, and any change waits for the customer to press Confirm. I test it in layers: guardrail evals with a scripted fake model on every pull request, a golden dataset of 13 questions run three times each against the real model, a judge model with a calibration test against my own labels, and a red-team of 100 attacks. It passed 39 of 39 golden runs, and it runs on a public stage server with 30 turns per customer a day and a $10 monthly spend limit.” The toy prints <code>missing: nothing</code> for it.</p>',
})}

${interview({
  say: '<p>“I built a support assistant for a bank’s card customers. Claude runs in a LangGraph loop with seven tools that use the customer’s own login: three read their data, one searches help articles and three take actions, and any change waits for them to press Confirm. I measure it in layers: free guardrail tests on every pull request, 13 golden questions run three times each, a judge model with a calibration test, and a red-team. It passed 39 of 39 golden runs, and it runs on stage with a daily turn limit per customer and a monthly spend limit.”</p>',
  qa: [
    ['What did evals catch that you would have missed?', '<p>A reply that sounded helpful but asked “would you like me to report it lost?” in words instead of offering the action for Confirm. A person reading it would have passed it. The golden case expected the action and failed all three runs; a one-line prompt rule fixed it.</p>'],
    ['What would you change if you started again?', '<p>Write the golden dataset earlier. In CardVault it came after the tools, safety and help search were built, and its first full run found two prompt gaps (11 of 13 cases passed). A small dataset from the first week would have shown them sooner.</p>'],
  ],
})}
`,
};
