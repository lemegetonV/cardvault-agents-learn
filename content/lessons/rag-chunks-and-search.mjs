import { code, keyIdea, mixUp, pyNote, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { chunkPipeline } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'You now know how embeddings compare meaning and how pgvector stores them. Follow CardVault’s real code from 26 Markdown files to the top 3 search results, and see why a fixed similarity cut-off fails on real customer questions.',
  body: `
<h2>A moment in the chat</h2>
<p>Watch two real searches from Claude Haiku testing: one valid policy question and one topic CardVault has no article for. Press <b>Next message</b>.</p>
${chat([
  ['you', 'What does token inactive mean?'],
  ['tool', 'search_help_articles', '{"query": "What does token inactive mean?"}', 'Top match: why-was-my-payment-declined (score 0.664, right section)'],
  ['bot', 'Token inactive means the card’s wallet token is no longer active, for example after it was removed or blocked. Source: Why was my payment declined?'],
  ['you', 'How do I change my card PIN?'],
  ['tool', 'search_help_articles', '{"query": "How do I change my card PIN?"}', 'Top match: adding-a-card (score 0.703, higher score, wrong topic)'],
  ['bot', 'I couldn’t find any help article about changing a card PIN, so I don’t have the bank’s steps for that.'],
], { play: true, caption: 'The scores are real; the replies are shortened. A wrong match (0.703) scored higher than a right match (0.664), and that one observation shapes how search works.' })}
<p>Embedding a whole help article as one vector blurs its topics together and wastes ${w('model tokens', 'tokens')} when sent to Claude. Instead, CardVault splits every article into smaller ${w('chunk', 'chunks')} and searches one section at a time.</p>

<h2>The idea in one picture</h2>
<p>Search has two separate phases: indexing all files once at start-up, then querying per customer message. Press <b>Start</b> to step through both.</p>
${walk({
  id: 'chunk-pipeline',
  svg: chunkPipeline(),
  steps: [
    { title: 'Chunk the Markdown', note: 'At start-up, 26 `.md` files are split at every `## ` heading into 74 chunks, keeping each article title and section heading with its body.' },
    { title: 'Embed and store', note: 'All 74 chunks are embedded on a worker thread (`asyncio.to_thread`) and written into `help_chunks` inside one Postgres transaction.' },
    { title: 'Embed and rank the query', note: 'During a chat, the question is embedded with the same model and SQL orders rows by cosine distance (`<=>`), taking `LIMIT 3`.' },
    { title: 'Let Claude judge', note: 'The top 3 sections and their scores go to Claude. Because nearest-neighbour search always returns 3 rows, Claude reads them and decides if any match.' },
  ],
})}

<h2>Try it small</h2>
<p>CardVault’s test endpoint <code>POST /test/help-search</code> runs retrieval directly with no model call. Here is its real output for the prepaid question (shortened to show the scores):</p>
${code({ title: 'POST /test/help-search {"query": "Can I add my prepaid card to the wallet?"} (real output)', lang: 'json', src: `
{"results": [
  {"article_id": "prepaid-cards", "title": "Prepaid cards and the wallet",
   "section": "Can I add a prepaid card?",
   "text": "No. Only credit and debit cards can be added to the checkout wallet. …",
   "score": 0.866},
  {"article_id": "adding-a-card", "section": "Steps", "score": 0.782, …},
  {"article_id": "prepaid-cards", "section": "Using a prepaid card", "score": 0.77, …}
]}
` })}
<p>Now compare the two real searches from the chat above:</p>
<ul>
<li>“What does token inactive mean?”: the right section (decline reasons) scored <strong>0.664</strong>.</li>
<li>“How do I change my card PIN?”: no article mentions PINs, yet the top match (adding a card) scored <strong>0.703</strong>.</li>
</ul>
${predict('Suppose you added a rule: “drop every search result with score below 0.70.” What happens to those two questions?', '<p>It hides the <b>right</b> answer for “token inactive” (0.664 &lt; 0.70) while still letting the <b>wrong</b> PIN match through (0.703 &gt; 0.70). That is why CardVault skips a fixed cut-off and lets Claude judge the top 3 texts.</p>')}

