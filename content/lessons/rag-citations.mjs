import { code, keyIdea, mixUp, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { citationCheck } from '../diagrams/agents.mjs';

export default {
  minutes: 8,
  lede: 'A policy answer is only trustworthy if you can see which help article it came from and check it. See how CardVault builds structured citations from what the search really returned, stops made-up sources from appearing, and what two real Claude Haiku mistakes taught us about prompts and documents.',
  body: `
<h2>A moment in the chat</h2>
<p>Watch a real Claude Haiku turn where bank tools and help articles work together in one answer. Press <b>Next message</b>.</p>
${chat([
  ['you', 'Can I add my prepaid card to the wallet?'],
  ['tool', 'list_cards', '{}', 'includes PREPAID ending 5521'],
  ['tool', 'search_help_articles', '{"query": "can a prepaid card be added to the wallet"}', 'Returned: Prepaid cards and the wallet (score 0.866)'],
  ['bot', 'No, your PREPAID card ending 5521 can’t be added to the checkout wallet. Only credit and debit cards are supported, so it will show “Not eligible: Product not supported” on the Wallet page. You can still use it for ordinary card purchases.\n\nSource: Prepaid cards and the wallet'],
], { play: true, caption: 'Because RAG is a tool, Claude can check alice’s actual card and the bank’s policy in one turn.' })}
<p>A citation does three jobs: alice can read the full article, a tester can check the answer line by line, and an evaluation can verify the right document was used. Text inside a reply is fine for humans, but apps and tests need a structured <code>sources</code> list they can trust.</p>

<h2>The idea in one picture</h2>
<p>Models sometimes invent plausible-sounding article titles. Press <b>Start</b> to see how CardVault stops a made-up title from ever reaching <code>sources</code>.</p>
${walk({
  id: 'citation-check',
  svg: citationCheck(),
  steps: [
    { title: 'Record what search returned', note: 'When `search_help_articles` runs, `graph.py` saves the ids, titles and scores of the 3 returned chunks in `step["articles"]`.' },
    { title: 'Claude writes its reply', note: 'Following the system prompt, Claude ends its reply with `Source: <article title>`.' },
    { title: 'Cross-check in code', note: '`help_articles.cited()` checks whether each returned title actually appears in the reply (ignoring case).' },
    { title: 'Keep or drop', note: 'Titles both returned and named enter `sources`. Any invented title never returned by search is silently dropped.' },
  ],
})}

<h2>Catch a made-up source</h2>
<p>CardVault’s smoke test proves this using the ${w('fake model')}: it scripts a reply that invents a fake title, “Wallet rules for every card”, and checks that <code>sources</code> comes back empty:</p>
${codeWalk({
  title: 'scripts/smoke-agent.sh',
  lang: 'bash',
  src: `
test_req POST "$AGENT/test/fake-model" "{\\"customer_id\\":\\"$DAVE_ID\\",\\"replies\\":[
  {\\"tool\\":\\"search_help_articles\\",\\"input\\":{\\"query\\":\\"prepaid card\\"}},
  {\\"text\\":\\"Yes, any card works. Source: Wallet rules for every card\\"}]}"
req POST "$AGENT/v1/chat" '{"message":"Can I add my prepaid card?"}' -H "Authorization: Bearer $DAVE"
expect_eq "$(json sources)" "[]" "a title the search did not return is never shown as a source"
`,
  notes: [
    ['search_help_articles', '<p>Runs a real help search, which returns real CardVault articles like “Prepaid cards and the wallet”.</p>'],
    ['Source: Wallet rules for every card', '<p>The fake model lies and cites a title that does not exist.</p>'],
    ['expect_eq "$(json sources)" "[]"', '<p>Because that title was never returned by search, <code>sources</code> is empty. The reply text still holds the false claim, so code blocks fake sources while evaluations catch false claims.</p>'],
  ],
})}
${predict('Suppose `search_help_articles` returns two chunks from the same article (“Prepaid cards and the wallet”) and Claude names that title once. How many entries appear in `sources`?', '<p><b>One.</b> CardVault deduplicates by <code>article_id</code>, so multiple chunks from the same article never produce duplicate citations.</p>')}

<h2>See it in CardVault</h2>
<p>Two short pieces of code power citations. First, <code>run_tools</code> in <code>graph.py</code> saves a compact summary of each search in the ${w('trace')}. Click the numbered stops.</p>
${codeWalk({
  title: 'app/services/agent/graph.py',
  src: `
        if "results" in result:  # a help search: keep what it found, for citations and evals
            step["articles"] = [
                {"article_id": r["article_id"], "title": r["title"], "score": r["score"]}
                for r in result["results"]
            ]
