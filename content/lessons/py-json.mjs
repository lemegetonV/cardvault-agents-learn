import { keyIdea, interview, checkYourself, code, mixUp } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { jsonTrip } from '../diagrams/python.mjs';

export default {
  minutes: 7,
  lede: 'A dictionary lives inside one running Python program. The moment it has to leave, to Claude or to a bank API, it must become text. JSON is that text. This page shows the two calls that turn data into text and back, and the small differences that catch people out.',
  body: `
<h2>A moment in the chat</h2>
${chat([
  ['you', 'How much is left on my debit card?'],
  ['tool', 'list_cards', '{}', 'her cards, as JSON text, including DEBIT ending 2045 with 157928 cents available'],
  ['bot', 'Your debit card ending 2045 has $1,579.28 available.'],
], { play: true, caption: 'Both halves of the gold card crossed a network: the request came from Claude, and the result went back to it.' })}
<p>The tool request, <code>list_cards</code> with an empty input <code>{}</code>, arrived over the internet as text. The bank’s answer came back to the assistant as text, and the assistant sent it on to Claude as text. Between those trips, Python worked with dictionaries.</p>

<h2>The idea in one picture</h2>
${walk({
  id: 'json-trip',
  svg: jsonTrip(),
  steps: [
    { title: 'Python data', note: 'Inside your program, data is dictionaries, lists, numbers, text, `True`, `False` and `None`.' },
    { title: 'JSON text', note: '`json.dumps` (“dump to string”) writes it as **JSON**, a text format almost every language can read. Only text can travel over a network.' },
    { title: 'Python data again', note: 'On the other side, `json.loads` (“load from string”) turns the text back into a dictionary you can read with `["limit"]`.' },
  ],
})}

<h2>Try it small</h2>
<p>This program receives a tool request as text, reads it, then writes a result back as text. <code>import json</code> on its second line loads Python’s built-in <code>json</code> module. <code>type(…).__name__</code> gives the name of a value’s type: <code>str</code> (short for string) is Python’s word for text, and <code>dict</code> is a dictionary.</p>
${runPy({
  file: 'py_json.py',
  output: `str
dict
list_cards 5 False
{'cards': [{'last4': '2045', 'nickname': None, 'frozen': False}]}
{"cards": [{"last4": "2045", "nickname": null, "frozen": false}]}
str`,
  task: '<p>Add a line straight after <code>print(type(text).__name__)</code>: <code>print(text["name"])</code>. Run it. Python stops with a <code>TypeError</code>, because <code>text</code> is still a string: you can only read <code>["name"]</code> after <code>json.loads</code>.</p>',
})}
<p>Compare the two printed versions of <code>result</code>, the fourth and fifth lines. They look almost the same, but three things changed on the way to JSON:</p>
${code({ title: 'Example · the same data, printed by Python and written as JSON', lang: 'text', src: `
Python:  {'nickname': None, 'frozen': False}
JSON:    {"nickname": null, "frozen": false}
` })}
<ul>
<li>Python prints text in single quotes; JSON always uses double quotes.</li>
<li>Python’s <code>None</code> becomes JSON’s <code>null</code>.</li>
<li><code>True</code> and <code>False</code> become lower-case <code>true</code> and <code>false</code>.</li>
</ul>
${mixUp('<p>JSON and a dictionary look alike but are different things. JSON is <em>text</em>: you cannot write <code>text["limit"]</code>. A dictionary is a live <em>object</em> in your program. When a value “looks like a dictionary” but square brackets fail, check its type first.</p>')}
${predict('What does `json.loads(\'{"limit": 5}\')["limit"] + 1` give?', '<p><code>6</code>. <code>json.loads</code> turns the text into a dictionary, <code>["limit"]</code> reads the number <code>5</code>, and JSON numbers become real Python numbers, so adding 1 works.</p>')}

