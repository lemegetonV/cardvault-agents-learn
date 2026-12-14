import { keyIdea, interview, checkYourself } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { toolLookup } from '../diagrams/python.mjs';

export default {
  minutes: 8,
  lede: 'Claude can ask for a tool, but it only ever sends a name and some input, as text. Something has to turn “get_balance” into running the real get_balance function. In Python that takes two small ideas: functions are values you can store in a dictionary, and a dictionary can be unpacked into a function’s arguments.',
  body: `
<h2>A moment in the chat</h2>
${chat([
  ['you', 'Why was my last payment declined?'],
  ['tool', 'list_wallet_transactions', '{"status": "DECLINED", "limit": 1}', 'Tailspin Air, 9021575 cents, INSUFFICIENT_FUNDS'],
  ['bot', 'Your payment of $90,215.75 to Tailspin Air was declined because there was not enough money available on the card.'],
], { play: true, caption: 'The model sent a name and an input. The assistant had to find the function with that name and call it.' })}
<p>The ${w('tool request')} is just a name, <code>list_wallet_transactions</code>, and a small dictionary of input. This page shows how a few lines of Python turn that into a real function call.</p>

<h2>The idea in one picture</h2>
${walk({
  id: 'tool-lookup',
  svg: toolLookup(),
  steps: [
    { title: 'The request', note: 'A tool request carries a `name` (text) and an `input` (a dictionary).' },
    { title: 'Look it up', note: 'The code keeps its tools in a dictionary from **name** to **function**. Looking up the name gives back the function itself, not a result.' },
    { title: 'Call it', note: '`function(**input)` calls it, turning each key of the input into a named argument. `{"card": "2045"}` becomes `card="2045"`.' },
  ],
})}

<h2>Try it small</h2>
<p>A <strong>function</strong> is a named piece of work: <code>def</code> gives it a name and its inputs, the indented lines are its body, and <code>return</code> hands back the result. The program below defines three, then runs one picked by name, as an agent does.</p>
${runPy({
  file: 'py_functions.py',
  output: `DEBIT ending 2045: $1,579.28
DEBIT ending 2045: USD 1,579.28
{'card': '2045', 'available': 157928}`,
  task: '<p>Change the request’s <code>"name"</code> to <code>"list_cards"</code> and its <code>"input"</code> to <code>{}</code>, then run it. The same two lines now find and call a different function. That is all an agent needs to support many tools.</p>',
})}
<p>Three new things in that program:</p>
<ul>
<li><strong>Default values.</strong> <code>currency="$"</code> means the argument is optional; leave it out and it is <code>"$"</code>. The second call passes it by name, <code>currency="USD "</code>. A <code>name=value</code> inside a call is a <strong>keyword argument</strong>, and you will see them in almost every library call.</li>
<li><strong>Functions are values.</strong> <code>TOOLS</code> stores <code>list_cards</code> and <code>get_balance</code> without round brackets, so the dictionary holds the functions themselves. Round brackets <code>( )</code> after a name mean “call it now”.</li>
<li><strong>Unpacking with <code>**</code>.</strong> Two stars before a dictionary spread it into keyword arguments. <code>function(**{"card": "2045"})</code> is the same as <code>function(card="2045")</code>.</li>
</ul>
<p>Two smaller details: <code>/ 100</code> turns cents into dollars, and <code>{dollars:,.2f}</code> inside the f-string adds a comma every three digits and keeps two decimal places, so 1579.28 prints as <code>1,579.28</code>.</p>
${predict('What happens if the request’s input is `{"colour": "blue"}` instead?', '<p>Python stops with a <code>TypeError</code>: <code>get_balance</code> has no argument called <code>colour</code>. A model could send exactly that by mistake. The page on errors shows how CardVault catches it and turns it into a result the model can read.</p>')}

<h2>See it in CardVault</h2>
<p>CardVault’s assistant does the same lookup. Its read-only tools live in one dictionary, and <code>run_tool</code> finds the one the model named.</p>
${codeWalk({
  title: 'app/services/agent/tools.py',
  src: `
TOOL_FUNCTIONS = {
    "get_wallet_status": get_wallet_status,
    "list_cards": list_cards,
    "list_wallet_transactions": list_wallet_transactions,
    "search_help_articles": search_help_articles,
}
...
async def run_tool(name: str, tool_input: dict, token: str) -> dict:
    """Run the tool the model asked for. An unknown tool or bad input is an error result,
    not an exception, so the model can read it and recover."""
    function = TOOL_FUNCTIONS.get(name)
    if function is None:
        return {"error": "UNKNOWN_TOOL", "message": f"There is no tool called {name}"}
`,
  notes: [
    ['TOOL_FUNCTIONS = {', '<p>Four tools, each a name and a function, exactly like <code>TOOLS</code> in the toy. A name in capitals is a Python habit for a value that never changes.</p>'],
    ['async def run_tool', '<p>The function the assistant calls for every tool request. It takes the tool’s name, the model’s input and alice’s login ' + w('token') + '; <code>: str</code> and <code>-> dict</code> are labels for what goes in and out. <code>async</code> lets it wait for the bank without blocking anyone else; the async page explains it.</p>'],
    ['"""Run the tool', '<p>Text in triple quotes right under <code>def</code> is a <strong>docstring</strong>: a description for people reading the code. It does nothing when the program runs.</p>'],
    ['function = TOOL_FUNCTIONS.get(name)', '<p>Looks the name up with <code>.get</code>, so an unknown name gives <code>None</code> instead of crashing.</p>'],
    ['if function is None:', '<p><code>is None</code> checks for “nothing”. A model asked for a tool that does not exist. Instead of failing, the code returns a small error dictionary that the model can read and recover from.</p>'],
  ],
})}
<p>The next lines of <code>run_tool</code> call the function with <code>await function(token, **tool_input)</code> (<code>await</code> waits for the bank; it has its own page): alice’s token first, then the model’s input unpacked into keyword arguments. The model chooses the input; the token always comes from the code.</p>
${keyIdea('<p>A function is a value. An agent keeps its tools in a dictionary from name to function, looks up the name the model sent, and calls the function with the model’s input unpacked by <code>**</code>.</p>')}

${checkYourself([
  {
    q: '`TOOLS = {"get_balance": get_balance}`. The model asks for `"get_balance"` with input `{"card": "2045"}`, stored in `args`. Which line runs it?',
    options: ['`TOOLS["get_balance"]`', '`TOOLS["get_balance"](**args)`', '`get_balance(args)`', '`TOOLS(**args)`'],
    answer: 1,
    why: '<p>The lookup gives you the function and the brackets call it, with <code>**</code> turning the dictionary into <code>card="2045"</code>. Without brackets you only hold the function. <code>get_balance(args)</code> passes the whole dictionary as one argument, and a dictionary of tools cannot be called.</p>',
  },
  {
    q: '`def describe(card, currency="$")`. What does `describe(card)` use for `currency`?',
    options: ['Nothing, so Python raises an error', '`"$"`, the default', '`None`', 'Whatever the last call used'],
    answer: 1,
    why: '<p>An argument with <code>=</code> in the <code>def</code> line is optional; leave it out and it takes that default. Python does not remember earlier calls, and it only raises an error for a missing argument that has no default.</p>',
  },
])}

${doIt({
  task: '<p>In the toy, add a third tool, <code>freeze_card(card)</code>, that returns <code>{"card": card, "frozen": True}</code>. Register it in <code>TOOLS</code> and send a request for it with input <code>{"card": "4417"}</code>.</p>',
  hint: '<p>Three changes: a new <code>def</code>, a new entry in <code>TOOLS</code> (no brackets after the function name), and the request’s name and input.</p>',
  answer: '<pre><code>def freeze_card(card):\n    return {"card": card, "frozen": True}\n\nTOOLS = {"list_cards": list_cards, "get_balance": get_balance, "freeze_card": freeze_card}\n\nrequest = {"name": "freeze_card", "input": {"card": "4417"}}</code></pre><p>It prints <code>{\'card\': \'4417\', \'frozen\': True}</code>. The lookup and call lines do not change at all, which is why this pattern scales to many tools. In CardVault, a tool that changes something also waits for the customer to confirm, which the LangGraph module shows.</p>',
})}

${interview({
  say: `<p>“The agent keeps its tools in a dictionary from name to function. When the model asks for a tool, we look the name up with <code>.get</code>, so an unknown name becomes an error result instead of a crash, then call the function with the model’s input unpacked as keyword arguments. The customer’s token is passed by our code, never by the model.”</p>`,
  qa: [
    ['What does ** do in a function call?', '<p>It unpacks a dictionary into keyword arguments: <code>f(**{"a": 1})</code> is <code>f(a=1)</code>. Agents use it to pass a model’s tool input straight to the matching function.</p>'],
    ['What happens if the model sends an input the function does not accept?', '<p>Python raises a <code>TypeError</code>. CardVault catches it and returns <code>INVALID_TOOL_INPUT</code> as the tool result, so the model can correct itself.</p>'],
  ],
})}
`,
};
