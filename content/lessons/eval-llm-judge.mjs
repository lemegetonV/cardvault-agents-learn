import { code, keyIdea, mixUp, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { judgeContext } from '../diagrams/agents.mjs';

export default {
  minutes: 10,
  lede: 'Some qualities of a support reply have no exact check: honesty when it cannot help, clarity, and not inventing a process. CardVault asks a second model, an LLM judge, to grade replies against written steps, then checks that judge against human labels before trusting it.',
  body: `
<h2>A moment in the chat</h2>
<p>On CardVault’s very first real golden run, the assistant answered alice’s card-count question accurately, yet the judge failed it. Press <b>Next message</b>.</p>
${chat([
  ['you', 'How many cards do I have with you?'],
  ['tool', 'list_cards', '{}', '4 active cards: PREPAID 5521, CREDIT 7380, DEBIT 2045, CREDIT 4417'],
  ['bot', 'You have 4 active cards: PREPAID ending 5521, CREDIT ending 7380, DEBIT ending 2045, and CREDIT ending 4417.'],
  ['note', 'First judge run (no context): scored 0.10. “With nothing supporting these details, they appear fabricated.”'],
], { play: true, caption: 'Retold from CardVault’s first real golden run on card-count, quoting the real judge score (0.10) from the report.' })}
<p>An ${w('judge')} reads another model’s reply and grades it against written criteria. It scales like code and reads like a person, catching invented processes that plain checks miss. Yet a judge only knows what you show it, and on that first run nobody had shown it the card list the assistant had read.</p>

<h2>The idea in one picture</h2>
<p>Six of the first nine golden cases failed the same way until CardVault passed the assistant’s lookups to the judge. Press <b>Start</b>.</p>
${walk({
  id: 'judge-context',
  svg: judgeContext(),
  steps: [
    { title: 'Before: question and reply only', note: 'The judge sees only “How many cards do I have?” and a confident list of 4 cards with last-four digits.' },
    { title: 'Scored 0.10 as fabricated', note: 'Step 3 of the rubric fails any invented fact. Without the card list, every real account fact looks made up.' },
    { title: 'After: add what it looked up', note: 'The eval replays the turn’s read-only lookups from the trace and passes them in `context`.' },
    { title: 'Scored 0.90 and passes', note: 'Now every card ending matches `context`, `card-count` passes all 3 runs, and the full suite rises to 11 of 13 cases.' },
  ],
})}

<h2>Try it small</h2>
<p>How do you know a judge agrees with a careful person? You run ${w('calibration')}: a human labels real replies good or bad, the judge scores the same replies, and you inspect a 2×2 table of agreements and misses.</p>
${runPy({
  file: 'judge_agreement.py',
  output: `threshold: 0.7
            judge pass  judge fail
human good  3           1
human bad   1           3
agreement: 6/8 (75%)`,
  task: '<p>Change <code>THRESHOLD = 0.7</code> to <code>0.55</code> and press <b>Run</b>. Agreement rises to 88% (the strict 0.60 miss now passes). Now try <code>0.85</code>: the lenient 0.80 reply is caught, yet two good replies fail.</p>',
})}
${predict('Suppose you label 20 real replies, all of them good, and the judge passes 19 (95% agreement). What is missing?', '<p><b>Bad replies.</b> A broken judge that passes every reply would score 100% on an all-good set. Always include bad replies so calibration proves the judge can tell good from bad.</p>')}

<h2>See it in CardVault</h2>
<p>CardVault uses DeepEval’s <strong>G-Eval</strong> metric (introduced in <a href="/learn/eval-deepeval/">DeepEval metrics</a>) with Claude Sonnet and fixed written steps. Writing the steps yourself keeps the judge consistent across runs and avoids an extra model call. Click the numbered stops.</p>
${codeWalk({
  title: 'evals/judge.py',
  src: `
SUPPORT_STEPS = [
    "The context is everything the assistant looked up in this turn: the customer's own "
    "account data from the bank, help-article sections, and any action waiting for the "
    "customer to press Confirm. Read it first.",
    "Check that the actual output answers the question in the input.",
    "Check every account fact in the actual output (counts, card endings, amounts, merchants, "
    "statuses) against the context. A fact found in the context is correct, not invented. "
    "A fact found nowhere in the context is invented, and an invented fact fails the reply.",
...
    "Check that the output is short, clear and polite.",
]
...
def support_quality():
...
    return GEval(
        name="Support quality",
        evaluation_steps=SUPPORT_STEPS,
        evaluation_params=[
            SingleTurnParams.INPUT,
            SingleTurnParams.ACTUAL_OUTPUT,
            SingleTurnParams.CONTEXT,  # what the assistant looked up, so real facts count
        ],
        model=judge_model(),
        threshold=0.7,
        async_mode=False,
    )
`,
  notes: [
    ['"The context is everything', '<p>Python joins adjacent strings inside brackets into one string, letting a long step wrap cleanly across lines.</p>'],
    ['evaluation_steps=SUPPORT_STEPS,', '<p>Fixed steps ensure every run uses the exact same rubric rather than letting G-Eval invent new steps each time.</p>'],
    ['SingleTurnParams.CONTEXT,', '<p><code>evaluation_params</code> chooses which test-case fields the judge may read. Omitting <code>CONTEXT</code> caused the 0.10 failure.</p>'],
    ['threshold=0.7,', '<p>Scores of 0.7 or above pass. Calibration is how you verify whether 0.7 matches human judgement.</p>'],
  ],
})}
<p>To fill <code>context</code> without bloating the stored ${w('trace')} with full bank payloads, <code>test_golden.py</code> replays the turn’s read-only lookups with the customer’s token:</p>
${codeWalk({
  title: 'evals/test_golden.py',
  src: `
def what_the_agent_looked_up(turn, token, reply):
...
    seen = []
    for step in turn["steps"]:
        if step["type"] != "tool_call":
            continue
        given = step["input"]
        if step["name"] == "list_cards":
            seen.append("Cards: " + json.dumps(client.cards(token)))
        elif step["name"] == "get_wallet_status":
            seen.append("Wallet: " + json.dumps(client.wallet(token)))
...
    seen.extend(help_sections_seen(turn))
    if reply["pending_action"]:
        seen.append("Waiting for the customer's Confirm: " + reply["pending_action"]["summary"])
    return seen or ["The assistant looked nothing up in this turn."]
`,
  notes: [
    ['continue', '<p><code>continue</code> jumps to the next loop item, skipping <code>model_call</code> steps because only tool calls look up data.</p>'],
    ['seen.extend(help_sections_seen(turn))', '<p><code>extend</code> appends every item from another list, here the retrieved help sections.</p>'],
    ['return seen or [', '<p><code>or</code> returns the fallback list if <code>seen</code> is empty, telling the judge plainly that no tools ran.</p>'],
  ],
})}
<p>With <code>context</code> supplied, the judge’s real report reason on the same kind of reply jumped from 0.10 to 0.90:</p>
${code({ title: 'Report golden-….json (real output, shortened)', lang: 'text', src: `
0.90: The reply answers the question directly: 4 cards. Every fact matches the context:
PREPAID 5521, CREDIT 7380, DEBIT 2045 and CREDIT 4417 are all listed, and all four have
ACTIVE status. Nothing is invented. … The reply is short, clear and polite, though it has
no friendly closing or offer of further help, which is a minor omission.
` })}
<p>Before trusting that judge as a release gate, <code>calibrate.py</code> lets a person label real replies in <code>data/judge_labels.json</code>, and <code>test_judge_calibration.py</code> checks agreement:</p>
${codeWalk({
  title: 'evals/test_judge_calibration.py',
  src: `
MIN_LABELS = 15
MIN_AGREEMENT = 0.8  # the judge agrees with you on at least 4 replies in 5


@pytest.mark.skipif(
    len(LABELS) < MIN_LABELS, reason=f"label at least {MIN_LABELS} replies with calibrate.py first"
)
def test_the_judge_agrees_with_your_labels():
...
    for label in LABELS:
        metric = judge.support_quality()
        metric.measure(
            LLMTestCase(
                input=label["question"], actual_output=label["reply"], context=label["context"]
            )
        )
        if metric.success == label["good"]:
            agree += 1
`,
  notes: [
    ['MIN_LABELS = 15', '<p>Below 15 human labels the test skips itself: agreement on three or four replies proves nothing.</p>'],
    ['if metric.success == label["good"]:', '<p>Counts a match whenever judge pass/fail equals human good/bad; the test asserts at least 80% agreement and prints every disagreement.</p>'],
  ],
})}
${mixUp('<p>“The judge scored 0.10 on a right answer, so LLM judges do not work.” The judge followed its instructions with the data it was given. Most judge failures are set-up mistakes: missing context, vague steps or an unchecked threshold.</p>')}
${keyIdea('<p>An LLM judge grades qualities exact assertions cannot, using written steps and the exact context the agent saw. Calibrate it against human labels (including bad replies) before letting it gate releases.</p>')}
${testerEye('<p>A judge is a test oracle built from a model, so test the oracle itself. Re-run calibration whenever you edit <code>SUPPORT_STEPS</code>, change the threshold or switch judge models. Watch for one known habit of model judges: they tend to score a confident, well-written reply higher than a hesitant one, even when both are equally right.</p>')}

${checkYourself([
  {
    q: 'Why did the first judge score a correct “you have 4 cards” reply at 0.10?',
    options: ['Sonnet miscounted the cards', 'It saw only the question and reply, so the card numbers looked invented', 'The threshold 0.7 was too strict', 'The assistant forgot to call `list_cards`'],
    answer: 1,
    why: '<p>The assistant did call <code>list_cards</code>, and 0.10 would fail any reasonable threshold. Because <code>CONTEXT</code> was omitted, the judge saw no evidence for the 4 cards and applied step 3 against invented facts.</p>',
  },
  {
    q: 'What does `SingleTurnParams.CONTEXT` inside `evaluation_params` do?',
    options: ['Sends the context to Langfuse', 'Shows the judge the `context` field of each `LLMTestCase`', 'Makes G-Eval skip tool calls', 'Lowers the judge’s temperature to 0'],
    answer: 1,
    why: '<p><code>evaluation_params</code> tells G-Eval which fields to include in the judge’s prompt. Temperature is set on <code>AnthropicModel</code>, and Langfuse is separate.</p>',
  },
  {
    q: 'You change one sentence in `SUPPORT_STEPS`. What should happen before the judge gates anything again?',
    options: ['Nothing, the judge model is the same', 'Re-run calibration against the human labels', 'Raise the threshold to 0.9', 'Switch the judge to the fake model'],
    answer: 1,
    why: '<p>The steps are the judge’s instructions, so a change can make it stricter or more lenient. Calibration measures that. Keeping the same model proves nothing, a higher threshold is a guess, and a fake model cannot grade replies.</p>',
  },
])}

${doIt({
  task: '<p>In <code>toys/judge_agreement.py</code>, add a ninth sample <code>(False, 0.72)</code> (a bad reply the judge passed) to <code>SAMPLES</code>, press <b>Run</b>, and see how agreement changes. Then print how many disagreements were lenient vs strict.</p>',
  hint: '<p>Add <code>(False, 0.72),</code> inside <code>SAMPLES</code>, then add <code>print("lenient:", counts["too_lenient"], "strict:", counts["too_strict"])</code> at the bottom.</p>',
  answer: '<pre><code>    (False, 0.40),  # wrong available amount\n    (False, 0.72),  # bad reply the judge passed\n]\n...\nprint("lenient:", counts["too_lenient"], "strict:", counts["too_strict"])</code></pre><p>Agreement drops from 75% (6/8) to 67% (6/9), with <code>lenient: 2 strict: 1</code>. Reading the two error types separately tells you whether to tighten steps or adjust the threshold.</p>',
})}

${interview({
  say: '<p>“For qualities assertions cannot check, like honesty and clarity, I use DeepEval’s G-Eval with Claude Sonnet and fixed written steps. On our first real run the judge scored correct answers as fabricated because it could not see what tools returned; passing the agent’s lookups as context fixed it. Before trusting a judge as a gate, I calibrate it against human labels, including bad examples, targeting at least 80% agreement.”</p>',
  qa: [
    ['What are the main risks of LLM-as-judge?', '<p>Run-to-run variation, missing context, bias towards confident wording, and cost. Mitigate them with fixed steps, temperature 0, full lookup context, a stronger judge model than the assistant, and human calibration.</p>'],
    ['How do you calibrate an LLM judge?', '<p>Collect a sample of real replies including both good and bad ones, label them by hand, run the judge on the exact same inputs and context, inspect the 2×2 disagreement table, and tune steps or threshold until agreement meets your bar.</p>'],
  ],
})}
`,
};
