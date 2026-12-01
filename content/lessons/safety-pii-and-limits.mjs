import { code, lines, terminal, keyIdea, mixUp, testerEye, checkYourself, interview } from '../../src/components.mjs';

export default {
  minutes: 11,
  lede: 'Two last guards complete the safety layer. The first keeps card numbers and secret tokens out of the conversation, in both directions. The second stops a model that keeps asking for tools. Both are small pieces of ordinary code, and both are easy to test, which is exactly why they are in code rather than left to the model.',
  youWill: 'You will be able to explain how CardVault masks card numbers with the Luhn check, why it masks the customer’s message as well as the reply, and how the tool-call limit ends a runaway turn.',
  body: `
<h2>The problem: card data in a chat</h2>
<p>A full card number is the most sensitive thing a bank holds. It can reach the chat in two ways: the customer types it (“my card is 4111…, why was it declined?”), or the model writes one in its reply. Either way it would then be stored in the database and the trace, sent to Claude, and possibly shown on screen. CardVault hides it before any of that can happen.</p>

<h2>Toy first: spotting a card number</h2>
<p>Hiding every long number would also hide order numbers and amounts. Real card numbers pass a check-digit rule called the <strong>Luhn check</strong>: double every second digit from the right (subtracting 9 if that makes it 10 or more), add everything up, and a valid number gives a total that ends in 0. A random long number fails nine times out of ten. Here is the idea in plain Python:</p>
${code({ title: 'toys/mask_cards.py', src: `
import re


def luhn_ok(digits):
    """The check-digit rule real card numbers pass."""
    total = 0
    for position, char in enumerate(reversed(digits)):
        digit = int(char)
        if position % 2 == 1:  # every second digit from the right is doubled
            digit = digit * 2
            if digit > 9:
                digit = digit - 9
        total = total + digit
    return total % 10 == 0


def mask(text):
    for number in re.findall(r"\\d[\\d ]{11,21}\\d", text):  # 13 or more digits, maybe with spaces
        digits = number.replace(" ", "")
        if luhn_ok(digits):
            text = text.replace(number, "•••• " + digits[-4:])
    return text


print(luhn_ok("4111111111111111"), luhn_ok("1234567812345678"))
print(mask("Your card is 4111 1111 1111 1111."))
print(mask("Your order number is 1234567812345678."))
` })}
${terminal([['python mask_cards.py', `True False
Your card is •••• 1111.
Your order number is 1234567812345678.`]], 'Terminal (real output)')}
${lines([
  ['enumerate(reversed(digits))', '<p><code>reversed</code> walks the digits from the right; <code>enumerate</code> gives each one a position number, 0, 1, 2…, so <code>position % 2 == 1</code> picks every second one. <code>%</code> is the remainder after division.</p>'],
  ['re.findall(r"\\d[\\d ]{11,21}\\d", text)', '<p>A <strong>regular expression</strong> (a pattern for text, from Python’s <code>re</code> module): a digit, then 11 to 21 digits or spaces, then a digit. It finds every run of digits long enough to be a card number.</p>'],
  ['"•••• " + digits[-4:]', '<p><code>[-4:]</code> takes the last four characters. The last 4 digits are not secret; the bank’s own app shows them.</p>'],
])}

<h2>The real filter</h2>
<p>CardVault’s <code>mask_card_data</code> does the same, and also hides wallet token references (<code>tok_…</code>) and login tokens, which are secrets in full:</p>
${code({ title: 'app/services/agent/safety.py', src: `
def mask_card_data(text: str) -> tuple[str, int]:
    ...
    hidden = 0

    def card(match: re.Match) -> str:
        nonlocal hidden
        digits = re.sub(r"\\D", "", match.group())
        if not luhn_ok(digits):
            return match.group()
        hidden += 1
        return f"•••• {digits[-4:]}"
    ...
    text = _JWT.sub(secret, text)
    text = _CARD_NUMBER.sub(card, text)
    text = _TOKEN_REF.sub(secret, text)
    return text, hidden
` })}
${lines([
  ['-> tuple[str, int]', '<p>Returns two values at once: the cleaned text and how many things were hidden. The caller unpacks them with <code>reply, masked = …</code>.</p>'],
  ['def card(match): … (a function inside a function)', '<p>A small helper used only here. <code>_CARD_NUMBER.sub(card, text)</code> calls it for every match and puts whatever it returns in place of the match.</p>'],
  ['nonlocal hidden', '<p>Lets the inner function add to the outer function’s <code>hidden</code> counter. Without it, <code>hidden += 1</code> would try to make a new variable.</p>'],
  ['re.sub(r"\\D", "", match.group())', '<p>Removes every non-digit (spaces or dashes), so “4111-1111-…” and “4111 1111 …” are both checked as plain digits.</p>'],
])}

<h2>Both directions</h2>
<p>The filter runs twice per message, at the two places text enters and leaves the agent:</p>
${code({ title: 'app/services/agent/api.py', src: `
    # A card number the customer typed is hidden before the model or the database sees it.
    message, _ = safety.mask_card_data(body.message)
` })}
${lines([
  ['message, _ = safety.mask_card_data(body.message)', '<p>On the way in, in the chat endpoint, before the graph runs. <code>_</code> is a Python habit for “a value I do not need”, here the count.</p>'],
])}
${code({ title: 'app/services/agent/api.py', src: `
    # The output filter: no card number or token reaches the customer, whatever the model wrote.
...
        reply, masked = safety.mask_card_data(turn.reply)
...
    trace["output_filter"] = {"masked": masked}
` })}
${lines([
  ['reply, masked = safety.mask_card_data(turn.reply)', '<p>On the way out, in <code>run_and_save</code>, after the graph has run and before the reply is stored or returned.</p>'],
  ['trace["output_filter"] = {"masked": masked}', '<p>The trace records how many items were hidden in the reply, so a test can see the filter work.</p>'],
])}
<p>Real output, with the fake model scripted to write a card number, a token and an order number, and alice typing a card number with dashes:</p>
${code({ title: 'The reply and the trace (real output, local CardVault)', lang: 'json', src: `
{
  "user_message": "My card is •••• 4444, what is my number?",
  "reply": "Card •••• 1111, token [hidden], order 1234567812345678.",
  "output_filter": { "masked": 2 }
}
` })}
<p>Two items hidden in the reply (the card and the token); the order number fails the Luhn check and stays readable. The customer’s own number never reached Claude.</p>
${mixUp('<p>“Masking the reply is enough.” It is not: a number the customer types would still be sent to Claude, kept in the checkpoints and written to the trace. Masking on the way in means the number is never stored or sent anywhere. The cost is that the model only sees the last four digits, which is all it needs.</p>')}

<h2>The other limit: at most 8 tool calls</h2>
<p>A confused model can ask for tools forever, and every round is a paid model call. The graph counts tool calls in the turn; the 9th gets an error result instead of running, and the turn ends with a fixed reply. Real output, with the fake model scripted to ask for 11 tools in a row:</p>
${code({ title: 'The reply and the end of the trace (real output)', lang: 'json', src: `
{ "reply": "Sorry, I could not finish looking that up. Please try a simpler question." }

{
  "tool_calls": 9,
  "last": [
    { "name": "get_wallet_status", "result": "4 cards", … },
    { "name": "get_wallet_status", "result": "error TOOL_LIMIT_REACHED", "latency_ms": 0 }
  ]
}
` })}
<p>Eight calls ran, the ninth was refused (it took 0 ms because it never reached the bank), and the scripted “Finished.” was never used.</p>
${keyIdea('<p>Card numbers are recognised by the Luhn check and replaced by their last four digits, in the customer’s message before anything sees it and in the reply before the customer does. A cap of 8 tool calls per message turns a runaway model into a short, polite failure. Both are plain code with exact, repeatable results.</p>')}

${testerEye('<p>Both guards are ideal deterministic tests. For masking: numbers with spaces, dashes, at the start and end of a sentence, a long number that fails Luhn, and a token. For the limit: exactly 8 tools (allowed) and 9 (refused), the classic boundary pair. CardVault’s smoke tests already check the masking cases above on every run.</p>')}

${checkYourself([
  {
    q: 'The model writes “Your order 1234567812345678 has shipped.” What does the customer see?',
    options: ['“Your order •••• 5678 has shipped.”', 'The sentence unchanged', '“Your order [hidden] has shipped.”', 'An error'],
    answer: 1,
    why: '<p>1234567812345678 fails the Luhn check, so it is not treated as a card number and stays readable. That is the point of the check.</p>',
  },
  {
    q: 'Why does CardVault mask the customer’s message, not just the reply?',
    options: ['To save tokens', 'So a typed card number is never sent to Claude or stored in the database and trace', 'Because the reply filter is slow', 'It does not; only the reply is masked'],
    answer: 1,
    why: '<p>Masking on the way in means the full number never leaves the endpoint: not to the model, not to checkpoints, not to the trace.</p>',
  },
  {
    q: 'A model asks for 9 tools in one turn. How many reach the bank?',
    options: ['9', '8', '0', '1'],
    answer: 1,
    why: '<p>The limit is 8. The 9th gets a <code>TOOL_LIMIT_REACHED</code> result without calling the bank, and the turn ends with the fixed reply.</p>',
  },
])}

${interview({
  say: `<p>“We filter card data in both directions. Incoming messages are masked before the model, the checkpointer or the trace see them, and replies are masked before they’re stored or returned. We detect card numbers with the Luhn check so order numbers stay readable, show only the last four digits, and hide tokens entirely. Separately, a turn can make at most 8 tool calls; the next one returns an error and the user gets a fixed message, which bounds cost and latency.”</p>`,
  qa: [
    ['How do you tell a card number from any other long number?', '<p>With the Luhn check digit algorithm, which every real card number passes and most random numbers fail. Combined with a length range of 13 to 19 digits, it masks cards without hiding order or reference numbers.</p>'],
    ['Why cap tool calls per turn?', '<p>Each tool round means another paid model call and more latency. A model stuck in a loop, for example retrying a failing tool, would otherwise run indefinitely. The cap turns that into a bounded, testable failure with a clear message.</p>'],
  ],
})}
`,
};
