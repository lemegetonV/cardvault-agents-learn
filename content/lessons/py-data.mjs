import { code, keyIdea, mixUp, checkYourself, interview, lines } from '../../src/components.mjs';

export default {
  minutes: 10,
  lede: 'Almost everything an agent handles is data in two shapes: a dictionary (named values, like one card) and a list (several things in order, like all the cards). The model’s tool requests, the bank’s answers and the conversation itself are all dictionaries and lists. This lesson teaches just enough Python to read them, with small examples you can run yourself.',
  youWill: 'You will be able to read and write dictionaries and lists, loop over them, turn them into JSON text and back, and write a small function.',
  body: `
<h2>How to try the examples</h2>
<p>Every example on this page runs as it is. Save it in a file such as <code>try.py</code> and run <code>python try.py</code> (or <code>python3 try.py</code> on a Mac), or type the lines into the Python prompt you get by running <code>python3</code> on its own. The output under each example is what Python really printed.</p>

<h2>A dictionary: one thing, with named parts</h2>
<p>A <strong>dictionary</strong> (<code>dict</code>) holds values under names, called <strong>keys</strong>. One card is a good fit: it has a last 4 digits, a product and an amount available.</p>
${code({ title: 'Example · dictionaries', src: `
card = {"last4": "4417", "product": "CREDIT", "available": 1250}
print(card["last4"])
print(card.get("nickname"))
print(card.get("nickname", "no nickname"))
card["available"] = 1100
print(card)
` })}
${code({ title: 'Output', lang: 'text', src: `
4417
None
no nickname
{'last4': '4417', 'product': 'CREDIT', 'available': 1100}
` })}
${lines([
  ['card = {"last4": "4417", …}', '<p>Curly brackets make a dictionary. Each entry is <code>key: value</code>. Keys here are text (<em>strings</em>, in quotes); values can be text, numbers, or even other dictionaries and lists.</p>'],
  ['card["last4"]', '<p>Square brackets read the value under a key. If the key is missing, Python stops with a <code>KeyError</code>.</p>'],
  ['card.get("nickname")', '<p><code>.get</code> is the safe way to read: a missing key gives <code>None</code> (Python’s “nothing”) instead of an error, or the default you pass as the second value.</p>'],
  ['card["available"] = 1100', '<p>Assigning to a key changes its value, or adds the key if it was not there.</p>'],
])}
<p>You will see <code>.get(…, default)</code> all over CardVault’s agent code, because data from a model or an API may leave a field out.</p>

<h2>A list: several things, in order</h2>
<p>A <strong>list</strong> holds values in order, inside square brackets. A list of dictionaries is the most common shape in this course: alice’s cards, her transactions, the messages of a conversation.</p>
${code({ title: 'Example · lists', src: `
cards = [
    {"last4": "4417", "status": "ENROLLED"},
    {"last4": "2045", "status": "ENROLLED"},
    {"last4": "7380", "status": "NOT_ENROLLED"},
]
print(len(cards))
print(cards[0]["last4"])
print(cards[-1]["last4"])
for c in cards:
    print(c["last4"], c["status"])
enrolled = [c["last4"] for c in cards if c["status"] == "ENROLLED"]
print(enrolled)
` })}
${code({ title: 'Output', lang: 'text', src: `
3
4417
7380
4417 ENROLLED
2045 ENROLLED
7380 NOT_ENROLLED
['4417', '2045']
` })}
${lines([
  ['len(cards)', '<p>How many items the list holds.</p>'],
  ['cards[0]', '<p>Positions start at 0, so <code>[0]</code> is the first item. <code>[-1]</code> counts from the end: the last item. The agent uses <code>messages[-1]</code> to read the newest message.</p>'],
  ['for c in cards:', '<p>A <strong>loop</strong>: the indented lines run once for each item, with <code>c</code> holding the current one. Indentation (four spaces) is how Python knows which lines belong inside.</p>'],
  ['[c["last4"] for c in cards if …]', '<p>A <strong>list comprehension</strong>: a one-line loop that builds a new list. Read it as “the last4 of each card in cards, if its status is ENROLLED”.</p>'],
])}

<h2>JSON: dictionaries as text</h2>
<p>A dictionary lives inside a running Python program. To send it over the network, to Claude or to a bank API, it must become text. The standard text format is <strong>JSON</strong>, and it looks almost exactly like a Python dictionary. The <code>json</code> module converts both ways.</p>
${code({ title: 'Example · JSON', src: `
import json
text = json.dumps({"card_id": "ca4d-01", "limit": 5})
print(text, type(text))
back = json.loads(text)
print(back["limit"], type(back))
` })}
${code({ title: 'Output', lang: 'text', src: `
{"card_id": "ca4d-01", "limit": 5} <class 'str'>
5 <class 'dict'>
` })}
${lines([
  ['import json', '<p>Loads a module (a library) that comes with Python. <code>import</code> lines sit at the top of every file.</p>'],
  ['json.dumps(…)', '<p>“Dump to string”: dictionary to JSON text. <code>type(…)</code> shows it is now a <code>str</code>.</p>'],
  ['json.loads(text)', '<p>“Load from string”: JSON text back to a dictionary you can read with <code>["limit"]</code>.</p>'],
])}
<p>That is the whole journey of a tool request. Claude sends JSON text; the Anthropic library turns it into a dictionary such as <code>{"card_id": "…", "limit": 5}</code>; CardVault’s code reads it; the bank’s JSON answer is turned back into text for Claude.</p>
${mixUp('<p>JSON and a Python dictionary look alike but are not the same thing. JSON is <em>text</em> (you cannot write <code>text["limit"]</code>); a dictionary is a live <em>object</em>. One small difference shows it: Python prints <code>\'single quotes\'</code> and <code>None</code>, JSON uses <code>"double quotes"</code> and <code>null</code>.</p>')}

<h2>A function: a named piece of work</h2>
<p>A <strong>function</strong> takes inputs, does something, and gives back a result with <code>return</code>. Every tool in the agent is a function.</p>
${code({ title: 'Example · a function', src: `
def describe(card):
    return f"{card['product']} card ending {card['last4']}"

print(describe({"last4": "4417", "product": "CREDIT"}))
` })}
${code({ title: 'Output', lang: 'text', src: `
CREDIT card ending 4417
` })}
${lines([
  ['def describe(card):', '<p><code>def</code> defines a function called <code>describe</code> with one input, <code>card</code>. The indented lines are its body.</p>'],
  ['f"{card[\'product\']} card ending …"', '<p>An <strong>f-string</strong> (note the <code>f</code> before the quote): text with values dropped in where the curly brackets are. Inside it, single quotes are used for the keys so they do not end the string.</p>'],
  ['return …', '<p>Hands the result back to whoever called the function. Here <code>print</code> receives it.</p>'],
])}
${keyIdea('<p>Agents run on dictionaries and lists. A tool request is a dictionary, a tool result is usually a dictionary or a list of them, and the conversation is a list of message dictionaries. If you can read <code>messages[-1]["content"]</code>, you can read most agent code.</p>')}

${checkYourself([
  {
    q: '`card = {"last4": "4417"}`. What does `card.get("status", "UNKNOWN")` give?',
    options: ['`None`', '`"UNKNOWN"`', 'A `KeyError`', '`"4417"`'],
    answer: 1,
    why: '<p>The key <code>status</code> is missing, so <code>.get</code> returns the default you gave. Without a default it would return <code>None</code>; only <code>card["status"]</code> raises a <code>KeyError</code>.</p>',
  },
  {
    q: '`messages` is a list of three message dictionaries. Which expression is the newest (last) message?',
    options: ['`messages[3]`', '`messages[0]`', '`messages[-1]`', '`messages["last"]`'],
    answer: 2,
    why: '<p>Positions run 0, 1, 2, so <code>[3]</code> is past the end and <code>[0]</code> is the oldest. <code>[-1]</code> always means the last item, however long the list is. Lists have no named keys.</p>',
  },
  {
    q: 'You receive `\'{"limit": 5}\'` from an API as text. What must you do before reading `["limit"]`?',
    options: ['Nothing, it is already a dictionary', 'Call `json.loads` on it', 'Call `json.dumps` on it', 'Wrap it in `dict()`'],
    answer: 1,
    why: '<p>It is JSON text, a string. <code>json.loads</code> turns text into a dictionary. <code>json.dumps</code> goes the other way.</p>',
  },
])}

${interview({
  say: `<p>“Agent code is mostly data handling. Tool calls arrive as JSON, which we parse into dictionaries, read with safe access like <code>.get</code> because fields can be missing, and pass to our functions. The conversation is a list of message dictionaries that we send to the model each time.”</p>`,
  qa: [
    ['Why use .get instead of square brackets?', '<p>Square brackets raise a <code>KeyError</code> when a key is missing, which would crash the request. Model output and API responses can leave out optional fields, so <code>.get</code> with a sensible default keeps the code running and makes the missing case explicit.</p>'],
    ['What is the difference between JSON and a Python dict?', '<p>JSON is a text format for sending data between programs; a dict is an in-memory Python object. You convert with <code>json.loads</code> (text to dict) and <code>json.dumps</code> (dict to text).</p>'],
  ],
})}
`,
};
