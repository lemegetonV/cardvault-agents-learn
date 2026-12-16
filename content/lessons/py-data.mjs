import { keyIdea, interview, checkYourself } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { dictAndList } from '../diagrams/python.mjs';

export default {
  minutes: 8,
  lede: 'Almost everything an agent touches is data in two shapes: a dictionary, which holds one thing with named parts, and a list, which holds several things in order. If you can read those two, you can read most of the assistant’s code. This page teaches just them, with a small program you can run right here.',
  body: `
<h2>A moment in the chat</h2>
<p>alice asks why her payment failed. Before the assistant can answer, it asks the bank for her declined purchases. Press <b>Next message</b>.</p>
${chat([
  ['you', 'Why was my last payment declined?'],
  ['tool', 'list_wallet_transactions', '{"status": "DECLINED", "limit": 1}', '{"items": [one purchase: Tailspin Air, 9021575 cents, INSUFFICIENT_FUNDS]}'],
  ['bot', 'Your payment of $90,215.75 to Tailspin Air was declined because there was not enough money available on the card.'],
], { play: true, caption: 'The gold card is the bank’s answer: a dictionary whose "items" key holds a list of purchases.' })}
<p>The bank’s answer is a <strong>dictionary</strong>. Under its <code>"items"</code> key sits a <strong>list</strong> of purchases, and each purchase is again a dictionary with named parts: the merchant, the amount, the status. Lists of dictionaries are the shape you will meet most often in this course.</p>

<h2>The idea in one picture</h2>
${walk({
  id: 'dict-and-list',
  svg: dictAndList(),
  steps: [
    { title: 'A dictionary', note: 'Values stored under names, called **keys**. One card has a `last4`, a `product` and an `available` amount. Curly brackets `{ }` make one.' },
    { title: 'A list', note: 'Several values in order, inside square brackets `[ ]`. Positions are counted from 0, so the first card is at `[0]`.' },
    { title: 'Reading them', note: 'A dictionary is read by key, `card["last4"]`. A list is read by position, `cards[0]`. Put them together for a list of dictionaries: `cards[0]["last4"]`. Position `[-1]` always means the last one.' },
  ],
})}

<h2>Try it small</h2>
<p>This program builds one card as a dictionary, then three cards as a list, and reads them in different ways. Press Run, then match each printed line to the line of code that made it.</p>
${runPy({
  file: 'py_data.py',
  output: `2045
None
no nickname
{'last4': '2045', 'product': 'DEBIT', 'available': 157928, 'nickname': 'Everyday'}
3 cards
first: 2045 last: 7380
DEBIT ending 2045
CREDIT ending 4417
CREDIT ending 7380
['4417', '7380']`,
  task: '<p>Change the first <code>card.get("nickname")</code> to <code>card["nickname"]</code> and run it again. Python stops with <code>KeyError: \'nickname\'</code>, because square brackets insist that the key exists. Press <b>Restore original</b> to put it back.</p>',
})}
<p>Five things in that program are worth a second look:</p>
<ul>
<li><code>card.get("nickname")</code> gives <code>None</code>, Python’s word for “nothing”, when the key is missing. With a second value, <code>.get</code> gives that value instead. Data from a ${w('model')} or an ${w('api', 'API')} often leaves fields out, so you will see <code>.get</code> everywhere.</li>
<li><code>card["nickname"] = "Everyday"</code> adds a key, or changes it if it is already there. One <code>=</code> stores a value; two, <code>==</code>, asks whether two values are equal.</li>
<li>Money is kept in whole cents, as the real bank does: <code>157928</code> is $1,579.28. <code>len(cards)</code> counts the items in a list.</li>
<li><code>for c in cards:</code> is a <strong>loop</strong>. The indented line runs once for each card, with <code>c</code> holding the current one. Python uses indentation, four spaces, to know which lines are inside the loop.</li>
<li>The last line is a <strong>list comprehension</strong>, a loop squeezed into one line that builds a new list. Read it aloud: “the last4 of each card in cards, if its product is CREDIT”.</li>
</ul>
${predict('`cards` holds 3 cards. What does `cards[3]` give?', '<p>An error: <code>IndexError: list index out of range</code>. The positions are 0, 1 and 2, so there is no position 3. To get the last card whatever the length, use <code>cards[-1]</code>.</p>')}

<h2>See it in CardVault</h2>
<p>This is from the first version of CardVault’s assistant. After each tool runs, it writes a one-line summary of the result into the record of the turn. Focus on how it checks for keys and counts a list; <code>def</code> and the labels after the colons get their own pages soon.</p>
${codeWalk({
  title: 'app/services/agent/agent.py (step 1)',
  src: `
def summarise(result: dict) -> str:
    """A short version of a tool result for the trace (the model gets the full result)."""
    if "error" in result:
        return f"error {result['error']}"
    if "items" in result:
        return f"{len(result['items'])} items"
    if "cards" in result:
        return f"{len(result['cards'])} cards"
    return "ok"
`,
  notes: [
    ['def summarise', '<p>A <strong>function</strong> called <code>summarise</code>: it takes one tool result, a dictionary, and <code>return</code> hands back a short piece of text. <code>result: dict</code> and <code>-> str</code> are labels for what goes in and what comes out. The line in triple quotes is a description for people.</p>'],
    ['if "error" in result:', '<p><code>if</code> runs the indented line below only when its test is true. <code>in</code> asks whether a dictionary has a key. Every CardVault tool reports a problem as a dictionary with an <code>"error"</code> key, so this checks for failure first.</p>'],
    ['return f"error', '<p>An <strong>f-string</strong> (note the <code>f</code> before the quote) drops values into text wherever there are curly brackets. The single quotes inside stop the key from ending the string early.</p>'],
    ['if "items" in result:', '<p>The bank’s purchase list comes back as a dictionary whose <code>"items"</code> key holds a list. <code>len(…)</code> counts the list, so alice’s declined-payment answer is summarised as <code>1 items</code>.</p>'],
    ['return "ok"', '<p>Anything else gets a plain “ok”. The model still receives the full result; only the record is shortened.</p>'],
  ],
})}
${keyIdea('<p>A dictionary is one thing with named parts, read with <code>["key"]</code> or <code>.get("key")</code>. A list is many things in order, read with <code>[0]</code> or <code>[-1]</code>. Agent data is mostly lists of dictionaries.</p>')}

${checkYourself([
  {
    q: '`card = {"last4": "2045"}`. What does `card.get("status", "UNKNOWN")` give?',
    options: ['`None`', '`"UNKNOWN"`', 'A `KeyError`', '`"2045"`'],
    answer: 1,
    why: '<p>The key <code>status</code> is missing, so <code>.get</code> returns the default you passed. Without a default it would return <code>None</code>. Only <code>card["status"]</code> would raise a <code>KeyError</code>.</p>',
  },
  {
    q: '`messages` is a list of three messages. Which expression is the newest, last message?',
    options: ['`messages[3]`', '`messages[0]`', '`messages[-1]`', '`messages["last"]`'],
    answer: 2,
    why: '<p>Positions run 0, 1, 2, so <code>[3]</code> is past the end and <code>[0]</code> is the oldest. <code>[-1]</code> always means the last item. A list has positions, not named keys, so <code>["last"]</code> is an error.</p>',
  },
])}

${doIt({
  task: '<p>In the toy above, add one line at the end that prints the total amount available across all three cards. Expected output: <code>282928</code>.</p>',
  hint: '<p>Build a list of the <code>available</code> values with a list comprehension, then pass it to Python’s built-in <code>sum(…)</code>.</p>',
  answer: '<pre><code>print(sum([c["available"] for c in cards]))</code></pre><p>The comprehension makes <code>[157928, 125000, 0]</code> and <code>sum</code> adds it up. Amounts are whole cents, so the total is exact.</p>',
})}

${interview({
  say: `<p>“Agent code is mostly data handling. Tool requests, tool results and the conversation are dictionaries and lists. I read optional fields with <code>.get</code> and a default, because model output and API responses can leave fields out, and I check for an error key before using a result.”</p>`,
  qa: [
    ['Why use .get instead of square brackets?', '<p>Square brackets raise a <code>KeyError</code> when the key is missing, which would crash the request. <code>.get</code> with a default keeps going and makes the missing case visible in the code.</p>'],
    ['What shape is a conversation sent to a model?', '<p>A list of message dictionaries, oldest first. Each says who spoke (<code>role</code>) and what they said (<code>content</code>), and the newest is <code>messages[-1]</code>.</p>'],
  ],
})}
`,
};
