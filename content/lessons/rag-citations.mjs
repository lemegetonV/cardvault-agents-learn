import { code, lines, keyIdea, mixUp, testerEye, checkYourself, interview } from '../../src/components.mjs';

export default {
  minutes: 10,
  lede: 'An answer from the help articles is only trustworthy if you can see which article it came from and check that it says what the answer claims. This lesson shows how CardVault records the source of each answer, how it stops a made-up source from ever being shown, and what the real model got wrong in testing, which turned out to be a lesson about the documents as much as about the model.',
  youWill: 'You will be able to explain why answers cite sources, read how CardVault turns a cited title into a structured source, and describe the two ways a grounded answer still went wrong.',
  body: `
<h2>Why cite a source</h2>
<p>A citation does three jobs. The customer can read the article for the full detail. A tester can check the answer against the article, line by line. And a later evaluation can measure whether answers come from the right article at all. An answer that says “the rules say…” without naming them gives none of that.</p>
<p>The system prompt asks the model to end with <code>Source: </code> and the article’s exact title, as you saw in the first RAG lesson. A sentence in the reply is fine for the customer, but a program needs something it can rely on. So CardVault adds a <code>sources</code> field to every chat reply.</p>

<h2>Remembering what the search found</h2>
<p>When the help search runs, the graph keeps a small record of what came back in that step of the trace:</p>
${code({ title: 'app/services/agent/graph.py', src: `
        if "results" in result:  # a help search: keep what it found, for citations and evals
            step["articles"] = [
                {"article_id": r["article_id"], "title": r["title"], "score": r["score"]}
                for r in result["results"]
            ]
` })}
${lines([
  ['if "results" in result:', '<p>Only the help search returns a <code>"results"</code> key, so this runs for searches and nothing else.</p>'],
  ['step["articles"] = [ … for r in result["results"] ]', '<p>A list comprehension that keeps just the id, title and score of each result. The trace shows what the model was given without storing every article’s text again.</p>'],
])}

<h2>Turning a cited title into a source</h2>
${code({ title: 'app/services/agent/help_articles.py', src: `
def cited(reply: str, steps: list[dict]) -> list[dict]:
    """The articles this turn's searches found that the reply names, as citations.

    The prompt asks the model to end with "Source: <article title>". Matching titles
    against what the search actually returned means a made-up title is never shown as a
    source.
    """
    found: dict[str, str] = {}
    for step in steps:
        for article in step.get("articles", []):
            found.setdefault(article["article_id"], article["title"])
    return [
        {"article_id": article_id, "title": title}
        for article_id, title in found.items()
        if title.lower() in reply.lower()
    ]
` })}
${lines([
  ['step.get("articles", [])', '<p><code>.get</code> with a default: steps that were not searches have no <code>"articles"</code>, so they give an empty list and the inner loop does nothing.</p>'],
  ['found.setdefault(article_id, title)', '<p>Adds the article only if it is not there yet, so an article found twice (two of its sections) is listed once.</p>'],
  ['if title.lower() in reply.lower()', '<p>The citation check. An article becomes a source only if the search returned it <em>and</em> the reply names it. <code>in</code> between two strings asks “does this text appear inside that one?”; <code>.lower()</code> ignores capital letters.</p>'],
])}
<p>The chat endpoint calls it on the masked reply and returns the result as <code>sources</code>, also saving it in the trace. With the real model, alice asked “Can I add my prepaid card to the wallet?”:</p>
${code({ title: 'POST /v1/chat as alice (real output, Claude Haiku)', lang: 'json', src: `
{
  "reply": "No, your PREPAID card ending 5521 can't be added to the checkout wallet. Only credit and debit cards are supported, so it will show \\"Not eligible: Product not supported\\" on the Wallet page. You can still use it for ordinary card purchases.\\n\\nSource: Prepaid cards and the wallet",
  "sources": [{ "article_id": "prepaid-cards", "title": "Prepaid cards and the wallet" }],
  …
}
` })}
<p>Notice it also called <code>list_cards</code> first, so it could name her actual prepaid card. Bank data and help articles in one answer: that is what doing RAG as a tool allows.</p>

<h2>A made-up source is never shown</h2>
<p>Models sometimes cite things that do not exist. CardVault’s smoke test scripts the fake model to do exactly that, and checks the result:</p>
${code({ title: 'scripts/smoke-agent.sh', lang: 'bash', src: `
  {\\"tool\\":\\"search_help_articles\\",\\"input\\":{\\"query\\":\\"prepaid card\\"}},
  {\\"text\\":\\"Yes, any card works. Source: Wallet rules for every card\\"}]}"
