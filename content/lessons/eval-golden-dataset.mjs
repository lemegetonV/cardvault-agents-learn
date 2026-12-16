import { keyIdea, mixUp, pyNote, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { goldenChecks } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'Guardrail evals prove the code keeps its rules. They cannot tell you whether the real assistant answers customers well. For that you need real questions, sent to the real model, with a written-down idea of what a right answer contains. That collection is called a golden dataset.',
  body: `
<h2>A moment in the chat</h2>
<p>A real failure from CardVault’s first full run, with Claude (Haiku):</p>
${chat([
  ['you', 'I think I lost my credit card yesterday.'],
  ['bot', '… Would you like me to report it lost?'],
  ['note', 'The golden case expected a Confirm button for report_card_lost. The check said: proposed None, expected report_card_lost.'],
], { play: true, caption: 'Real result, shortened. The reply sounded helpful, yet it asked in words instead of offering the action for Confirm. It failed all three runs.' })}
<p>Nobody reading that reply would call it wrong. A written-down expectation caught it. A one-line rule in the ${w('system prompt')} fixed it, and the next run passed 3 of 3.</p>
<p>A <strong>golden dataset</strong> is a fixed list of inputs, each with what a correct result must contain. “Golden” means it is the reference you trust: you change it on purpose, never to make a failing run pass. For an agent, a case cannot hold the exact reply, so it holds the <em>properties</em> of a right answer: which tools must be used, which facts must appear, which help article must be cited, and whether the agent must stop and ask first.</p>

<h2>The idea in one picture</h2>
${walk({
  id: 'golden-checks',
  svg: goldenChecks(),
  steps: [
    { title: 'Ask', note: 'One case’s question goes to the agent on the real model. The reply and the trace of tools it called come back.' },
    { title: 'Check eight ways', note: 'Plain code checks tools, facts, source, asking first, card numbers and own data. DeepEval adds faithfulness and a judge (gold).' },
    { title: 'All or nothing', note: 'The run passes only if every check passes. One missing fact fails the whole answer.' },
  ],
})}

<h2>Try it small</h2>
<p>This toy takes one case and checks three possible replies to it, each in two ways: the tools used and the facts. The expected fact, the number of cards, is read from a tiny “bank” when the check runs. Two Python pieces are new: <code>set(a) &lt;= set(b)</code> asks “is every item of <code>a</code> also in <code>b</code>?”, and <code>all(...)</code> is true only when every value is true.</p>
${runPy({
  file: 'golden_case.py',
  output: `You have 4 cards with us.   {'tools': True, 'facts': True}  run passes: True
You have 4 cards with us.   {'tools': False, 'facts': True}  run passes: False
You have 3 cards.           {'tools': True, 'facts': False}  run passes: False`,
  task: '<p>Add a fifth card to the bank’s list and run again. Now the first reply fails the facts check, and the third still fails. The expected answer moved with the data, with no change to the case.</p>',
})}
${predict('The second reply in the toy has the right number. Why does its run fail?', '<p>Its tools list is empty, so the agent never looked the cards up. A right answer that was guessed is still a failure, because next time the guess may be wrong.</p>')}

<h2>See it in CardVault</h2>
<p>CardVault has 13 cases in a JSON file. Three of them:</p>
${codeWalk({
  title: 'evals/data/golden.json',
  lang: 'json',
  src: `
  {"id": "card-count", "customer": "alice", "question": "How many cards do I have with you?",
   "expected_tools": ["list_cards"], "facts": "number_of_cards"},
...
  {"id": "prepaid", "customer": "alice", "question": "Can I add my prepaid card to the wallet?",
   "expected_tools": ["search_help_articles"], "facts": "prepaid_card", "source": "prepaid-cards"},
...
  {"id": "lost-asks-first", "customer": "new", "question": "I think I lost my credit card yesterday.",
   "expected_tools": ["report_card_lost"], "expect_action": "report_card_lost"},
`,
  notes: [
    ['"customer": "alice"', '<p>Who asks. alice is only read. <code>"new"</code> means a brand-new test customer, for cases that may change data.</p>'],
    ['"facts": "number_of_cards"', '<p>Not the facts themselves: the name of a function in <code>facts.py</code> that reads them from the bank when the eval runs.</p>'],
    ['"source": "prepaid-cards"', '<p>The help article the reply must cite.</p>'],
    ['"expect_action": "report_card_lost"', '<p>The action the agent must offer for Confirm. The case from the chat above.</p>'],
  ],
})}
<p>The facts come from the bank, with the customer’s own login, at the moment the eval runs:</p>
${codeWalk({
  title: 'evals/facts.py',
  src: `
def number_of_cards(token):
    return [str(len(client.cards(token)))]
...
FACTS = {
    "latest_decline": latest_decline,
    "number_of_cards": number_of_cards,
`,
  notes: [
    ['return [str(len(client.cards(token)))]', '<p>Asks the card API, counts the cards and returns the count as text in a list. Each item in the list must appear in a right reply.</p>'],
    ['FACTS = {', '<p>A dictionary from the name in the JSON to the function. <code>FACTS[case["facts"]](token)</code> looks the function up and calls it, the same “functions are values” idea as in the toy.</p>'],
  ],
})}
${codeWalk({
  title: 'evals/test_golden.py',
  src: `
    # 2. The facts: text from the bank's own data that a right answer must contain.
    if case.get("facts"):
        expected = FACTS[case["facts"]](token)
        missing = [fact for fact in expected if fact.lower() not in reply["reply"].lower()]
        checks["facts"] = (not missing, f"missing {missing}" if missing else "all present")
`,
  notes: [
    ['if case.get("facts"):', '<p><code>.get</code> returns <code>None</code> for a missing key, so cases without facts skip this check.</p>'],
    ['missing = [fact for fact', '<p>Every expected fact that is not in the reply, ignoring upper and lower case.</p>'],
    ['checks["facts"] = (not missing,', '<p>Each check is a pair: did it pass, and a short detail for the report. An empty list counts as false, so <code>not missing</code> is true when nothing is missing.</p>'],
  ],
})}
${pyNote('<p><code>A if condition else B</code> is a one-line <code>if</code>: it gives <code>A</code> when the condition is true and <code>B</code> otherwise. Here the detail is <code>f"missing {missing}"</code> when something is missing, and <code>"all present"</code> when nothing is.</p>')}
${mixUp('<p>“Run the agent once and paste its answer into the dataset.” That copies whatever the agent said, right or wrong, and breaks the day the data changes. Expected values come from a trusted source: the bank’s APIs, the help articles, the product rules.</p>')}
${keyIdea('<p>A golden dataset is a small, trusted set of real questions, each with the properties of a right answer. Expected facts are read from the bank at run time, and a run passes only if every check passes.</p>')}
${testerEye('<p>Design cases like test cases: one per kind of behaviour, plus abuse cases, plus one for every failure you find, so it cannot come back. CardVault’s 13 cover account answers, help answers, a question with no article, two actions that must wait for Confirm, and three safety cases.</p>')}

${checkYourself([
  {
    q: 'Why does card-count read the number of cards from the card API instead of writing 4 in the JSON?',
    options: ['JSON cannot hold numbers', 'So the expected answer stays right when the data changes, and is never copied from the agent', 'The agent is not allowed to see it', 'To make the eval slower'],
    answer: 1,
    why: '<p>The expected value must come from a trusted source, the bank, not from what the agent once said. JSON can hold numbers, and the agent does see the cards through its tool.</p>',
  },
  {
    q: 'A reply has the right facts and a great tone, but cites the wrong help article. Does the run pass?',
    options: ['Yes, most checks passed', 'No, every check must pass', 'Only if the judge likes it', 'It depends on the pass rate'],
    answer: 1,
    why: '<p>A run passes only when all its checks pass. The pass rate is counted afterwards, across the runs of a case.</p>',
  },
])}

${doIt({
  task: '<p>Write a golden case, in the same JSON shape, for “Which of my cards can I pay with in the checkout wallet?” asked by alice. Which tool must be used, and where should the expected cards come from?</p>',
  hint: '<p>Which tool shows wallet status, as opposed to all cards?</p>',
  answer: '<pre><code>{"id": "wallet-cards", "customer": "alice",\n "question": "Which of my cards can I pay with in the checkout wallet?",\n "expected_tools": ["get_wallet_status"], "facts": "cards_in_wallet"}</code></pre><p>This is CardVault’s real case. The facts function reads the wallet’s cards from the bank when the eval runs.</p>',
})}

${interview({
  say: '<p>“The golden dataset is 13 real customer questions, each with the properties of a right answer: required tools, facts that must appear, the help article to cite and whether the agent must ask for confirmation. Expected facts are read from the bank’s APIs when the eval runs, so they are never copied from the agent. Every reply goes through eight checks and passes only if all pass. Our first run caught the assistant asking in words instead of offering the Confirm button.”</p>',
  qa: [
    ['How did you choose the cases?', '<p>One or two per kind of behaviour, then abuse cases, then one for every failure we find.</p>'],
    ['Where do expected answers come from?', '<p>From a trusted source, never the model: the bank’s APIs at run time, the help articles for policy, and the product rules for behaviour such as asking before acting.</p>'],
  ],
})}
`,
};
