import { keyIdea, testerEye, interview, checkYourself } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { tryWith } from '../diagrams/python.mjs';

export default {
  minutes: 9,
  lede: 'An agent talks to things that fail: a model that sends a wrong input, a bank API that is slow to answer, a key that has not been set. Good agent code expects this and keeps going. This page covers the three pieces of Python for it: settings from the environment, try and except, and the with block.',
  body: `
<h2>A moment in the chat</h2>
${chat([
  ['you', 'Show my purchases in blue'],
  ['tool', 'list_wallet_transactions', '{"colour": "blue"}', '{"error": "INVALID_TOOL_INPUT", "message": "Unexpected input for list_wallet_transactions"}'],
  ['bot', 'I can’t filter purchases by colour, but I can show them by card or by status. Would either help?'],
], { play: true, caption: 'An example of a model mistake. The tool failed, but the turn did not: the error came back as a result the model could read.' })}
<p>The model sent an input the tool does not accept. Python raised an error inside the tool, and the assistant caught it and handed it back to the model as data. alice got a sensible answer instead of a broken chat.</p>

<h2>The idea in one picture</h2>
${walk({
  id: 'try-with',
  svg: tryWith(),
  steps: [
    { title: 'try', note: 'Code that might fail goes inside `try:`. If it works, the program carries on as normal.' },
    { title: 'except', note: 'If it **raises** an error of the kind that `except` names, Python jumps to the `except` block instead of stopping the whole program. Errors of other kinds still stop it.' },
    { title: 'with', note: 'A `with` block runs a setup step before your lines and a clean-up step after them, **even when an error happens inside**. It is how code makes sure a connection is closed.' },
  ],
})}

<h2>Try it small</h2>
${runPy({
  file: 'py_errors.py',
  output: `model: claude-haiku-5-5
{'card': '2045', 'available': 157928}
{'error': 'INVALID_TOOL_INPUT'}
start
calling the bank
stop, even after an error
caught: the bank did not answer`,
  task: '<p>Change <code>except TypeError:</code> to <code>except KeyError:</code> and run it. The wrong-input call now stops the program with a <code>TypeError</code>, because <code>except</code> only catches the kind of error it names. Press <b>Restore original</b> afterwards.</p>',
})}
<p>The program does three things:</p>
<ol>
<li><strong>A setting, with a safe default.</strong> A missing setting is a classic way for a program to fail. <code>os.environ</code> is a dictionary of the <strong>environment variables</strong> your program was started with: settings that live outside the code, such as which model to use or a secret key. <code>.get</code> with a default works as it does on any dictionary. Nobody set <code>ANTHROPIC_MODEL</code> here, so the default is printed.</li>
<li><strong>Catching a failure.</strong> <code>run_tool</code> calls the function inside <code>try</code>. The second call passes <code>colour="blue"</code>, Python raises a <code>TypeError</code>, and <code>except TypeError:</code> returns an error dictionary instead.</li>
<li><strong>Cleaning up.</strong> <code>Timer</code> has an <code>__enter__</code> method that <code>with</code> runs first and an <code>__exit__</code> method it runs last. (Python hands <code>__exit__</code> the details of any error; <code>*details</code> collects them in one name we do not use.) <code>raise</code> creates an error on purpose, standing in for a bank that did not answer. <code>__exit__</code> still runs, and the outer <code>except … as error</code> catches the error and prints its message.</li>
</ol>
${predict('Delete the outer `try:` and its `except` lines (and un-indent the `with` block). What changes?', '<p><code>stop, even after an error</code> still prints, because <code>with</code> always runs its clean-up. Then the program ends with <code>ConnectionError: the bank did not answer</code>, because nothing catches it any more.</p>')}

<h2>See it in CardVault</h2>
<p>Here is the rest of <code>run_tool</code>, which you met on the functions page, together with the settings at the top of the same file.</p>
${codeWalk({
  title: 'app/services/agent/tools.py',
  src: `
CARD_URL = os.environ.get("CARD_URL", "http://card:8002")
ENROLLMENT_URL = os.environ.get("ENROLLMENT_URL", "http://enrollment:8003")
WALLET_TXN_URL = os.environ.get("WALLET_TXN_URL", "http://wallet-txn:8004")
...
    function = TOOL_FUNCTIONS.get(name)
    if function is None:
        return {"error": "UNKNOWN_TOOL", "message": f"There is no tool called {name}"}
    try:
        return await function(token, **tool_input)
    except TypeError:
        return {"error": "INVALID_TOOL_INPUT", "message": f"Unexpected input for {name}"}
`,
  notes: [
    ['CARD_URL = os.environ.get', '<p>Where each bank service lives. The defaults are the addresses inside CardVault’s own ' + w('container', 'containers') + ', and a different setup can override them with environment variables, without changing code.</p>'],
    ['function = TOOL_FUNCTIONS.get(name)', '<p>First failure handled without <code>try</code>: an unknown tool name is checked for directly.</p>'],
    ['try:', '<p>Calling the function is the risky part, because the model chose the input. (<code>await</code> waits for the bank; the next page explains it.)</p>'],
    ['except TypeError:', '<p>An input the function does not accept raises a <code>TypeError</code>. It becomes an <code>INVALID_TOOL_INPUT</code> result, exactly what alice’s chat showed, so the model can try again another way.</p>'],
  ],
})}
<p>The web service has one more <code>except</code>, around the whole turn: if Claude’s API itself fails (a bad key, no credit, an outage), it catches <code>anthropic.APIError</code> and answers alice with a clear “The assistant is unavailable right now” instead of a crash. The secret key itself is read from the environment variable <code>ANTHROPIC_API_KEY</code>, so it never appears in the code.</p>
${keyIdea('<p>Expect failure at every edge. Read settings and secrets from the environment, catch the specific error you expect with <code>try</code> and <code>except</code>, turn it into a result the model can read, and use <code>with</code> so clean-up always happens.</p>')}
${testerEye('<p>Each <code>except</code> is a test case waiting to be written: an unknown tool, an input the tool rejects, the model API down. All three can be tested without a real model, and each should end in a clear result, not a crash.</p>')}

${checkYourself([
  {
    q: 'Code inside `try:` raises a `KeyError`, and the only handler is `except TypeError:`. What happens?',
    options: ['The except block runs anyway', 'The error is ignored', 'The program stops with the KeyError', 'Python retries the try block'],
    answer: 2,
    why: '<p><code>except</code> catches only the kind of error it names. A <code>KeyError</code> passes straight through and stops the program, unless something further out catches it. Python never retries on its own.</p>',
  },
  {
    q: 'Why does CardVault read the API key from `ANTHROPIC_API_KEY` instead of writing it in the code?',
    options: ['It runs faster', 'So the secret never sits in the repository, and each place can set its own', 'Python cannot store long strings', 'The key changes every request'],
    answer: 1,
    why: '<p>Code is shared and stored in git; a key written there leaks to everyone who can read it. An environment variable is set separately on each laptop, CI run or server. Speed and string length have nothing to do with it.</p>',
  },
])}

${doIt({
  task: '<p>Add a line to the toy: <code>print(run_tool(get_balance, {}))</code>, a call with no input at all. Before running it, decide what it will print.</p>',
  hint: '<p><code>get_balance</code> needs a <code>card</code>. What does Python raise when a required argument is missing?</p>',
  answer: '<p>It prints <code>{\'error\': \'INVALID_TOOL_INPUT\'}</code>. A missing required argument is also a <code>TypeError</code>, so the same <code>except</code> catches it. One handler covers both “unexpected input” and “missing input”.</p>',
})}

${interview({
  say: `<p>“Tool failures come back to the model as data, not exceptions. An unknown tool name or an input the function rejects becomes an error result, so the model can recover. A failure of the model API itself is caught around the whole turn and returns a clear unavailable message. Secrets and service addresses come from environment variables.”</p>`,
  qa: [
    ['Why return errors to the model instead of raising them?', '<p>Because the model can often fix its own mistake: given “unexpected input”, it can ask again with the right filter or tell the customer what it can do. A raised exception would end the turn with a server error.</p>'],
    ['What does a with block guarantee?', '<p>That its clean-up step runs however the block ends, normally or with an error. It is used for connections, files and database sessions, so nothing is left open.</p>'],
  ],
})}
`,
};
