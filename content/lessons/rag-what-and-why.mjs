import { keyIdea, mixUp, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { ragFlow } from '../diagrams/agents.mjs';

export default {
  minutes: 8,
  lede: 'Your assistant already answers questions about alice’s cards and purchases from bank APIs. Now she asks about the bank’s rules: “Can I add my prepaid card to the wallet?” No bank API holds those rules, and Claude has never seen them. RAG lets the agent look them up in documents you control instead of guessing.',
  body: `
<h2>A moment in the chat</h2>
<p>Watch what happens when alice asks a policy question and then asks something the help centre does not cover. Press <b>Next message</b>.</p>
${chat([
  ['you', 'Can I add my prepaid card to the wallet?'],
  ['tool', 'search_help_articles', '{"query": "can a prepaid card be added to the wallet"}', '3 sections returned, top match: prepaid-cards (score 0.866)'],
  ['bot', 'No, prepaid cards cannot be added to the checkout wallet. Only credit and debit cards are supported. Source: Prepaid cards and the wallet'],
  ['you', 'How do I change my card PIN?'],
  ['tool', 'search_help_articles', '{"query": "how do I change my card PIN"}', '3 sections returned, none about PINs'],
  ['bot', 'I couldn’t find any help article about changing a card PIN, so I don’t have the bank’s steps for that. I’d suggest contacting CardVault Bank directly for help with your PIN.'],
], { play: true, caption: 'Retold from real Claude Haiku runs, shortened (the PIN reply is quoted). Search first, answer from what came back, and admit when nothing matches.' })}
<p>A language ${w('model')} trained on public text knows how bank wallets work in general, not CardVault Bank’s own rules. Left alone, it would guess. The fix is <strong>retrieval-augmented generation</strong> (${w('rag', 'RAG')}): <em>retrieve</em> matching text from your documents, <em>augment</em> the prompt with it, and let the model <em>generate</em> the reply from those words.</p>

<h2>The idea in one picture</h2>
<p>CardVault keeps 26 help articles in <code>app/services/agent/help/</code> and exposes them through one more read-only ${w('tool')}, <code>search_help_articles</code>. Press <b>Start</b> to trace the four steps.</p>
${walk({
  id: 'rag-flow',
  svg: ragFlow(),
  steps: [
    { title: 'Think', note: 'alice asks a policy question. Claude sees this is about rules, not her account balances.' },
    { title: 'Act', note: 'Claude calls `search_help_articles`. CardVault turns the query into numbers and searches the `help_chunks` table.' },
    { title: 'Observe', note: 'The 3 closest sections come back with similarity scores and enter the conversation.' },
    { title: 'Answer', note: 'Claude writes the reply from those sections only and adds `Source: <article title>`.' },
  ],
})}
${mixUp('<p>“RAG teaches the model our documents.” It does not. The model itself never changes. Your code searches the articles on every question and hands the best passages to Claude for that one reply. Edit an article, and once the service restarts and rebuilds its search index from the articles, the next search uses the new text. Permanently changing a model is called fine-tuning, which is slower and cannot cite a live document.</p>')}

<h2>Try it small</h2>
<p>How should <code>search_help_articles</code> find the right article? The simplest idea is to count shared words. Run <code>toys/keyword_search.py</code> in the page to test it on three tiny articles. Two new Python pieces appear here:</p>
<ul>
<li><code>set(…)</code> builds a <strong>set</strong>, a collection with no duplicates and no order. Between two sets, <code>&amp;</code> keeps only the words in both.</li>
<li><code>lambda pair: pair[1]</code> is a one-line unnamed function: given an <code>(article, score)</code> pair, sort by its second item.</li>
</ul>
${runPy({
  file: 'keyword_search.py',
  output: `[('prepaid-cards', 4), ('reporting-a-card-lost', 3), ('session-timeout', 1)]
[('reporting-a-card-lost', 2), ('prepaid-cards', 1), ('session-timeout', 1)]
[('session-timeout', 1), ('prepaid-cards', 0), ('reporting-a-card-lost', 0)]`,
  task: '<p>Change the second question to <code>"Can a prepaid card go in my wallet?"</code> and press <b>Run</b>. Now <code>prepaid-cards</code> scores 2 and moves up, but it only ties with <code>reporting-a-card-lost</code>. One changed word moves the result, which shows how fragile spelling-based search is.</p>',
})}
<p>Look at line 2 of the output. “Top-up card” means prepaid card, yet <code>reporting-a-card-lost</code> wins because it shares “a” and “card”. Customers rarely use the bank’s exact words. <a href="/learn/rag-embeddings/">Embeddings and pgvector</a> fixes this by searching by meaning instead of spelling.</p>
${predict('In `toys/keyword_search.py`, what scores would `search("wallet")` return?', '<p><code>[(\'prepaid-cards\', 1), (\'reporting-a-card-lost\', 0), (\'session-timeout\', 0)]</code>. Only the prepaid text contains the word “wallet”, so it scores 1 and the other two score 0.</p>')}

<h2>See it in CardVault</h2>
<p>Like every tool from <a href="/learn/agent-tools/">A tool has two halves</a>, <code>search_help_articles</code> needs a clear description plus a rule in the ${w('system prompt')}. Click the numbered stops.</p>
${codeWalk({
  title: 'app/services/agent/tools.py',
  src: `
    {
        "name": "search_help_articles",
        "description": (
            "Search CardVault Bank's help articles for the bank's rules and how-tos: which "
            "cards can be added to the wallet, what a status or decline reason means, how to "
            "dispute a purchase, what the app and this assistant can do. Returns the 3 "
            "closest article sections with a score (higher is closer). Use it for questions "
            "about policy or how things work, not for the customer's own data."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "minLength": 1,
                    "maxLength": 300,
                    "description": "The question in plain words, for example 'can a prepaid "
                    "card be added to the wallet'",
                },
            },
            "required": ["query"],
            "additionalProperties": False,
        },
    },
