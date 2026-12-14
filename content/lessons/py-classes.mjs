import { keyIdea, interview, checkYourself, mixUp } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt } from '../../src/blocks.mjs';
import { classBlueprint } from '../diagrams/python.mjs';

export default {
  minutes: 9,
  lede: 'Dictionaries are fine for data that arrives from outside. For data your own code creates, such as the record of one chat turn, Python programmers usually write a class. This page covers the three things that make class-based code look hard at first: the class itself, type hints, and the @ line above it.',
  body: `
<h2>A moment in the chat</h2>
${chat([
  ['you', 'Why was my last payment declined?'],
  ['tool', 'list_wallet_transactions', '{"status": "DECLINED", "limit": 1}', 'Tailspin Air, 9021575 cents, INSUFFICIENT_FUNDS, on card ca4d…0002'],
  ['tool', 'list_cards', '', 'card ca4d…0002 is DEBIT ending 2045'],
  ['bot', 'Your payment of $90,215.75 to Tailspin Air was declined because your debit card ending 2045 did not have enough available.'],
], { play: true, caption: 'One turn: a question, two tool calls and a reply. The assistant keeps a record of all of it in one object.' })}
<p>While it answers, the assistant keeps a running record of the turn: the reply so far, the messages it added, each step it took and the tokens it used. That record is an <strong>object</strong> made from a <strong>class</strong>.</p>

<h2>The idea in one picture</h2>
${walk({
  id: 'class-blueprint',
  svg: classBlueprint(),
  steps: [
    { title: 'The class', note: 'A **class** is a blueprint. It lists the data each object holds (its **attributes**) and the functions that work on that data (its **methods**).' },
    { title: 'Objects', note: 'Calling the class like a function, `Card("2045", 157928)`, makes a new **object**. Each object holds its own data.' },
    { title: 'Using one', note: 'Read data with a dot, `card.last4`, where a dictionary would use `card["last4"]`. Call a method the same way: `card.can_pay(5000)`.' },
  ],
})}

<h2>Try it small</h2>
${runPy({
  file: 'py_classes.py',
  output: `2045
True False
Turn(question='Why was my payment declined?', reply='', tool_calls=0)
2`,
  task: '<p>Make a second object, <code>Turn("Freeze my card", tool_calls=1)</code>, and print it. Notice that you can leave out <code>reply</code> because it has a default, and give <code>tool_calls</code> by name.</p>',
})}
<p>Read the first class from the top:</p>
<ul>
<li><code>def __init__(self, last4: str, available: int) -> None:</code> is the setup method. Python runs it when you write <code>Card("2045", 157928)</code>. <code>self</code> is the new object, passed in automatically.</li>
<li><code>self.last4 = last4</code> stores a value on the object, so it can be read later as <code>card.last4</code>.</li>
<li><code>last4: str</code> and <code>-> bool</code> are <strong>type hints</strong>. Read them aloud: “last4 is a string”, “returns true or false”. A bar means “or”: <code>dict | None</code> is “a dictionary, or nothing”. Hints are labels for people and editors; Python does not check them when it runs.</li>
<li><code>from dataclasses import dataclass</code> loads one name from a module. <code>turn.tool_calls += 2</code> adds 2 to the value already there.</li>
</ul>
<p>The second class starts with <code>@dataclass</code>. An <code>@</code> line is a <strong>decorator</strong>: it hands the class (or function) below it to a library that adds behaviour. <code>@dataclass</code> reads the type-hinted lines and writes the <code>__init__</code> for you, plus the readable print-out you saw.</p>
${mixUp('<p>Type hints do not protect you. <code>Card(2045, "lots")</code> runs without complaint, and fails later in <code>can_pay</code>. Some libraries do read hints and check data, FastAPI among them, which is why hints matter so much in the web service module.</p>')}
${predict('`turn = Turn("Hi")`. What is `turn.tool_calls + 1`?', '<p><code>1</code>. <code>tool_calls</code> was not given, so it takes its default, <code>0</code>.</p>')}

<h2>See it in CardVault</h2>
<p>The first version of the assistant records each turn in exactly this kind of dataclass. Click through the numbered lines.</p>
${codeWalk({
  title: 'app/services/agent/agent.py (step 1)',
  src: `
@dataclass
class Turn:
    """The result of one turn: the reply, the new messages to store, and the trace."""

    reply: str = ""
    new_messages: list[dict[str, Any]] = field(default_factory=list)
    steps: list[dict[str, Any]] = field(default_factory=list)
    input_tokens: int = 0
    output_tokens: int = 0

    def trace(self, model: str, latency_ms: int) -> dict[str, Any]:
        return {
            "model": model,
            "steps": self.steps,
            "tool_calls": sum(1 for s in self.steps if s["type"] == "tool_call"),
            "input_tokens": self.input_tokens,
            "output_tokens": self.output_tokens,
            "cost_usd": cost_usd(model, self.input_tokens, self.output_tokens),
            "latency_ms": latency_ms,
        }
`,
  notes: [
    ['@dataclass', '<p>The decorator writes the setup code, so <code>Turn()</code> makes an empty record with every default filled in.</p>'],
    ['reply: str = ""', '<p>The final answer to alice, empty until the turn ends.</p>'],
    ['new_messages: list', '<p>Read the hint aloud: “a list of dictionaries with text keys and values of any type”. <code>field(default_factory=list)</code> gives each new turn its own fresh empty list. (A plain <code>= []</code> would make every turn share one list, so dataclasses forbid it.)</p>'],
    ['input_tokens: int = 0', '<p>Running totals of the model’s tokens, added to after every model call. They decide the cost.</p>'],
    ['def trace(self', '<p>A method: it reads the object’s own data through <code>self</code> and builds the dictionary that is saved as the turn’s trace. <code>cost_usd</code>, a few lines down, is a helper from another file; <a href="/learn/llm-cost/">What a call costs</a> shows it.</p>'],
    ['"tool_calls": sum(', '<p>Counts the steps whose type is <code>"tool_call"</code>: one 1 for each matching step, then <code>sum</code> adds them up. It is the list comprehension idea, without the square brackets.</p>'],
  ],
})}
${keyIdea('<p>A class is a blueprint; objects made from it hold their own data, read with a dot. Type hints are labels you read aloud. An <code>@</code> line hands what is below it to a library, and <code>@dataclass</code> writes the setup code for a class that mainly holds data.</p>')}

${checkYourself([
  {
    q: 'What does `@dataclass` above a class do?',
    options: ['Saves objects to a database', 'Checks the types when the program runs', 'Writes the setup code (`__init__`) from the listed fields', 'Makes the class private'],
    answer: 2,
    why: '<p>It generates <code>__init__</code> and a readable print-out from the type-hinted fields. It stores nothing anywhere and checks no types; hints stay labels.</p>',
  },
  {
    q: 'A method is declared `def pending(self) -> dict | None`. What may it return?',
    options: ['Only a dictionary', 'A dictionary, or `None`', 'A dictionary and `None` together', 'Nothing at all'],
    answer: 1,
    why: '<p>The bar <code>|</code> means “or”. Code that calls it must handle both cases, usually with <code>if result is None:</code>. Python will not stop it returning something else, but the hint tells you what to expect.</p>',
  },
])}

${doIt({
  task: '<p>Add a method <code>label(self)</code> to <code>Card</code> in the toy that returns text like <code>"card ending 2045"</code>, then print <code>card.label()</code>.</p>',
  hint: '<p>Indent the new <code>def</code> to the same level as <code>can_pay</code>, and use an f-string with <code>self.last4</code>.</p>',
  answer: '<pre><code># inside class Card, under can_pay:\n    def label(self) -> str:\n        return f"card ending {self.last4}"\n\n# at the end of the file:\nprint(card.label())</code></pre><p>It prints <code>card ending 2045</code>. A method always takes <code>self</code> first, and reaches the object’s data through it.</p>',
})}

${interview({
  say: `<p>“We use dataclasses for small objects that mainly hold data, like the record of one chat turn: the reply, the new messages, each step and the token totals. Type hints document every field, and a method turns the record into the trace we store. Dictionaries stay for data that arrives as JSON from outside.”</p>`,
  qa: [
    ['What is a decorator?', '<p>A function that takes another function or class and returns an improved version. <code>@name</code> above a definition applies it. Libraries use them to register or extend your code: <code>@dataclass</code>, FastAPI routes, pytest fixtures.</p>'],
    ['Are Python type hints enforced?', '<p>Not by Python. Editors and checking tools such as mypy read them, and some libraries, FastAPI among them, use them to check incoming data while the program runs.</p>'],
  ],
})}
`,
};
