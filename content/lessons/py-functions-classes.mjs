import { code, keyIdea, mixUp, checkYourself, interview, lines } from '../../src/components.mjs';

export default {
  minutes: 11,
  lede: 'The previous lesson covered data. This one covers the four pieces of Python that make agent code look “advanced” at first sight: functions kept in a dictionary, type hints, classes, and decorators (the lines that start with @). Each one is simple on its own, and each appears in CardVault’s agent.',
  youWill: 'You will be able to read a dictionary of functions, type hints such as dict | None, a class and a dataclass, and a decorator, and say what each is for.',
  body: `
<h2>Functions are values too</h2>
<p>In Python a function is a value, like a number or a string. You can put it in a dictionary and look it up by name. This is exactly how an agent runs the tool the model asked for: the model sends a tool <em>name</em> as text, and the code finds the function with that name.</p>
${code({ title: 'Example · a dictionary of functions', src: `
def get_balance(args):
    return 1250

def list_cards(args):
    return ["4417", "2045"]

TOOLS = {"get_balance": get_balance, "list_cards": list_cards}

name = "list_cards"     # in an agent, this name comes from the model
tool = TOOLS[name]
print(tool({}))
print(get_balance)
` })}
${code({ title: 'Output', lang: 'text', src: `
['4417', '2045']
<function get_balance at 0x7fb9166eb1a0>
` })}
${lines([
  ['TOOLS = {"get_balance": get_balance, …}', '<p>No brackets after <code>get_balance</code>: the function itself goes into the dictionary, not its result. Writing the name in capitals is a Python habit for values that never change.</p>'],
  ['tool = TOOLS[name]', '<p>Looks the function up by its name. <code>tool</code> now <em>is</em> <code>list_cards</code>.</p>'],
  ['tool({})', '<p>The brackets call it, here with an empty dictionary of arguments.</p>'],
  ['print(get_balance)', '<p>Printing a function without calling it shows what it is, not a result. (The number is its place in memory and differs each run.)</p>'],
])}

<h2>Type hints: labels for humans and tools</h2>
<p>A <strong>type hint</strong> says what kind of value a variable or function expects. Python does not enforce them when the program runs; they are documentation that editors and checkers read. You will see them on almost every line of CardVault’s code, so it helps to read them aloud.</p>
${code({ title: 'Example · type hints', src: `
def total(amounts: list[int]) -> int:
    return sum(amounts)

def find_card(last4: str) -> dict | None:
    return None

print(total([1500, 1999]))
print(find_card("0000"))
` })}
${code({ title: 'Output', lang: 'text', src: `
3499
None
` })}
${lines([
  ['amounts: list[int]', '<p>Read as “<code>amounts</code> is a list of whole numbers”.</p>'],
  ['-> int', '<p>The arrow says what the function returns: a whole number.</p>'],
  ['-> dict | None', '<p>The bar means “or”: it returns a dictionary, <em>or</em> <code>None</code> when there is nothing to return. You saw this in <code>pending: dict | None</code>, “an action waiting for Confirm, or nothing”.</p>'],
])}
${mixUp('<p>Type hints do not check anything at run time. <code>total(["a", "b"])</code> still runs (and fails inside <code>sum</code>). Libraries such as FastAPI and pydantic do read the hints and check incoming data, which is why the same hints look so important in a web service.</p>')}

<h2>Classes: a blueprint for objects</h2>
<p>A <strong>class</strong> is a blueprint. Each <strong>object</strong> made from it has its own data (<em>attributes</em>) and shares the class’s functions (<em>methods</em>). Where a dictionary uses <code>card["last4"]</code>, an object uses <code>card.last4</code>.</p>
${code({ title: 'Example · a class', src: `
class Card:
    def __init__(self, last4, product):
        self.last4 = last4
        self.product = product

    def label(self):
        return f"{self.product} ending {self.last4}"

card = Card("4417", "CREDIT")
print(card.last4)
print(card.label())
` })}
${code({ title: 'Output', lang: 'text', src: `
4417
CREDIT ending 4417
` })}
${lines([
  ['class Card:', '<p>Defines the blueprint. Class names start with a capital letter.</p>'],
  ['def __init__(self, last4, product):', '<p>The setup function that runs when you make a new object. <code>self</code> is the object being built; Python passes it in automatically.</p>'],
  ['self.last4 = last4', '<p>Stores the value on the object, so it can be read later as <code>card.last4</code>.</p>'],
  ['def label(self):', '<p>A <strong>method</strong>: a function that belongs to the class and can read the object’s data through <code>self</code>.</p>'],
  ['card = Card("4417", "CREDIT")', '<p>Calling the class like a function makes a new object; the values go to <code>__init__</code>.</p>'],
])}

<h2>Decorators: the lines that start with @</h2>
<p>A <strong>decorator</strong> is a function that takes your function (or class) and gives back an improved version. The <code>@</code> line above a definition applies it. Here is a home-made one, so there is no magic:</p>
${code({ title: 'Example · a decorator', src: `
def shout(func):
    def wrapper():
        return func().upper()
    return wrapper

@shout
def greet():
    return "hello alice"

print(greet())
` })}
${code({ title: 'Output', lang: 'text', src: `
HELLO ALICE
` })}
<p><code>@shout</code> means “replace <code>greet</code> with <code>shout(greet)</code>”. Calling <code>greet()</code> now calls the wrapper, which calls the original and changes its result. You rarely write decorators, but you read library ones all the time. Two you will meet:</p>
${code({ title: 'Example · a dataclass', src: `
from dataclasses import dataclass

@dataclass
class Context:
    model: str
    token: str

ctx = Context(model="claude-haiku-5-5", token="eyJ...")
print(ctx.model)
print(ctx)
` })}
${code({ title: 'Output', lang: 'text', src: `
claude-haiku-5-5
Context(model='claude-haiku-5-5', token='eyJ...')
` })}
<p><code>@dataclass</code> writes the <code>__init__</code> for you from the type-hinted lines, and a readable print-out. CardVault’s LangGraph code uses exactly this shape for its <code>Context</code>. The other decorator you will meet is FastAPI’s <code>@router.post(…)</code> in <code>api.py</code>, which means “call the function below when a POST request arrives at this path” (here, <code>/v1/chat</code>).</p>
${keyIdea('<p>Four ideas unlock most agent code: functions can be stored and looked up by name; type hints are labels you read aloud; a class is a blueprint whose objects hold data and methods; an <code>@</code> line hands the function below it to a library that adds behaviour.</p>')}

${checkYourself([
  {
    q: '`TOOLS = {"get_balance": get_balance}`. The model asks for the tool `"get_balance"` with arguments `args`. Which line runs it?',
    options: ['`TOOLS["get_balance"]`', '`TOOLS["get_balance"](args)`', '`get_balance`', '`TOOLS(args)`'],
    answer: 1,
    why: '<p>The first part looks the function up by name; the brackets with <code>args</code> call it. Without the call brackets you only have the function, not its result.</p>',
  },
  {
    q: 'A function is declared `def pending_action(...) -> dict | None`. What may it return?',
    options: ['Only a dictionary', 'A dictionary or nothing (`None`)', 'A dictionary and `None` together', 'Anything, the hint means nothing'],
    answer: 1,
    why: '<p>The bar means “or”. Callers must handle both: CardVault checks <code>if pending is None</code> before reading it. The hint is not enforced at run time, but it tells you what to expect.</p>',
  },
  {
    q: 'What does `@dataclass` above a class do?',
    options: ['Saves the class to a database', 'Checks the types when the program runs', 'Writes the setup code (`__init__`) from the listed fields', 'Makes the class private'],
    answer: 2,
    why: '<p>It generates <code>__init__</code> and a readable print-out from the type-hinted fields, so you can write <code>Context(model=…, token=…)</code>. It does not check types or store anything.</p>',
  },
])}

${interview({
  say: `<p>“Our agent keeps its tools in a dictionary from name to function, so when the model asks for a tool by name we look it up and call it, and an unknown name is just a missing key we can reject. We use type hints throughout, dataclasses for small value objects like the per-request context, and FastAPI’s decorators to map HTTP routes to functions.”</p>`,
  qa: [
    ['What is a decorator?', '<p>A function that takes another function and returns a new one with extra behaviour. <code>@name</code> above a definition applies it. Frameworks use them to register functions, for example FastAPI routes or pytest fixtures.</p>'],
    ['Are Python type hints enforced?', '<p>Not by Python itself. They are checked by tools like mypy or your editor, and some libraries (FastAPI, pydantic) read them to validate data at run time.</p>'],
  ],
})}
`,
};