<h2>See it in CardVault</h2>
<p>CardVault’s articles have one idea per <code>##</code> section, so <code>help_articles.py</code> chunks along the author’s headings instead of cutting mid-sentence. It uses <code>@dataclass</code> from <a href="/learn/py-classes/">Classes, type hints and @</a>. Click the numbered stops.</p>
${codeWalk({
  title: 'app/services/agent/help_articles.py',
  src: `
@dataclass
class Chunk:
    article_id: str  # the file name without .md, for example "prepaid-cards"
    title: str  # the article's "# " heading
    section: str  # the section's "## " heading
    text: str  # the section's body

    def for_embedding(self) -> str:
        # The titles carry a lot of the meaning ("Prepaid cards and the wallet"), so they
        # are embedded together with the body.
        return f"{self.title}. {self.section}\\n{self.text}"


def load_chunks(folder: Path = HELP_DIR) -> list[Chunk]:
    """Read every article and split it into one chunk per \`\`##\`\` section."""
    chunks = []
    for path in sorted(folder.glob("*.md")):
        article = path.read_text(encoding="utf-8")
        title = article.splitlines()[0].removeprefix("# ").strip()
        for part in re.split(r"^## ", article, flags=re.MULTILINE)[1:]:
            section, _, body = part.partition("\\n")
            chunks.append(Chunk(path.stem, title, section.strip(), body.strip()))
    return chunks
`,
  notes: [
    ['def for_embedding(self)', '<p>Embeds title, section heading and body together. A heading called “Steps” means little alone; “Adding a card to the wallet. Steps” carries full context.</p>'],
    ['folder.glob("*.md")', '<p>Finds every Markdown file in <code>help/</code>; <code>path.stem</code> drops <code>.md</code> to make the <code>article_id</code>.</p>'],
    ['re.split(r"^## ",', '<p>Splits the text at every line starting with <code>## </code> (<code>re.MULTILINE</code> makes <code>^</code> match each line start). <code>[1:]</code> skips the top <code># Title</code> piece.</p>'],
    ['section, _, body = part.partition', '<p><code>partition("\\n")</code> splits once at the first newline into heading, newline (discarded as <code>_</code>) and body.</p>'],
  ],
})}
<p>At start-up, <code>start()</code> rebuilds the whole table inside one transaction (from <a href="/learn/svc-postgres/">Postgres: the agent’s memory and records</a>), and <code>search()</code> queries it per question:</p>
${codeWalk({
  title: 'app/services/agent/help_articles.py',
  src: `
    _model = TextEmbedding(EMBEDDING_MODEL, cache_dir=MODEL_DIR)
    chunks = load_chunks()
    vectors = await asyncio.to_thread(embed, [c.for_embedding() for c in chunks])
...
    async with db.transaction() as s:
        await s.execute(help_chunks.delete())
        await s.execute(help_chunks.insert(), rows)
    log.info("help index built", extra={"chunks": len(rows)})
...
    [vector] = await asyncio.to_thread(embed, [query])
    distance = help_chunks.c.embedding.cosine_distance(vector)
    async with _db.session() as s:
        rows = (
            await s.execute(
                sa.select(
                    help_chunks.c.article_id,
                    help_chunks.c.title,
                    help_chunks.c.section,
                    help_chunks.c.text,
                    distance.label("distance"),
                )
                .order_by(distance, help_chunks.c.chunk_id)
                .limit(top_k)
            )
        ).all()
`,
  notes: [
    ['await asyncio.to_thread(embed, [c.for_embedding()', '<p>Embedding is pure CPU work with no network wait. Running it directly would freeze the event loop from <a href="/learn/svc-async/">Async Python: serving many chats at once</a>, so <code>asyncio.to_thread</code> runs it on a separate thread.</p>'],
    ['help_chunks.delete()', '<p>Clears and reloads all 74 rows in one transaction so a live search never sees an empty or half-built table. The model files are baked into the Docker image, so boot needs no internet.</p>'],
    ['[vector] = await asyncio.to_thread(', '<p>Square brackets unpack a one-item list into <code>vector</code>.</p>'],
    ['.cosine_distance(vector)', '<p>pgvector’s Python helper for <code>&lt;=&gt;</code>.</p>'],
    ['.order_by(distance, help_chunks.c.chunk_id)', '<p>Closest first, breaking exact ties by <code>chunk_id</code> so ordering never wobbles. <code>top_k</code> defaults to 3.</p>'],
  ],
})}
${pyNote('<p><code>sa.select(…).order_by(…).limit(…)</code> is <strong>method chaining</strong>: each call returns a new query with one more clause, reading top to bottom like SQL.</p>')}
<p>Finally, the tool wrapper in <code>tools.py</code> trims and caps the query before calling <code>help_articles.search</code>:</p>
${codeWalk({
  title: 'app/services/agent/tools.py',
  src: `
async def search_help_articles(token: str, query: str) -> dict:
    """Help articles are public, so the token is not needed; every tool takes it anyway."""
    query = query.strip()[:300]
    if not query:
        return {"error": "INVALID_TOOL_INPUT", "message": "The query is empty"}
    return {"results": await help_articles.search(query)}
`,
  notes: [
    ['token: str', '<p>Every tool shares the same calling convention even though help articles are public.</p>'],
    ['query = query.strip()[:300]', '<p>Removes outer spaces and enforces the 300-character limit in code as well as in the schema.</p>'],
  ],
})}
${mixUp('<p>“The top search result is always relevant.” Nearest-neighbour search always returns the closest 3 rows it has, even when nothing matches. Always design for “no good answer”, either by letting the model judge, tuning a threshold on labelled data, or adding a re-ranker (a second, slower model that re-scores the few candidates against the question).</p>')}
${keyIdea('<p>Split documents along natural boundaries, embed titles with each chunk, offload CPU embedding with <code>asyncio.to_thread</code>, and return the top 3 results with scores so the model judges relevance.</p>')}
${testerEye('<p>Call <code>POST /test/help-search</code> with real customer phrasings and check whether the expected article lands first or in the top 3. Include unanswerable questions too. Those hit rates become your retrieval metrics in the evaluation module.</p>')}

