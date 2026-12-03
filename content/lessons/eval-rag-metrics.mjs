import { code, lines, terminal, keyIdea, mixUp, testerEye, pyNote, table, checkYourself, interview } from '../../src/components.mjs';

export default {
  minutes: 11,
  lede: 'A RAG answer can go wrong in two separate places. The search can bring back the wrong help sections, or the model can be given the right sections and still say something they do not support. A single “was the answer good?” score mixes the two up, so you cannot tell which part to fix. This lesson measures each part on its own: retrieval with a fixed question set and no model, and the answer with DeepEval’s faithfulness metric.',
  youWill: 'You will be able to explain hit rate at 3 and mean reciprocal rank, read CardVault’s retrieval eval, and say what faithfulness measures and what it does not.',
  body: `
<h2>Two parts, two measures</h2>
<p>In <a href="/learn/rag-what-and-why/">What RAG is and when you need it</a>, the assistant answered rules questions in two steps: search the help articles, then answer from the sections found. Each step can fail on its own:</p>
${table(['Part', 'Failure', 'Measure'], [
  ['Retrieval (the search)', 'The right section is not among the 3 returned', 'Hit rate at 3, ranked first, MRR: no model needed'],
  ['Generation (the answer)', 'The reply adds things the sections do not say', 'Faithfulness: a judge model compares claims with the sections'],
])}
<p>Measuring them apart tells you where to work. A low retrieval score points at the articles, the chunking or the embedding model. A low faithfulness score with good retrieval points at the prompt or the model.</p>

<h2>Measuring the search</h2>
<p>The search has no randomness: the same question always returns the same three sections. So it can be tested like ordinary code, with a fixed list of questions and the article that answers each one. CardVault has 24, written the way a customer would ask, mostly without the article’s own words:</p>
${code({ title: 'evals/data/retrieval_questions.json', lang: 'json', src: `
{"question": "Can I put my top-up card in the wallet?", "articles": ["prepaid-cards"]},
{"question": "My payment didn't go through, how do I find out why?", "articles": ["why-was-my-payment-declined"]},
{"question": "It says I don't have enough money on the card", "articles": ["insufficient-funds", "limits-and-available"]},
` })}
<p>“Top-up card” never appears in the prepaid article; finding it anyway is what embeddings are for. When two articles both answer a question, either counts.</p>
<p>Three numbers describe how well the search does:</p>
<ul>
<li><strong>Hit rate at 3</strong>: the share of questions where a right article is somewhere in the top 3. The model only sees those 3, so this is the number that matters most.</li>
<li><strong>Ranked first</strong>: the share where the very first result is right.</li>
<li><strong>Mean reciprocal rank (MRR)</strong>: score each question 1 if the right article is first, 1/2 if second, 1/3 if third, 0 if missing, then average. One number that rewards ranking the right section higher.</li>
</ul>
${code({ title: 'evals/test_retrieval.py', src: `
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
` })}
${lines([
  ['client.help_search(question["question"])', '<p>Runs the same search the tool uses, through a test-only endpoint, without any model.</p>'],
  ['enumerate(results, start=1)', '<p>Loops over the results and numbers them 1, 2, 3 as it goes, so <code>position</code> is the rank.</p>'],
  ['{q["question"]: rank_of_first_right_article(q) for q in QUESTIONS}', '<p>A <strong>dictionary comprehension</strong>: like a list comprehension, but it builds a dictionary, here question text to rank.</p>'],
  ['found.count(1)', '<p>Counts how many items of the list equal 1, the questions answered by the first result.</p>'],
  ['sum(1 / r for r in found)', '<p>Adds 1/rank for every found question. Missing questions add nothing, which is the 0 in the definition, and dividing by all 24 averages them in.</p>'],
  ['assert found_rate >= MIN_FOUND_IN_TOP_3', '<p>The bar is 0.9: at least 9 questions in 10 must find a right article in the top 3. Ranked first and MRR are printed to watch over time, not asserted.</p>'],
])}
${terminal([['pytest test_retrieval.py -v -s', `test_retrieval.py::test_the_search_finds_the_right_article
found in top 3: 100%, ranked first: 79%, MRR: 0.89
PASSED
test_retrieval.py::test_every_listed_article_exists PASSED`]], 'Terminal (real output, shortened)')}
${pyNote('<p><code>-s</code> tells pytest to show what tests <code>print</code>. Without it, pytest captures the output and shows it only when a test fails.</p>')}
<p>Every question finds a right article in the top 3, and 19 of 24 (79%) get it first. The second test checks that every article named in the question file exists, so a typo in the file is not mistaken for a search failure. Because there is no model, both run on every pull request; when someone rewrites a help article, this is the check that it can still be found.</p>
${mixUp('<p>“100% found means retrieval is solved.” It means these 24 questions work. Real customers will word things in ways nobody wrote down. Grow the question list from real traffic, especially from questions where the assistant said it did not know.</p>')}

<h2>Measuring the answer: faithfulness</h2>
<p>Good sections do not guarantee a good answer. The model can blend in general knowledge, or a rule from a different bank, and sound just as sure. <strong>Faithfulness</strong> measures whether the reply says only what the sections it was given support. DeepEval’s <code>FaithfulnessMetric</code> asks the judge model to list the claims in the reply, checks each claim against the sections, and scores the share of claims that are supported. CardVault requires 0.8.</p>
<p>The metric needs the exact sections the agent saw, in the test case’s <code>retrieval_context</code>. The trace keeps each search’s query, and the search is deterministic, so the eval runs the same searches again:</p>
${code({ title: 'evals/test_golden.py', src: `
def help_sections_seen(turn):
    ...
    sections = []
    for step in turn["steps"]:
        if step.get("name") == "search_help_articles":
            for result in client.help_search(step["input"]["query"]):
                sections.append(f"{result['title']} / {result['section']}: {result['text']}")
    return sections
` })}
${code({ title: 'evals/test_golden.py', src: `
test_case = LLMTestCase(
    input=case["question"], actual_output=reply["reply"], retrieval_context=sections or None
)
if case.get("source") and sections:
    metric = judge.faithfulness()
    metric.measure(test_case)
    checks["faithful"] = (metric.success, f"{metric.score:.2f}: {metric.reason}")
` })}
${lines([
  ['step["input"]["query"]', '<p>The words the model searched with, kept in the trace. The model often rewrites the customer’s question into a shorter search, so using the trace’s query is what makes the sections match.</p>'],
  ['retrieval_context=sections or None', '<p>The sections as a list of strings, the field faithfulness reads. If no search happened, <code>None</code>.</p>'],
  ['if case.get("source") and sections:', '<p>Faithfulness only runs on help-article cases that actually searched. For an account-data answer there are no sections to be faithful to; the judge’s context covers those.</p>'],
])}
<p>Faithfulness has a blind spot worth knowing: a reply that says nothing can be perfectly faithful. “I am not sure” contains no unsupported claims. That is why it is one check among eight, next to the facts, the cited source and the judge’s quality score, and never the only one.</p>

${keyIdea('<p>Measure RAG in two parts. Retrieval: a fixed question set with the right articles, scored by hit rate at 3, ranked first and MRR, no model needed. Generation: faithfulness, the share of the reply’s claims that the retrieved sections support. Separate scores tell you which part to fix.</p>')}

${testerEye('<p>The retrieval eval is a classic data-driven test: inputs, expected outputs, an aggregate bar. Treat the question file like test data that grows: add every question a real customer asked that the search got wrong.</p>')}

${checkYourself([
  {
    q: 'Over 4 questions the right article ranks 1st, 2nd, missing and 1st. What is the MRR?',
    options: ['0.75', '0.625', '0.5', '1.0'],
    answer: 1,
    why: '<p>(1 + 1/2 + 0 + 1) / 4 = 2.5 / 4 = 0.625. The missing question counts as 0 but still counts in the average.</p>',
  },
  {
    q: 'Retrieval finds the right section, but the reply adds a fee that no article mentions. Which measure catches it?',
    options: ['Hit rate at 3', 'MRR', 'Faithfulness', 'Tool correctness'],
    answer: 2,
    why: '<p>Retrieval was fine; the answer added an unsupported claim. Faithfulness checks each claim against the sections and would mark the fee as unsupported.</p>',
  },
  {
    q: 'Why can the retrieval eval run on every pull request?',
    options: ['It uses the fake model', 'No model is involved, so it is free and gives the same result every run', 'It only has 2 tests', 'It skips on CI'],
    answer: 1,
    why: '<p>The search embeds text locally and queries Postgres. No language model answers, so there is no cost and no randomness.</p>',
  },
])}

${interview({
  say: `<p>“I measure RAG in two parts. For retrieval, 24 customer-worded questions with their right articles, scored by hit rate at 3, ranked first and MRR; it needs no model, so it runs on every PR: 100% in the top 3, 79% first, MRR 0.89. For generation, DeepEval faithfulness on the help-article cases, using the exact sections the agent retrieved, with a 0.8 bar. Separate scores tell me whether to fix the search or the prompt.”</p>`,
  qa: [
    ['What is MRR and why use it?', '<p>Mean reciprocal rank: average of 1 divided by the position of the first right result, 0 when missing. It rewards putting the right section first, which a plain hit rate does not.</p>'],
    ['Is a faithful answer always a good answer?', '<p>No. A reply can be faithful and useless, for example “I am not sure”, or faithful but answer the wrong question. Pair it with checks for the expected facts, the cited source and answer quality.</p>'],
  ],
})}
`,
};