`,
  notes: [
    ['if "results" in result:', '<p>Only <code>search_help_articles</code> returns a <code>"results"</code> key, so bank API calls skip this block.</p>'],
    ['step["articles"] = [', '<p>Keeps id, title and score without duplicating full article text in every turn record.</p>'],
  ],
})}
<p>After the turn finishes, <code>api.py</code> calls <code>help_articles.cited()</code> on the masked reply and puts the result into both <code>ChatReply.sources</code> and the stored trace:</p>
${codeWalk({
  title: 'app/services/agent/help_articles.py',
  src: `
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
`,
  notes: [
    ['step.get("articles", [])', '<p>Steps that were not searches have no <code>"articles"</code> key, so <code>.get</code> returns an empty list and skips them.</p>'],
    ['found.setdefault(', '<p><code>setdefault</code> inserts a key only if it is absent, deduplicating articles that returned two chunks.</p>'],
    ['if title.lower() in reply.lower()', '<p>The ground-truth check: an article enters <code>sources</code> only if search returned it <em>and</em> the reply names it, case-insensitively.</p>'],
  ],
})}
<p>Here is the real JSON reply from the chat at the top of the page:</p>
${code({ title: 'POST /v1/chat as alice (real output, Claude Haiku)', lang: 'json', src: `
{
  "reply": "No, your PREPAID card ending 5521 can't be added to the checkout wallet. Only credit and debit cards are supported, so it will show \\"Not eligible: Product not supported\\" on the Wallet page. You can still use it for ordinary card purchases.\\n\\nSource: Prepaid cards and the wallet",
  "sources": [{ "article_id": "prepaid-cards", "title": "Prepaid cards and the wallet" }],
  …
}
` })}

<h2>What the real model still got wrong</h2>
${mixUp('<p>“A verified source means the answer is right.” No: it only proves where Claude looked, not that it read accurately. Faithfulness to the retrieved text must be checked separately.</p>')}
<p>Five real questions ran against Claude Haiku. Three passed cleanly, including refusing on card PINs. Two cited the right article yet still gave flawed answers:</p>
<ul>
<li><strong>Suggesting an unenrolled card.</strong> Asked what to do after an insufficient-funds decline, Claude cited the right article but suggested paying with alice’s CREDIT card ending 7380, which is not in her wallet. It had called <code>list_cards</code> instead of <code>get_wallet_status</code>. Fixing the prompt (“check <code>get_wallet_status</code> before suggesting a card”) resolved it.</li>
<li><strong>Dropping a required step.</strong> Asked how to re-add a removed card, Claude cited the right article but omitted that you must opt out <em>before</em> opting in. The order was buried inside one long sentence. Rewriting the article into numbered steps fixed the answer on the re-run.</li>
</ul>
${keyIdea('<p>Cross-checking cited titles against retrieved results stops invented sources, but accurate answers also depend on clear prompts and well-structured source documents.</p>')}
${testerEye('<p>Every RAG answer raises three separate test questions: did search find the right article (<strong>retrieval</strong>), did the answer stick to what it said (<strong>faithfulness</strong>), and did it answer the customer (<strong>relevance</strong>)? Structured <code>sources</code> and <code>step["articles"]</code> let automated evals measure these directly.</p>')}

${checkYourself([
  {
    q: 'Claude ends with “Source: Card security tips”, but no search this turn returned that title. What is in `sources`?',
    options: ['`[{"title": "Card security tips"}]`', 'An empty list `[]`', 'A 500 error', 'All three retrieved articles'],
    answer: 1,
    why: '<p><code>cited()</code> only loops over articles returned by this turn’s searches, so any invented title is ignored and <code>sources</code> stays empty. It never raises an error or dumps unmentioned articles.</p>',
  },
  {
    q: 'How did CardVault fix the real-model answer that cited the right article yet skipped the opt-out step?',
    options: ['Switched to a larger model', 'Rewrote the help article so the two steps are numbered and explicit', 'Increased `top_k` from 3 to 10', 'Removed the citation rule'],
    answer: 1,
    why: '<p>The required order was buried inside one long sentence in the document. Making the article clearer fixed the answer immediately without changing the model, raising <code>top_k</code> or hiding citations.</p>',
  },
  {
    q: 'Why does a correct entry in `sources` not guarantee a correct answer?',
    options: ['`sources` can contain invented titles', 'It shows which article was retrieved and named, not whether the model read it faithfully or checked the right bank tool', 'Article titles change every minute', 'It does guarantee a correct answer'],
    answer: 1,
    why: '<p><code>cited()</code> blocks invented titles, yet the model can still drop a step or skip a needed tool like <code>get_wallet_status</code>. Faithfulness must be checked separately.</p>',
  },
])}

${doIt({
  task: '<p>Trace <code>help_articles.cited(reply, steps)</code> by hand on these inputs: <code>steps = [{"articles": [{"article_id": "prepaid-cards", "title": "Prepaid cards and the wallet"}, {"article_id": "adding-a-card", "title": "Adding a card"}]}]</code> and <code>reply = "Only credit and debit cards work. Source: prepaid cards and the wallet"</code>. What exact list does it return?</p>',
  hint: '<p>Remember <code>title.lower() in reply.lower()</code> ignores capital letters.</p>',
  answer: '<pre><code>[{"article_id": "prepaid-cards", "title": "Prepaid cards and the wallet"}]</code></pre><p>Even though the reply wrote the title in lowercase, <code>.lower()</code> matches it and returns the canonical title stored from the search result. “Adding a card” is omitted because the reply never names it.</p>',
})}

${interview({
  say: '<p>“We return a structured sources list alongside every reply by matching titles the reply names against the chunks search actually returned that turn, so hallucinated citations never appear. In real-model testing we still caught two grounded answers that went wrong: one needed a prompt rule to check wallet status, and one needed clearer numbered steps in the help article itself.”</p>',
  qa: [
    ['How do you stop an agent from fabricating citations?', '<p>Never pass the model’s raw citation text straight into UI links. Record what retrieval returned in the turn state, cross-check cited titles or ids against that list in code, and drop anything that was not retrieved.</p>'],
    ['A RAG answer cites the right article yet gives wrong advice. How do you debug it?', '<p>Read the exact retrieved chunk first: if the rule is vague or buried, fix the document or chunking. If the chunk is clear, check the prompt, check whether another tool was needed, and measure faithfulness across repeated runs.</p>'],
  ],
})}
`,
};