${checkYourself([
  {
    q: 'Why does CardVault embed “title. section + body” instead of the body alone?',
    options: ['To save database space', 'Headings carry crucial context that short sections like “Steps” lack on their own', 'Postgres refuses rows without titles', 'Claude cannot read body text'],
    answer: 1,
    why: '<p>Adding the article title and section heading shifts the vector towards the right topic. It adds a few words rather than saving space, Postgres has no such rule, and Claude reads body text normally.</p>',
  },
  {
    q: 'Why does `help_articles.py` run `embed()` through `asyncio.to_thread`?',
    options: ['It makes cosine similarity more accurate', 'Embedding is CPU-bound work that would otherwise block the async event loop for other customers', 'pgvector only accepts vectors created on a thread', 'It enables a GPU'],
    answer: 1,
    why: '<p>An async event loop only switches tasks at <code>await</code>; CPU-heavy embedding has none, so moving it to a thread keeps other chats responsive. It changes neither accuracy, pgvector compatibility nor GPU usage.</p>',
  },
  {
    q: 'A customer asks something no help article covers. What does `help_articles.search()` return?',
    options: ['An empty list', 'A 404 error', 'The 3 nearest sections anyway, with their scores', 'All 74 sections'],
    answer: 2,
    why: '<p><code>ORDER BY distance LIMIT 3</code> always returns 3 rows (the nearest of whatever exists), never an empty list, 404 or all 74 chunks. That is why the prompt tells Claude to admit when none apply.</p>',
  },
])}

${doIt({
  task: '<p>With CardVault running locally (<a href="/learn/setup-local/">Run CardVault on your laptop</a>), call <code>POST /test/help-search</code> with <code>{"query": "Can a top-up card go in my wallet?"}</code> and check which <code>article_id</code> comes first and what score it gets.</p>',
  hint: '<p>Send a <code>curl</code> POST to <code>localhost:8006/test/help-search</code> with <code>-H "content-type: application/json"</code>. It needs no customer token, but like every <code>/test</code> endpoint it needs the test key: add <code>-H "X-Test-Key: …"</code> with the <code>TEST_KEY</code> value from your <code>.env</code>.</p>',
  answer: '<pre><code>curl -s -X POST localhost:8006/test/help-search \\\n  -H "X-Test-Key: …" \\\n  -H "content-type: application/json" \\\n  -d \'{"query": "Can a top-up card go in my wallet?"}\'</code></pre><p>Look for <code>"article_id": "prepaid-cards"</code> at the top of <code>results</code> with three ranked sections and their <code>score</code> values, confirming retrieval works without calling Claude.</p>',
})}

${interview({
  say: '<p>“We chunk articles by Markdown heading so each chunk holds one idea, embed the title and section heading with the body, and rebuild the table in one transaction at start-up. Embedding runs inside asyncio.to_thread so it never blocks the event loop. Search orders by cosine distance for the top 3, and because real irrelevant queries can outscore relevant ones, we let Claude judge relevance rather than using a fixed cut-off.”</p>',
  qa: [
    ['How do you decide chunk size and boundaries?', '<p>Follow natural document structure when it exists, such as headings. Otherwise pick a fixed size of a few hundred tokens with some overlap so sentences are not severed, then tune it against a retrieval test set.</p>'],
    ['Why not filter results with a hard similarity threshold like 0.7?', '<p>Scores vary by phrasing and topic: in our own tests a valid decline-code match scored 0.664 while an unanswerable PIN question scored 0.703. You either tune a threshold on labelled data, add a re-ranker, or let the model reject irrelevant passages.</p>'],
  ],
})}
`,
};
