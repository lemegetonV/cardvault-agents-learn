import { code, keyIdea, mixUp, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { maskBothWays } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'Two last guards complete the safety layer. The first keeps card numbers and secret tokens out of the conversation, in both directions. The second stops a model that keeps asking for tools. Both are small pieces of ordinary code with exact results, which is why they are in code and not left to the model.',
  body: `
<h2>A moment in the chat</h2>
${chat([
  ['you', 'My card number is 4111 1111 1111 1111, why was it declined?'],
  ['note', 'What CardVault stores and sends to Claude: “My card number is •••• 1111, why was it declined?”'],
], { play: true, caption: 'Real behaviour on a local CardVault: the stored message never contains the full number.' })}
<p>A full card number is the most sensitive thing a bank holds. Customers type them into chats all the time. Without a guard, that number would be sent to Claude, saved in the database and written to the ${w('trace')}. And a model can also write one in a reply. CardVault hides it at both doors.</p>

<h2>The idea in one picture</h2>
${walk({
  id: 'mask-both-ways',
  svg: maskBothWays(),
  steps: [
    { title: 'On the way in', note: 'A card number alice types is masked first, so Claude, the database and the trace only ever see **•••• 1111**.' },
    { title: 'On the way out', note: 'The reply is masked again before alice reads it, whatever the model wrote.' },
    { title: 'A limit on tools', note: 'Tool calls 1 to 8 run. The 9th is refused and the turn ends with a polite stop.' },
  ],
})}

<h2>Try it small</h2>
<p>Hiding every long number would also hide order numbers. Real card numbers pass a check-digit rule called the <strong>Luhn check</strong>: double every second digit from the right (subtract 9 if that gives 10 or more), add everything up, and a real card number gives a total ending in 0. Most random long numbers fail it.</p>
<p>Two new pieces of Python here. A <strong>regular expression</strong> is a pattern for finding text, from the <code>re</code> module: <code>\\d</code> means a digit and <code>{11,21}</code> means “11 to 21 of the thing before”. And <code>digits[-4:]</code> takes the last four characters.</p>
${runPy({
  file: 'mask_cards.py',
  output: `True False
Your card is •••• 1111.
Your order number is 1234567812345678.`,
  task: '<p>Add <code>print(mask("Card 4111-1111-1111-1111 please"))</code> and run. It is <em>not</em> masked, because the toy’s pattern only allows spaces. The real filter below removes every non-digit first, so dashes are caught too.</p>',
})}
${predict('The model writes “Your order 1234567812345678 has shipped.” What does alice see?', '<p>The sentence unchanged. 1234567812345678 fails the Luhn check, so it is not a card number and stays readable. That is the point of the check.</p>')}

<h2>See it in CardVault</h2>
${codeWalk({
  title: 'app/services/agent/safety.py',
  src: `
def luhn_ok(digits: str) -> bool:
    """The check-digit rule every real card number passes (the Luhn algorithm)."""
    total = 0
    for position, char in enumerate(reversed(digits)):
        digit = int(char)
        if position % 2 == 1:  # every second digit from the right is doubled
            digit *= 2
            if digit > 9:
                digit -= 9
        total += digit
    return total % 10 == 0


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
`,
  notes: [
    ['for position, char in enumerate(reversed(digits)):', '<p><code>reversed</code> walks the digits from the right; <code>enumerate</code> numbers them 0, 1, 2…, so <code>position % 2 == 1</code> picks every second one. <code>%</code> is the remainder after division.</p>'],
    ['digit *= 2', '<p>Short for <code>digit = digit * 2</code>. Likewise <code>-=</code> and <code>+=</code> below.</p>'],
    ['def mask_card_data(text: str) -> tuple[str, int]:', '<p>Returns two values: the cleaned text and how many things were hidden. The caller unpacks them, for example <code>reply, masked = mask_card_data(...)</code>.</p>'],
    ['def card(match: re.Match) -> str:', '<p>A small function inside a function. <code>_CARD_NUMBER.sub(card, text)</code> calls it for every match and puts whatever it returns in place of the match.</p>'],
    ['nonlocal hidden', '<p>Lets the inner function add to the outer function’s counter. Without it, <code>hidden += 1</code> would fail.</p>'],
    ['digits = re.sub(r"\\D", "", match.group())', '<p><code>\\D</code> means “not a digit”. Removing them all means spaces and dashes are both handled.</p>'],
    ['text = _JWT.sub(secret, text)', '<p>Login tokens and wallet token references (<code>tok_…</code>) are secret in full, so they become <code>[hidden]</code> instead of keeping four characters.</p>'],
  ],
})}
<p>The filter runs at both doors of the chat endpoint. Real output, with the fake model scripted to write a card number, a token and an order number, and alice typing a card number with dashes:</p>
${code({ title: 'The stored message, the reply and the trace (real output, local CardVault)', lang: 'json', src: `
{
  "user_message": "My card is •••• 4444, what is my number?",
  "reply": "Card •••• 1111, token [hidden], order 1234567812345678.",
  "output_filter": { "masked": 2 }
}
` })}
${mixUp('<p>“Masking the reply is enough.” It is not. A number the customer types would still be sent to Claude, kept in the saved conversation and written to the trace. Masking on the way in means it is never stored or sent. The model only sees the last four digits, which is all it needs.</p>')}

<h2>The other guard: at most 8 tool calls</h2>
<p>A confused model can ask for tools forever, and every round is a paid model call. The graph counts tool calls in the turn; the 9th gets an error instead of running, and the turn ends with a fixed reply. Real output, with the fake model scripted to ask for 11 tools in a row:</p>
${code({ title: 'The reply and the end of the trace (real output, shortened)', lang: 'json', src: `
{ "reply": "Sorry, I could not finish looking that up. Please try a simpler question." }

{
  "tool_calls": 9,
  "last": { "name": "get_wallet_status", "result": "error TOOL_LIMIT_REACHED", "latency_ms": 0 }
}
` })}
<p>Eight calls ran. The ninth took 0 ms because it never reached the bank.</p>

${keyIdea('<p>Card numbers are found with the Luhn check and replaced by their last four digits, in the customer’s message before anything sees it and in the reply before the customer does. A cap of 8 tool calls per message turns a runaway model into a short, polite failure.</p>')}
${testerEye('<p>Both guards are ideal deterministic tests. For masking: numbers with spaces, with dashes, at the start and end of a sentence, a long number that fails Luhn, and a token. For the limit: exactly 8 tool calls (allowed) and 9 (refused), the classic boundary pair.</p>')}

${checkYourself([
  {
    q: 'Why does CardVault mask the customer’s message, and not only the reply?',
    options: ['To save tokens', 'So the full number is never sent to Claude, stored or traced', 'Because the reply cannot be masked', 'To make the model faster'],
    answer: 1,
    why: '<p>Masking only the reply would still leave the number in the model’s input, the database and the trace. Saving tokens and speed are not the reason; the reply is masked too.</p>',
  },
  {
    q: 'A model asks for its 9th tool in one message. What happens?',
    options: ['It runs, slower', 'It gets TOOL_LIMIT_REACHED and the turn ends with a polite reply', 'The conversation is deleted', 'alice must press Confirm'],
    answer: 1,
    why: '<p>The limit is a hard cap in code. The 9th call never reaches the bank, and alice gets a fixed reply asking for a simpler question. Confirm is for actions, not for the limit.</p>',
  },
])}

${doIt({
  task: '<p>Make the toy catch dashes too. Change the pattern to allow <code>-</code> as well as spaces, and remove both before the Luhn check. Then <code>mask("Card 4111-1111-1111-1111 please")</code> should print <code>Card •••• 1111 please</code>.</p>',
  hint: '<p>Inside <code>[ ]</code> you can list more characters: <code>[\\d -]</code>. Then remove dashes with another <code>.replace("-", "")</code>.</p>',
  answer: '<pre><code>    for number in re.findall(r"\\d[\\d -]{11,21}\\d", text):\n        digits = number.replace(" ", "").replace("-", "")</code></pre><p>The real filter does this more generally with <code>re.sub(r"\\D", "", ...)</code>, which removes every non-digit.</p>',
})}

${interview({
  say: `<p>“We never let a full card number into the conversation. A filter recognises card numbers with the Luhn check and replaces them with the last four digits, on the customer’s message before the model, database or trace see it, and on the reply before the customer sees it. Tokens are hidden completely. Separately, a message gets at most 8 tool calls, so a looping model ends with a polite failure instead of an unbounded bill.”</p>`,
  qa: [
    ['Why use the Luhn check instead of masking every long number?', '<p>Order numbers, reference numbers and amounts would be hidden too, making replies useless. Luhn picks out real card numbers and leaves most other numbers readable.</p>'],
    ['How would you test the tool limit?', '<p>Script the fake model to ask for tools repeatedly, then assert that exactly 8 ran, the 9th returned TOOL_LIMIT_REACHED, and the reply is the fixed fallback. Also test 8 calls succeeding, the boundary.</p>'],
  ],
})}
`,
};
