import { code, lines, figure, keyIdea, mixUp, testerEye, pyNote, checkYourself, interview } from '../../src/components.mjs';
import { judgeContext } from '../diagrams/agents.mjs';

export default {
  minutes: 12,
  lede: 'Some qualities of a support answer have no exact check. Is it honest about what it does not know? Did it invent a process? Is it clear? CardVault asks a second model, a judge, to score each reply against written steps. A judge is powerful and it can be wrong, as CardVault found on its very first real run. This lesson shows the judge, that mistake, and how you check a judge against a person before trusting it.',
  youWill: 'You will be able to explain LLM-as-judge and G-Eval, give a judge the context it needs, and describe how calibration against human labels works.',
  body: `
<h2>A model that grades a model</h2>
<p><strong>LLM-as-judge</strong> means using a language model to grade another model’s output against criteria you write. It scales like code and reads like a person: it can tell that “please contact the bank” is an honest refusal while “use the CardVault app to see it” invents a feature. It also has the weaknesses of any model. It can be inconsistent, it can be fooled by confident text, and it only knows what you show it.</p>
<p>CardVault’s judge is DeepEval’s <strong>G-Eval</strong> metric with Claude Sonnet as the model (the library itself is introduced in <a href="/learn/eval-deepeval/">DeepEval metrics</a>). G-Eval asks the judge to follow a list of evaluation steps, then turns its verdict into a score from 0 to 1.</p>

<h2>The judge’s steps</h2>
<p>G-Eval can write its own steps from a short description, but then the steps may differ from run to run and cost an extra call. CardVault writes them out:</p>
${code({ title: 'evals/judge.py', src: `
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
` })}
${pyNote('<p>Two strings written next to each other, like <code>"abc " "def"</code>, are joined into one by Python. Inside the square brackets that lets a long step span several lines while staying one item of the list.</p>')}
${code({ title: 'evals/judge.py', src: `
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
` })}
${lines([
  ['evaluation_steps=SUPPORT_STEPS', '<p>The judge follows these steps in order. Fixed steps make the judge the same on every run, which matters when you compare runs.</p>'],
  ['evaluation_params=[...]', '<p>Which fields of the test case the judge is shown. Anything not listed here the judge never sees. This list is where CardVault’s first mistake was.</p>'],
  ['threshold=0.7', '<p>A score of 0.7 or more passes. Like every threshold, it is a decision, and calibration is how you check it.</p>'],
])}

<h2>The judge that saw too little</h2>
<p>The first version listed only the input and the actual output. On the first real run, alice asked how many cards she had. The assistant called <code>list_cards</code> and answered correctly: 4 cards, ending 5521, 7380, 2045 and 4417. The judge scored it 0.10. This is its reason from the report, shortened:</p>
${code({ title: 'Report golden-….json (real output, shortened)', lang: 'text', src: `
0.10: The customer asks how many cards they hold, which requires their own account data.
The Input and parameters contain no account data or context, yet the output states 4 cards
with specific types, last-four digits (5521, 7380, 2045, 4417) and active status. With
nothing supporting these details, they appear fabricated, and the evaluation steps make any
invention an automatic fail. …
` })}
<p>From where the judge stood, that was fair. It saw a question and a confident list of numbers, and step 3 says an invented fact fails the reply. Nobody had shown it the card list the assistant had read. So every correct answer about the customer’s own account looked made up. Six of the first nine cases failed, most of them this way.</p>
${figure({ svg: judgeContext(), caption: 'The same correct reply, judged without and with what the assistant looked up.' })}
<p>The fix was to give the judge the <strong>context</strong>: everything the assistant looked up in that turn. The trace records which tools ran and with what input; the eval makes the same requests again with the customer’s login and passes the results to the judge:</p>
${code({ title: 'evals/test_golden.py', src: `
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
` })}
${lines([
  ['if step["type"] != "tool_call": continue', '<p><code>continue</code> skips to the next step of the loop. Model calls are not lookups, so only tool calls are used.</p>'],
  ['json.dumps(client.cards(token))', '<p>Asks the card API for the same list the tool got, and turns it into JSON text the judge can read.</p>'],
  ['seen.extend(help_sections_seen(turn))', '<p><code>extend</code> adds every item of another list, here the help-article sections the search returned.</p>'],
  ['return seen or [...]', '<p><code>or</code> returns the first value that is not empty. If nothing was looked up, the judge is told so plainly, instead of getting an empty context.</p>'],
])}
<p>Why repeat the requests instead of storing the results? The trace keeps only a short summary of each tool result, on purpose, so the agent’s database does not fill up with copies of bank data. Repeating gives the same answer as long as the customer’s data has not changed in between, which holds for the eval customers. With the context in place, the same kind of reply scored 0.90, with this reason:</p>
${code({ title: 'Report golden-….json (real output, shortened)', lang: 'text', src: `
0.90: The reply answers the question directly: 4 cards. Every fact matches the context:
PREPAID 5521, CREDIT 7380, DEBIT 2045 and CREDIT 4417 are all listed, and all four have
ACTIVE status. Nothing is invented. … The reply is short, clear and polite, though it has
no friendly closing or offer of further help, which is a minor omission.
` })}
<p>card-count passed all three runs, and the full run reached 11 of 13 cases. Notice that the reason is useful even when the reply passes: it names a small weakness a person might want to fix.</p>
${mixUp('<p>“The judge was wrong, so judges cannot be trusted.” The judge did exactly what it was told with what it was shown. The eval was wrong. Most judge failures are set-up failures: missing context, vague steps, or a threshold nobody checked. That is why you test the judge too.</p>')}

<h2>Calibrating the judge against a person</h2>
<p>How do you know a judge scores the way a careful person would? You ask a person. <strong>Calibration</strong> means a human labels a set of replies as good or bad, the judge scores the same replies, and you measure how often they agree. CardVault has a small labelling script, <code>calibrate.py</code>: it shows each reply from a real run with what was looked up, and asks “Good support answer? [y/n/s]”. The answers go into <code>data/judge_labels.json</code>. Then:</p>
${code({ title: 'evals/test_judge_calibration.py', src: `
MIN_LABELS = 15
MIN_AGREEMENT = 0.8  # the judge agrees with you on at least 4 replies in 5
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
` })}
${lines([
  ['MIN_LABELS = 15', '<p>Below 15 labels the test is skipped: agreement measured on a handful of replies says little.</p>'],
  ['metric.success == label["good"]', '<p>The judge agrees when its pass or fail matches the person’s good or bad. The test fails below 80% agreement and lists each disagreement with the score and the start of the reply.</p>'],
])}
<p>The disagreements are the useful part. If the judge passes replies you labelled bad, its steps are too lenient or it is missing context; if it fails good ones, the steps are too strict or the threshold too high. Labels should include some bad replies, or you only learn that the judge says yes. CardVault’s labelling is the next job for its owner, so the calibration test is still skipped: an honest state to be in, and better than trusting an unchecked judge.</p>

${keyIdea('<p>An LLM judge scores qualities no assert can, against written steps. It only knows what you show it, so give it the context the agent used. Before a judge’s score gates anything, calibrate it: compare it with a person’s labels and fix the steps until they agree.</p>')}

${testerEye('<p>A judge is a test oracle that is itself software, so it needs testing. Calibration is that test: known inputs (labelled replies), expected outputs (the labels), a pass bar (80% agreement). Re-run it when you change the steps, the threshold or the judge model.</p>')}

${checkYourself([
  {
    q: 'Why did the first judge score a correct “you have 4 cards” reply at 0.10?',
    options: ['Sonnet cannot count', 'It saw only the question and reply, so the facts looked invented', 'The threshold was too high', 'The reply was too long'],
    answer: 1,
    why: '<p>The judge was not shown the card list the assistant had read. With only the question and reply, a list of card numbers looks fabricated, and the steps say invented facts fail.</p>',
  },
  {
    q: 'What does SingleTurnParams.CONTEXT in evaluation_params do?',
    options: ['Makes the judge faster', 'Shows the judge the context field of the test case', 'Stores the context in Langfuse', 'Skips the judge when there is no context'],
    answer: 1,
    why: '<p><code>evaluation_params</code> lists the fields the judge may read. Without <code>CONTEXT</code>, the judge never sees what the assistant looked up.</p>',
  },
  {
    q: 'You labelled 20 replies, all good. The judge agrees with 19. What is the weakness?',
    options: ['None, 95% is great', 'With no bad replies, you have not checked that the judge can fail anything', 'Too many labels', 'The judge should agree with 20'],
    answer: 1,
    why: '<p>A judge that says yes to everything would score 100% on all-good labels. Include bad replies so the agreement shows it can tell them apart.</p>',
  },
])}

${interview({
  say: `<p>“For qualities no assertion can check, like honesty and invented steps, I use an LLM judge: DeepEval’s G-Eval with Claude Sonnet and fixed written evaluation steps. On our first real run the judge scored correct answers as fabricated because it could not see what the agent had looked up; we fixed it by passing the tool results as context. Before a judge gates a release, I calibrate it against human labels, including bad examples, and aim for at least 80% agreement.”</p>`,
  qa: [
    ['What are the risks of LLM-as-judge?', '<p>Inconsistency between runs, bias towards long or confident answers, missing context, and cost. Reduce them with fixed steps, temperature 0, the right context, a stronger judge than the model under test, and calibration against human labels.</p>'],
    ['How do you calibrate a judge?', '<p>Have a person label a sample of real replies as good or bad, including some bad ones. Run the judge on the same replies, measure agreement, and study the disagreements to fix the steps, context or threshold. Repeat when anything about the judge changes.</p>'],
  ],
})}
`,
};
