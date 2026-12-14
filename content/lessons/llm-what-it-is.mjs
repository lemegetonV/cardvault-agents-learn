import { figure, keyIdea, testerEye, interview, checkYourself } from '../../src/components.mjs';
import { chat, runPy, codeWalk, w, predict, doIt } from '../../src/blocks.mjs';
import { nextToken } from '../diagrams/agents.mjs';

export default {
  minutes: 8,
  lede: 'CardVault’s assistant answers customers in plain language, powered by a large language model. Before you wire a model into code, you need to see what it actually does, what it cannot know on its own, and why the same question can get two different answers.',
  body: `
<h2>A moment in the chat</h2>
<p>Imagine wiring a plain ${w('model')} straight to the chat, with no tools and no bank data yet. Press <b>Next message</b> to see what happens when alice asks about her payment.</p>
${chat([
  ['you', 'Why was my payment to Tailspin Air declined?'],
  ['note', 'The model has no tools here. It sees only alice’s question, never her account.'],
  ['bot', 'Your payment was likely declined because an unusual travel charge triggered a security hold, or you reached your daily card limit.'],
], { play: true, caption: 'An example of what a model without data can say: smooth, confident and wrong. In alice’s real data, her debit card ending 2045 had $1,579.28 available for a $90,215.75 payment.' })}
<p>That confident guess has a name: a <strong>hallucination</strong>. It happens because of how a language model works.</p>

<h2>The idea in one picture</h2>
<p>A large language model (LLM) does one job. Given some text, it predicts a likely next piece of text, adds it on, and repeats.</p>
${figure({ svg: nextToken(), caption: 'The model scores every possible next piece, picks one, adds it to the text so far, and repeats until the answer is complete.' })}
<p>Those pieces are ${w('model tokens', 'tokens')}: often a short word, or part of a longer word. Three things follow from this loop:</p>
<ul>
<li><strong>Context window.</strong> A model can only read a fixed number of tokens at once. Everything it needs for this reply, including the chat so far, must fit inside that window.</li>
<li><strong>Hallucination.</strong> A model only knows its training text and what you send it right now. If you ask about alice’s account without sending her data, a plausible guess is likely text, so it guesses.</li>
<li><strong>Non-deterministic.</strong> When picking the next token, the model adds a little randomness so its writing sounds natural. Asking the same question twice can give different wording, or a different answer.</li>
</ul>

<h2>Try it small</h2>
<p>This tiny program learns from four bank-support sentences which word can follow which, then writes new lines one word at a time. A few new pieces of Python appear here:</p>
<ul>
<li><code>line.split()</code> cuts a sentence into a list of words, and <code>words[1:]</code> is that list without its first word. <code>zip(words, words[1:])</code> pairs each word with the one after it.</li>
<li><code>for _ in range(steps)</code> repeats a block <code>steps</code> times; <code>_</code> is a name for a counter we do not need. <code>break</code> leaves the loop early, when a word has never been followed by anything.</li>
<li><code>random.choices(…, weights=…)</code> picks the next word, favouring words that followed more often, and <code>" ".join(out)</code> glues the list of words back into one line with spaces.</li>
</ul>
<p>Press <b>Run</b>, then run it again. <code>Run 1</code> and <code>Run 2</code> change from run to run (the output below is one real run). <code>Seeded 1</code> and <code>Seeded 2</code> always match, because <code>random.seed(1)</code> makes the random choices repeat.</p>
${runPy({
  file: 'toy_next_word.py',
  output: `Run 1:    Your card was added to the phone wallet
Run 2:    Your debit card was declined because funds were
Seeded 1: Your card ending 2045 is active
Seeded 2: Your card ending 2045 is active`,
  task: '<p>Press <b>Change the code</b>. Change the first <code>random.seed(1)</code> to <code>random.seed(2)</code>, leave the second one as <code>1</code>, then press <b>Run</b>. Do <code>Seeded 1</code> and <code>Seeded 2</code> still match?</p>',
})}
${predict('Look at `Seeded 1`: `Your card ending 2045 is active`. That exact sentence is not in `SENTENCES`. How did the toy invent it?', '<p>In the first sentence, <code>"card"</code> follows <code>"Your"</code>. In the fourth, <code>"ending"</code> follows <code>"card"</code>. The toy stitched two likely steps together without knowing whether the result is true. That is a tiny hallucination.</p>')}

<h2>See it in CardVault</h2>
<p>CardVault uses <code>claude-haiku-5-5</code> by default, and one setting switches it to <code>claude-sonnet-5-5</code> or <code>claude-opus-5-5</code>. When no API key is set, it uses a ${w('fake model')} instead, so code tests stay free and repeatable. The settings come from environment variables, which you met in <a href="/learn/py-errors/">When things go wrong</a>.</p>
${codeWalk({
  title: 'app/services/agent/llm.py (step 1)',
  src: `
# The cheapest current model by default; set ANTHROPIC_MODEL to compare Sonnet or Opus.
DEFAULT_MODEL = "claude-haiku-5-5"
...
def model_name() -> str:
    if not os.environ.get("ANTHROPIC_API_KEY"):
        return "fake"
    return os.environ.get("ANTHROPIC_MODEL") or DEFAULT_MODEL
`,
  notes: [
    ['DEFAULT_MODEL =', '<p>CardVault’s default model, Haiku, the smallest and cheapest of the three Claude 5.5 models. A name in capitals marks a value that does not change while the service runs.</p>'],
    ['os.environ.get("ANTHROPIC_API_KEY")', '<p>Reads the secret key from the environment, or <code>None</code> if it is not set. <code>not</code> turns “missing” into true.</p>'],
    ['return "fake"', '<p>No key means the fake model answers. It costs nothing and gives back replies that a test set up in advance.</p>'],
    ['or DEFAULT_MODEL', '<p><code>or</code> takes the first value that is not empty: <code>ANTHROPIC_MODEL</code> if it is set, otherwise <code>claude-haiku-5-5</code>.</p>'],
  ],
})}
${keyIdea('<p>A language model predicts the next token from the text in front of it. It knows nothing about alice unless your code sends her data, and it may answer the same question differently each time.</p>')}
${testerEye('<p>With an ordinary API, one passing test proves a lot, because the same input gives the same output. With a model, one pass can be luck. You test the code around the model with a fake model that always behaves the same, and evaluate the real model over repeated runs.</p>')}

${checkYourself([
  {
    q: 'Why did the plain model invent a security hold when alice asked why her payment failed?',
    options: [
      'It read the wrong customer’s record',
      'Without her data, a plausible guess was likely next text',
      'Its context window was empty',
      'It always writes random words',
    ],
    answer: 1,
    why: '<p>A model predicts likely text from what it sees. With no tools it cannot read any customer record, its context window held alice’s question, and its output is plausible rather than random.</p>',
  },
  {
    q: 'What is a model’s context window?',
    options: [
      'The chat box the customer types into',
      'The most tokens the model can read in one call',
      'The total size of its training data',
      'The number of calls allowed per day',
    ],
    answer: 1,
    why: '<p>The context window is the token limit for one call. It is not part of the screen, not the training data, and not a daily limit.</p>',
  },
  {
    q: 'Why can one passing run not prove that a real model behaves well?',
    options: [
      'The API refuses repeated requests',
      'Models are non-deterministic, so the next run can answer differently',
      'Tokens expire after one run',
      'Every second run uses the fake model',
    ],
    answer: 1,
    why: '<p>A little randomness means the same question can pass once and fail the next time. The API accepts repeated calls, tokens do not expire, and the fake model is chosen only by configuration.</p>',
  },
])}

${doIt({
  task: '<p>Look at <code>SENTENCES</code> in the toy. Which words can follow <code>"was"</code>, and how often? Then add five copies of <code>"Your card was declined"</code> to the list and run it a few times. What changes?</p>',
  hint: '<p>Find every <code>was</code> in the four sentences and write down the word straight after it. You can check with <code>print(after["was"])</code>.</p>',
  answer: '<p><code>after["was"]</code> is <code>{\'declined\': 2, \'added\': 1}</code>: “declined” follows “was” in the first and third sentences, “added” in the second. With five more copies it becomes 7 against 1, so generated lines say “was declined” far more often. A model’s training text shapes what it finds likely in the same way.</p>',
})}

${interview({
  say: '<p>“A language model predicts the next token from the text in front of it, inside a fixed context window. It does not know private customer data unless we supply it, so without tools it can hallucinate plausible answers. Because its output is non-deterministic, I test our own code with a fake model and evaluate the real model across repeated runs.”</p>',
  qa: [
    ['What is a hallucination, and how do you reduce it?', '<p>A confident answer that is false, because the model predicts plausible text instead of reading facts. You reduce it by giving the model real data through tools or retrieved documents, telling it not to guess, and checking its answers against the source of truth in evaluations.</p>'],
    ['Why can’t you test an LLM feature with one run?', '<p>Because the output is non-deterministic, so one pass may be luck. You test the surrounding code with a fake model, and evaluate the real model several times per case to measure a pass rate.</p>'],
  ],
})}
`,
};