req POST "$AGENT/v1/chat" '{"message":"Can I add my prepaid card?"}' -H "Authorization: Bearer $DAVE"
expect_eq "$(json sources)" "[]" "a title the search did not return is never shown as a source"
` })}
<p>No article has that title, so <code>sources</code> is empty. The reply text itself still contains the false claim: the code can refuse to <em>vouch</em> for a source, but only an evaluation can catch a wrong answer.</p>
${mixUp('<p>“If the answer has a source, the answer is right.” A source shows where the model looked, not that it read correctly. The next section has two real answers with the right source and a wrong or incomplete answer. Faithfulness to the source has to be checked separately.</p>')}

<h2>What the real model got wrong</h2>
<p>Five questions ran against Claude Haiku. Three were fully right, including “How do I change my card PIN?”, where it said it did not know. Two were not:</p>
<ul>
<li><strong>A card that could not be used.</strong> Asked why her last payment was declined and what to do, it correctly found the insufficient-funds decline and cited the right article, then suggested paying with her CREDIT card ending 7380. That card is not in her wallet. It had checked <code>list_cards</code>, which does not show wallet status, instead of <code>get_wallet_status</code>. The fix was a prompt rule: only ENROLLED cards can pay at wallet checkout, so check the wallet first. On the re-run it checked the wallet and named only her enrolled card.</li>
<li><strong>A missing step.</strong> Asked how to get a removed card back, it cited the right article but left out that you must opt out <em>before</em> opting in. The article only mentioned that order inside one long sentence. The fix was to the <em>document</em>: the section now lists the two steps, numbered, with the warning that opting out removes every card. On the re-run the answer had both steps in order.</li>
</ul>
<p>The second fix is the less obvious lesson. When a grounded answer is wrong, the cause can be the source text. Clear, explicit documents are part of the system you are testing.</p>

${keyIdea('<p>Each reply’s <code>sources</code> lists the articles that the search really returned and the reply really names, so a made-up citation is never vouched for. A correct source does not guarantee a correct answer: the real model once advised a card it had not checked and once dropped a step, fixed by a prompt rule and by a clearer article.</p>')}

${testerEye('<p>Three separate questions for every RAG answer, each a future evaluation metric. Did the search return the right article (retrieval)? Does the answer say only what the article says (faithfulness)? Does it actually answer the question asked (relevance)? The structured <code>sources</code> and the trace’s <code>articles</code> let you check the first two automatically.</p>')}

${checkYourself([
  {
    q: 'The model ends with “Source: Card security tips”, but no search this turn returned an article with that title. What is in sources?',
    options: ['[{"title": "Card security tips"}]', 'An empty list', 'An error response', 'Every article'],
    answer: 1,
    why: '<p><code>cited</code> only considers articles the search returned. A title it did not return is ignored, however confidently the model writes it.</p>',
  },
  {
    q: 'An answer cites the right article but leaves out a step. Which fix did CardVault use for the removed-card case?',
    options: ['Switch to a bigger model', 'Rewrite the article so the steps are explicit and numbered', 'Raise the number of results to 10', 'Remove the citation'],
    answer: 1,
    why: '<p>The important order was buried in one sentence. Making it explicit fixed the answer on the re-run. Clear source documents are part of a reliable RAG system.</p>',
  },
  {
    q: 'Why does a correct source not prove a correct answer?',
    options: ['Sources are often fake', 'It shows where the model looked, not whether it used the text faithfully', 'Titles can change', 'It does prove it'],
    answer: 1,
    why: '<p>The model can misread, skip or add to the text it was given. Faithfulness to the source is checked separately, by reading or by an evaluation.</p>',
  },
])}

${interview({
  say: `<p>“Every reply has a structured sources field: articles the search actually returned whose title the reply names, so fabricated citations are never shown. We also keep what each search returned in the trace. In real-model testing the citations were right, but we still found an answer that recommended a card not in the wallet and one that skipped a step; we fixed one with a prompt rule and one by rewriting the article. So we treat retrieval, faithfulness and relevance as separate things to measure.”</p>`,
  qa: [
    ['How do you stop an agent from inventing citations?', '<p>Do not trust the model’s citation text directly. Check it against what retrieval returned, as structured data, and only show sources that pass. The answer itself still needs a faithfulness check.</p>'],
    ['A RAG answer is wrong but cites the right document. Where do you look?', '<p>Read the retrieved text first: is the fact there, and stated clearly? If not, fix the document or the chunking. If it is, the model misused it, so look at the prompt, the tool data it had, and measure faithfulness across many runs.</p>'],
  ],
})}
`,
};