`,
  notes: [
    ['"name": "search_help_articles"', '<p>Making RAG a tool means Claude decides when a question needs articles, and every search appears in the ' + w('trace') + '.</p>'],
    ['Returns the 3', '<p>Tells Claude what comes back and what the score means, while drawing a clear line between policy and customer data.</p>'],
    ['"maxLength": 300', '<p>Caps the search query length in the ' + w('schema') + ' so a giant string cannot waste work.</p>'],
  ],
})}
${codeWalk({
  title: 'app/services/agent/prompts.py',
  src: `
- For questions about the bank's rules or how something works (which cards can be added to \\
the wallet, what a status means, how to dispute a purchase), search the help articles with \\
search_help_articles and answer only from what they say. If no result is about the \\
question, say you do not know and suggest contacting the bank. When you use an article, \\
end your answer with "Source: " and the article's exact title.
`,
  notes: [
    ['answer only from what they say', '<p>Stops Claude from mixing its own guesses with the bank’s policy text.</p>'],
    ['say you do not know', '<p>Gives Claude explicit permission to refuse on topics like changing a PIN, where no article exists.</p>'],
    ['end your answer with "Source: "', '<p>Prepares the structured citation check you will read in <a href="/learn/rag-citations/">Answers with citations</a>.</p>'],
  ],
})}
${keyIdea('<p>RAG searches your documents at question time and hands the top passages to the model. Exposing search as a tool lets Claude combine bank rules with customer data in one turn, and keeps every search visible in the trace.</p>')}
${testerEye('<p>RAG creates two separate failure modes: the search returns the wrong passage, or the model misreads a good passage. Test retrieval and generation separately. CardVault exposes <code>POST /test/help-search</code> so tests can check retrieval alone with zero model calls.</p>')}

${checkYourself([
  {
    q: 'alice asks “Why was my last payment declined?”. Which tool should the assistant call first?',
    options: ['`search_help_articles`', '`list_wallet_transactions`', 'Neither; Claude already knows', '`report_card_lost`'],
    answer: 1,
    why: '<p>Her declined payment is her own account data, so the assistant must fetch it from <code>list_wallet_transactions</code> first. It can call <code>search_help_articles</code> afterwards to explain the decline code. Claude cannot see her account without tools, and <code>report_card_lost</code> is an unrelated action.</p>',
  },
  {
    q: 'The bank updates a help article. When does the assistant start using the new rule?',
    options: ['After Claude is retrained', 'On the next search after the index is rebuilt at service start-up', 'Never, because models remember old text', 'After 24 hours'],
    answer: 1,
    why: '<p>RAG searches your stored text on each question without changing the model. Once CardVault rebuilds its index from the edited Markdown file on start-up, the next search returns the new rule. No retraining or 24-hour wait is involved.</p>',
  },
  {
    q: 'Why did `toys/keyword_search.py` fail on “Can a top-up card go in my wallet?”',
    options: ['The question was too long', 'Word overlap checks spelling, not meaning, and “top-up” never appears in the prepaid article', 'Python sets cannot hold hyphens', '`sorted()` picked the lowest score first'],
    answer: 1,
    why: '<p>Counting shared words misses synonyms like “top-up” and “prepaid”, while rewarding common words like “a” and “card”. The question length is tiny, sets handle hyphens fine, and <code>reverse=True</code> sorts highest first.</p>',
  },
])}

${doIt({
  task: '<p>In <code>toys/keyword_search.py</code>, add a fourth article with id <code>"disputing-a-purchase"</code> and text <code>"Contact CardVault support within 60 days to dispute an unrecognised charge."</code>. Then call <code>print(search("How do I report fraud on my statement?"))</code>. Does keyword search find it?</p>',
  hint: '<p>Add one new key-value pair to <code>articles</code> and one new <code>print(search(…))</code> line at the bottom, then press <b>Run</b>.</p>',
  answer: '<p><code>reporting-a-card-lost</code> wins with score <code>2</code> (it shares “report” and “on”), while <code>disputing-a-purchase</code> scores <code>0</code> because “fraud” and “statement” do not appear in its text. Even when the right article exists, word matching misses it.</p>',
})}

${interview({
  say: '<p>“Our assistant answers bank policy questions with RAG. We keep 26 help articles and expose search as a read-only tool, so Claude decides when to search and can combine policy rules with customer API data in one turn. The system prompt tells it to answer only from retrieved text, admit when nothing matches, and cite the exact article title.”</p>',
  qa: [
    ['When would you choose RAG over fine-tuning?', '<p>Use RAG when facts change often or must be cited from an authoritative source, such as bank policies. Fine-tuning adjusts style or behaviour, is slow to update, and cannot point to the exact document behind an answer.</p>'],
    ['What are the two halves of a RAG system to test separately?', '<p>Retrieval (did search return the right passage?) and generation (did the model answer faithfully from that passage?). Testing retrieval alone is fast, free and deterministic.</p>'],
  ],
})}
`,
};