<h2>See it in CardVault</h2>
<p>When a tool has run, the assistant packs its result into a ${w('tool result')} block for Claude. The result is a dictionary, but the block’s <code>content</code> must be text, so it goes through <code>json.dumps</code>.</p>
${codeWalk({
  title: 'app/services/agent/agent.py (step 1)',
  src: `
import json
...
            results.append(
                {"type": "tool_result", "tool_use_id": call["id"], "content": json.dumps(result)}
            )
`,
  notes: [
    ['import json', '<p>The same <code>import</code> as in the toy. <code>import</code> lines sit at the top of every file.</p>'],
    ['results.append(', '<p><code>.append</code> adds one item to the end of a list. <code>results</code> collects one block for each tool the model asked for in this step.</p>'],
    ['"content": json.dumps(result)', '<p>The tool result block is a dictionary. Its <code>tool_use_id</code> matches the request it answers, and its <code>content</code> is the bank’s answer written as JSON text, exactly as Claude expects it.</p>'],
  ],
})}
<p>The opposite direction needs no code here: the Anthropic library already turns Claude’s JSON into Python, so <code>call["input"]</code> arrives as a dictionary.</p>
${keyIdea('<p><code>json.loads</code> turns text into Python data; <code>json.dumps</code> turns Python data into text. Data crosses every boundary of an agent, to the model and to the bank, as JSON text.</p>')}

${checkYourself([
  {
    q: 'An API gives you `\'{"limit": 5}\'` as text. What must you do before reading `["limit"]`?',
    options: ['Nothing, it is already a dictionary', 'Call `json.loads` on it', 'Call `json.dumps` on it', 'Put it in a list'],
    answer: 1,
    why: '<p>It is JSON text, a string. <code>json.loads</code> makes it a dictionary. <code>json.dumps</code> goes the other way, from Python data to text, so it would only wrap the string again.</p>',
  },
  {
    q: 'You `json.dumps` the dictionary `{"frozen": False}`. What text comes out?',
    options: ['`{"frozen": False}`', '`{\'frozen\': False}`', '`{"frozen": false}`', '`{"frozen": "False"}`'],
    answer: 2,
    why: '<p>JSON uses double quotes and lower-case <code>false</code>. The first two are how Python writes the value, and the last turns it into text, which would no longer be a true-or-false value.</p>',
  },
])}

${doIt({
  task: '<p>In the toy, add a second card to <code>result</code> (any last4, nickname <code>"Travel"</code>, not frozen) and print how many cards there are after a round trip: <code>len(json.loads(back)["cards"])</code>. Expected: <code>2</code>.</p>',
  hint: '<p>The list after <code>"cards":</code> holds dictionaries separated by commas. Add the new dictionary inside the same square brackets.</p>',
  answer: '<pre><code>result = {"cards": [\n    {"last4": "2045", "nickname": None, "frozen": False},\n    {"last4": "4417", "nickname": "Travel", "frozen": False},\n]}\n# (the lines that print result and make back stay as they are)\nprint(len(json.loads(back)["cards"]))</code></pre><p>The round trip keeps the structure: a list of two dictionaries goes out as text and comes back as a list of two dictionaries.</p>',
})}

${interview({
  say: `<p>“Everything that crosses a boundary in the agent is JSON: the model’s tool requests, the bank’s answers and the tool results we send back. Anthropic’s Python library turns Claude’s JSON into dictionaries for us; we turn each tool result into JSON text with <code>json.dumps</code>, and we never compare raw JSON strings, because spacing and escaping can differ.”</p>`,
  qa: [
    ['What is the difference between JSON and a Python dictionary?', '<p>JSON is a text format for sending data between programs. A dictionary is an object in memory. <code>json.loads</code> converts text to a dictionary and <code>json.dumps</code> does the reverse.</p>'],
    ['Why not compare tool inputs as strings in a test?', '<p>Two JSON texts can mean the same data with different spacing, key order or escaping. Parse them and compare the dictionaries instead.</p>'],
  ],
})}
`,
};
