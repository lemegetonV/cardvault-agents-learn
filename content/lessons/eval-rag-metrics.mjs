import { terminal, keyIdea, mixUp, pyNote, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { ragMeasureSplit } from '../diagrams/agents.mjs';

export default {
  minutes: 10,
  lede: 'A RAG answer can fail in two separate places: search returns the wrong help sections, or the model adds claims those sections do not support. One combined score hides which half broke, so CardVault measures retrieval and faithfulness separately.',
  body: `
<h2>A moment in the chat</h2>
<p>Customers rarely copy the bank’s own phrasing. Look at one question from CardVault’s retrieval test set. Press <b>Next message</b>.</p>
${chat([
  ['you', 'Can I put my top-up card in the wallet?'],
  ['tool', 'search_help_articles', '{"query": "top-up card in wallet"}', 'Top 3 includes: Prepaid cards and the wallet'],
  ['bot', 'Only credit and debit cards can be added to the checkout wallet, not prepaid cards.\n\nSource: Prepaid cards and the wallet'],
  ['note', 'Two separate eval questions: did search find prepaid-cards, and did the reply stick strictly to what that section says?'],
], { play: true, caption: 'Retold from CardVault’s retrieval question set: “top-up card” never appears in the prepaid article, so embeddings bridge the wording.' })}
<p>In <a href="/learn/rag-what-and-why/">What RAG is and when you need it</a>, answering a policy question took two steps: retrieve sections, then generate a reply. Measuring each half separately tells you where to fix a failure: low retrieval points at articles, chunking or embeddings; low ${w('faithfulness')} with good retrieval points at the prompt or model.</p>

<h2>The idea in one picture</h2>
<p>Press <b>Start</b> to see how one RAG turn splits into a free retrieval check and a judge-scored faithfulness check.</p>
${walk({
  id: 'rag-measure-split',
  svg: ragMeasureSplit(),
  steps: [
    { title: 'Search returns top 3', note: 'A customer-worded question goes to `search_help_articles`, which returns the 3 nearest sections.' },
    { title: 'Measure retrieval (no model)', note: 'Compare those 3 article ids against the expected article list: **hit@3** (100%), **hit@1** (79%) and **MRR** (0.89). Free and deterministic, so it runs on every PR.' },
    { title: 'Claude writes the reply', note: 'In a full chat turn, Claude reads those exact 3 sections and drafts the customer’s answer.' },
    { title: 'Measure faithfulness (judge)', note: 'DeepEval’s `FaithfulnessMetric` extracts the reply’s claims and checks what share the retrieved sections support (threshold `0.8`).' },
  ],
})}

<h2>Try it small</h2>
<p>Three numbers sum up retrieval quality: <strong>hit@3</strong> (right article anywhere in the top 3), <strong>hit@1</strong> (ranked first), and ${w('mrr')} (average of <code>1 / rank</code>, or <code>0</code> if missed). Notice <code>enumerate(returned, start=1)</code> starts counting at 1 so positions are ranks.</p>
${runPy({
  file: 'retrieval_hit.py',
  output: `rank 1     Top-up card in wallet?
rank 2     Why was payment declined?
rank None  Why was I logged out?
rank 1     Not enough money on card
hit@1: 50%, hit@3: 75%, MRR: 0.625`,
  task: '<p>In the third case (“Why was I logged out?”), replace <code>"verify-email-and-phone"</code> with <code>"session-timeout"</code> (3rd place) and press <b>Run</b>. Watch <code>hit@3</code> reach 100%, <code>hit@1</code> stay 50%, and <code>MRR</code> climb from 0.625 to 0.708.</p>',
})}
${predict('Search returns the right article, and the assistant replies only: “I am not sure.” What does `FaithfulnessMetric` give it?', '<p><b>A high score (up to 1.0).</b> Saying “I am not sure” makes no unsupported claims. That is why faithfulness is paired with facts, citations and the support-quality judge, never used alone.</p>')}

<h2>See it in CardVault</h2>
<p>CardVault’s <code>evals/data/retrieval_questions.json</code> holds 24 customer-worded questions with their right article ids. Because search has no model and no randomness, <code>test_retrieval.py</code> runs on every pull request. Click the numbered stops.</p>
${codeWalk({
  title: 'evals/test_retrieval.py',
  src: `
MIN_FOUND_IN_TOP_3 = 0.9  # at least 9 questions in 10 find a right article in the top 3


def rank_of_first_right_article(question):
    """1 if the best result is from a right article, 2 or 3 if a lower one is, None if none."""
    results = client.help_search(question["question"])
    for position, result in enumerate(results, start=1):
        if result["article_id"] in question["articles"]:
            return position
    return None


def test_the_search_finds_the_right_article():
    ranks = {q["question"]: rank_of_first_right_article(q) for q in QUESTIONS}

    found = [r for r in ranks.values() if r is not None]
    found_rate = len(found) / len(QUESTIONS)
    first_rate = found.count(1) / len(QUESTIONS)
    # Mean reciprocal rank: 1 for first place, 1/2 for second, 1/3 for third, 0 if missing.
    mrr = sum(1 / r for r in found) / len(QUESTIONS)
    print(f"\\nfound in top 3: {found_rate:.0%}, ranked first: {first_rate:.0%}, MRR: {mrr:.2f}")

    missed = [question for question, rank in ranks.items() if rank is None]
    assert found_rate >= MIN_FOUND_IN_TOP_3, f"not found in the top 3: {missed}"
`,
  notes: [
    ['client.help_search(', '<p>Calls the exact same vector search the tool uses, via a test endpoint, with zero model calls.</p>'],
    ['ranks = {q["question"]:', '<p>A <strong>dictionary comprehension</strong>: like a list comprehension, building a dictionary mapping each question to its rank.</p>'],
    ['found.count(1)', '<p>Counts how many questions hit on the very first result (<code>hit@1</code>).</p>'],
    ['sum(1 / r for r in found)', '<p>Adds <code>1 / rank</code> for found questions; missed ones add 0, and dividing by <code>len(QUESTIONS)</code> averages them in.</p>'],
    ['assert found_rate >= MIN_FOUND_IN_TOP_3', '<p>Gates on 90% in the top 3; ranked first and MRR are printed to watch trends. A second test in the same file verifies every listed article id exists.</p>'],
  ],
})}
${terminal([['pytest test_retrieval.py -v -s', `test_retrieval.py::test_the_search_finds_the_right_article
found in top 3: 100%, ranked first: 79%, MRR: 0.89
PASSED
test_retrieval.py::test_every_listed_article_exists PASSED`]], 'Terminal (real output, shortened)')}
${pyNote('<p><code>-s</code> tells pytest to print <code>print(...)</code> lines even when tests pass; without it pytest hides output unless a test fails.</p>')}
<p>For the generation half, <code>test_golden.py</code> replays each search query saved in the ${w('trace')} so DeepEval’s <code>FaithfulnessMetric</code> (threshold <code>0.8</code>) sees the exact same sections Claude saw:</p>
${codeWalk({
  title: 'evals/test_golden.py',
  src: `
def help_sections_seen(turn):
...
    sections = []
    for step in turn["steps"]:
        if step.get("name") == "search_help_articles":
            for result in client.help_search(step["input"]["query"]):
                sections.append(f"{result['title']} / {result['section']}: {result['text']}")
    return sections
...
    sections = help_sections_seen(turn)
    test_case = LLMTestCase(
        input=case["question"], actual_output=reply["reply"], retrieval_context=sections or None
    )
    if case.get("source") and sections:
        metric = judge.faithfulness()
        metric.measure(test_case)
        checks["faithful"] = (metric.success, f"{metric.score:.2f}: {metric.reason}")
`,
  notes: [
    ['step["input"]["query"]', '<p>Uses the query Claude actually searched with, because the model often rewrites the customer’s question into shorter terms.</p>'],
    ['retrieval_context=sections or None', '<p><code>FaithfulnessMetric</code> reads <code>retrieval_context</code> as a list of text strings.</p>'],
    ['if case.get("source") and sections:', '<p>Runs only on help-article cases that searched; account-data answers have no help sections and are checked by the judge’s <code>context</code> instead.</p>'],
  ],
})}
${mixUp('<p>“100% hit@3 means retrieval is solved.” It means these 24 questions pass. Real customers phrase questions in unexpected ways, so keep growing <code>retrieval_questions.json</code> from real missed turns.</p>')}
${keyIdea('<p>Measure RAG in two halves. Retrieval uses fixed questions with hit@3, hit@1 and MRR (free, no model, every PR). Generation uses faithfulness against the exact retrieved sections. Separate scores point straight to what needs fixing.</p>')}
${testerEye('<p>The retrieval eval is classic data-driven testing: inputs, expected ids, an aggregate threshold. Whenever someone edits a help article in <a href="/learn/rag-chunks-and-search/">Chunking and search</a>, this test proves customers can still find it.</p>')}

${checkYourself([
  {
    q: 'Over 4 questions, the right article ranks 1st, 2nd, missing, and 1st. What is the MRR?',
    options: ['0.75', '0.625', '0.50', '1.0'],
    answer: 1,
    why: '<p><code>(1 + 1/2 + 0 + 1) / 4 = 2.5 / 4 = 0.625</code>. The missing question contributes 0, yet still counts in the denominator of 4 (ignoring it would wrongly give 0.833; 0.75 is hit@3, not MRR).</p>',
  },
  {
    q: 'Retrieval finds the right article, but the reply invents a $25 fee not mentioned in it. Which measure catches this?',
    options: ['Hit@3', 'MRR', 'Faithfulness', 'Tool correctness'],
    answer: 2,
    why: '<p>Hit@3 and MRR only grade search results, and tool correctness only checks tool names. Faithfulness checks every claim in the reply against the retrieved sections and flags the invented fee.</p>',
  },
  {
    q: 'Why can CardVault run `test_retrieval.py` on every pull request?',
    options: ['It uses the fake model', 'No language model runs, so it is free and gives the same result every time', 'It skips failing questions', 'It runs only once a month'],
    answer: 1,
    why: '<p>Retrieval embeds queries locally and queries Postgres with zero LLM calls, so it costs nothing and never varies. It does not need the fake model and checks all 24 questions every time.</p>',
  },
])}

${doIt({
  task: '<p>In <code>toys/retrieval_hit.py</code>, collect every missed question (where <code>rank is None</code>) into a list and print it, just like <code>test_retrieval.py</code> does when an assertion fails.</p>',
  hint: '<p>Zip or loop over <code>CASES</code> and <code>ranks</code>, or build <code>missed = [q for (q, _, _), r in zip(CASES, ranks) if r is None]</code> and print <code>"missed:", missed</code>.</p>',
  answer: '<pre><code>missed = [q for (q, _, _), r in zip(CASES, ranks) if r is None]\nprint("missed:", missed)</code></pre><p>It prints <code>missed: [\'Why was I logged out?\']</code>, showing immediately which question needs a better heading or wording in its help article.</p>',
})}

${interview({
  say: '<p>“I split RAG evaluation into retrieval and generation. For retrieval, 24 customer-worded questions run against vector search with no model on every PR, tracking hit@3 (100%), hit@1 (79%) and MRR (0.89). For generation, DeepEval’s FaithfulnessMetric checks each help-article reply against the exact chunks retrieved, with a 0.8 threshold. Separating the two tells me whether to fix search or the prompt.”</p>',
  qa: [
    ['What is MRR and why track it alongside hit@3?', '<p>Mean reciprocal rank averages <code>1 / rank</code> of the first right result (0 if missing). Hit@3 treats rank 1 and rank 3 identically; MRR rewards ranking the best section first.</p>'],
    ['Is a 1.0 faithfulness score enough to call a RAG answer good?', '<p>No. A reply like “I am not sure” has zero unsupported claims and scores 1.0 while failing the customer. Pair faithfulness with fact checks, citations and support-quality grading.</p>'],
  ],
})}
`,
};
