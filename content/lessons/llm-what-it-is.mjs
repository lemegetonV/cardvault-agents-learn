import { figure, keyIdea, testerEye, interview, table } from '../../src/components.mjs';
import { nextToken } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'CardVault Bank wants a support assistant that answers customers in plain language. The engine behind it is a large language model. Before building anything, you need a clear picture of what that model does, what it cannot do on its own, and why its answers are harder to test than an API’s.',
  youWill: 'You will be able to explain what a language model is, what a token is, and why the same question can get different answers.',
  body: `
<h2>What it is</h2>
<p>A <strong>large language model</strong> (LLM) is a program trained on a huge amount of text to do one thing: given some text, predict what text comes next. Claude, the model this course uses, is one of them. When you ask it a question, it writes the answer one small piece at a time, each time choosing a likely next piece based on everything it has read so far.</p>
${figure({ svg: nextToken(), caption: 'The model scores every possible next piece, picks one, adds it, and repeats until the answer is complete.' })}
<p>That simple loop is surprisingly powerful. Because the training text contains explanations, conversations, code and instructions, predicting good next text means the model has learned to follow instructions, reason through a problem, and write in a given style.</p>

<h2>Tokens</h2>
<p>The “pieces” are called <strong>tokens</strong>. A token is often a short word or part of a longer word: “declined” might be one token, “CardVault” two or three. As a rough rule for English, a token is about three quarters of a word. Tokens matter to you for two reasons:</p>
<ul>
<li><strong>Cost.</strong> You pay per token: for the text you send (input tokens) and for the text the model writes (output tokens). Output costs more.</li>
<li><strong>Limits.</strong> A model can read a fixed maximum number of tokens at once, its <strong>context window</strong>. Everything it should know for this answer, including the conversation so far, must fit inside it.</li>
</ul>

<h2>What a model cannot do on its own</h2>
<p>A model only knows what was in its training text and what you put in front of it now. That has three consequences for a bank assistant:</p>
${table(['The model does not know…', 'So the assistant must…'], [
  ['alice’s cards, balance or last payment', 'look them up through the bank’s APIs, using **tools**'],
  ['what happened in the conversation, unless you send it', 'send the whole conversation with every call'],
  ['whether it is right', 'be checked by tests and evaluations, because it can sound sure and still be wrong'],
])}
<p>The last row has a name. When a model states something false with confidence, for example an amount it never looked up, it is called a <strong>hallucination</strong>. It happens because the model is predicting likely text, and a plausible amount is likely text. The fix is never “ask it nicely”: it is to give the model the real data and to test that it used it.</p>

<h2>Why the same question gets different answers</h2>
<p>When the model picks the next token, it does not always take the single most likely one. A little randomness makes its writing more natural. So two runs of the same question can word the answer differently, take a different path, or now and then get it wrong. This is called being <strong>non-deterministic</strong>.</p>
${keyIdea('<p>A model predicts likely text, one token at a time. It knows nothing about your customer unless you give it the data, and it may answer the same question differently each time.</p>')}

${testerEye('<p>Your API tests assume the same input gives the same output, so one passing run proves something. With a model that is no longer true. Later modules test the assistant in two ways: the code around the model with a fake model that always answers the same way, and the model’s behaviour by running each case several times and measuring a <em>pass rate</em>.</p>')}

<h2>Which model, and the words people use</h2>
<p>Anthropic makes several Claude models. The bigger ones are smarter and cost more; the smaller ones are faster and cheaper. CardVault uses the smallest, <code>claude-haiku-5-5</code>, by default, because a support chat with a few simple tools does not need more and it is by far the cheapest. One setting switches it to <code>claude-sonnet-5-5</code> or <code>claude-opus-5-5</code>, which makes comparing them a good evaluation exercise later.</p>
${table(['Term', 'Meaning'], [
  ['prompt', 'the text you send the model'],
  ['system prompt', 'standing instructions sent with every call, such as “you are CardVault’s support assistant”'],
  ['completion, response', 'what the model writes back'],
  ['context window', 'the most tokens the model can read at once'],
  ['hallucination', 'a confident answer that is not true'],
])}

${interview({
  say: `<p>“An LLM predicts the next token of text, over and over, based on everything in front of it. It only knows its training data and what we send it, so for anything about a real customer it has to look the data up through tools. It is non-deterministic, so the same question can get different answers. That changes testing: I test the deterministic code around the model separately, and I evaluate the model’s behaviour over repeated runs with pass rates, not single runs.”</p>`,
  qa: [
    ['What is a token, and why should a tester care?', '<p>A token is the unit a model reads and writes, often a short word or part of a word. Testers care because cost is per token, and the context window is measured in tokens, so long conversations or big tool results can make a test expensive or hit the limit.</p>'],
    ['What is a hallucination, and how do you reduce it?', '<p>A confident but false answer. You reduce it by giving the model the real data (tools, retrieved documents), telling it not to guess, and then checking its answers against the source of truth, for example the database, in evaluations.</p>'],
    ['Why can’t you test an LLM feature with a single run?', '<p>Because the output is non-deterministic. One pass can be luck. You run each case several times and set a threshold, such as “passes at least 9 times out of 10”, and you test the code around the model with a fake model so those tests stay exact.</p>'],
  ],
})}
`,
};
