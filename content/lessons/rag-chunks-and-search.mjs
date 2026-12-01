import { code, lines, keyIdea, mixUp, pyNote, testerEye, checkYourself, interview } from '../../src/components.mjs';

export default {
  minutes: 11,
  lede: 'You now know what embeddings are and where CardVault keeps them. This lesson follows the real code from the Markdown files to an answer: how the articles are cut into pieces, how the index is built when the service starts, and how a search turns a question into the three closest sections. It ends with an honest look at what the scores can and cannot tell you.',
  youWill: 'You will be able to explain why documents are chunked, read CardVault’s index-building and search code, and say why a fixed score cut-off would not work here.',
  body: `
<h2>Why cut articles into chunks</h2>
<p>You could embed each whole article as one vector. But an article covers several things (the prepaid article has a section on adding and one on using the card), and one vector for all of it blurs them together. Sending whole articles to the model also costs more tokens than it needs. So documents are split into <strong>chunks</strong>, and each chunk is embedded and searched on its own.</p>
<p>Choosing chunk boundaries is a real design decision. Fixed sizes (say 500 characters) are simple but can cut a sentence in half. CardVault’s help articles are written with one idea per <code>##</code> section, so it uses the author’s own boundaries: one section, one chunk.</p>
${code({ title: 'app/services/agent/help_articles.py', src: `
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
` })}
${lines([
  ['@dataclass class Chunk:', '<p>A <strong>dataclass</strong> is a class that mainly holds values. Python writes the <code>__init__</code> for you from the listed fields, so <code>Chunk("prepaid-cards", "Prepaid cards and the wallet", "Can I add a prepaid card?", "No. Only…")</code> just works.</p>'],
  ['def for_embedding(self)', '<p>The text that gets embedded is the title, the section heading and the body together. A section called “Steps” means little alone; “Adding a card to the wallet. Steps” means a lot.</p>'],
])}
${code({ title: 'app/services/agent/help_articles.py', src: `
    for path in sorted(folder.glob("*.md")):
        article = path.read_text(encoding="utf-8")
        title = article.splitlines()[0].removeprefix("# ").strip()
        for part in re.split(r"^## ", article, flags=re.MULTILINE)[1:]:
            section, _, body = part.partition("\\n")
            chunks.append(Chunk(path.stem, title, section.strip(), body.strip()))
` })}
${lines([
  ['folder.glob("*.md")', '<p>Every Markdown file in the <code>help</code> folder. <code>path.stem</code> is the file name without <code>.md</code>, which becomes the article id.</p>'],
  ['re.split(r"^## ", article, flags=re.MULTILINE)[1:]', '<p>Cuts the article at every line that starts with <code>## </code>. <code>MULTILINE</code> makes <code>^</code> mean “start of any line”. <code>[1:]</code> drops the first piece, which is the <code># Title</code> before any section.</p>'],
  ['section, _, body = part.partition("\\n")', '<p>Splits at the first newline into three parts: the heading line, the newline itself (ignored as <code>_</code>) and the rest, the body.</p>'],
])}

<h2>Building the index at start-up</h2>
<p>When agent-service starts, it loads the model and rebuilds the whole table from the files:</p>
${code({ title: 'app/services/agent/help_articles.py', src: `
    _model = TextEmbedding(EMBEDDING_MODEL, cache_dir=MODEL_DIR)
    chunks = load_chunks()
    vectors = await asyncio.to_thread(embed, [c.for_embedding() for c in chunks])
...
    async with db.transaction() as s:
        await s.execute(help_chunks.delete())
        await s.execute(help_chunks.insert(), rows)
    log.info("help index built", extra={"chunks": len(rows)})
` })}
${lines([
  ['await asyncio.to_thread(embed, …)', '<p>Embedding is heavy CPU work with no waiting on a network. Run directly, it would freeze the event loop from the async lessons, and no other request could be served meanwhile. <code>to_thread</code> runs it on a separate thread and lets the loop carry on.</p>'],
  ['help_chunks.delete() … insert(), rows', '<p>Empty the table and insert every chunk, inside one transaction, so a search never sees a half-built index. With 74 chunks this takes a second or two.</p>'],
])}
<p>The log line on a real start-up reads <code>"msg": "help index built", "chunks": 74</code>. The model files are downloaded once when the Docker image is built, so starting the service needs no internet.</p>

<h2>One search</h2>
${code({ title: 'app/services/agent/help_articles.py', src: `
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
` })}
${lines([
  ['[vector] = await …', '<p><code>embed</code> returns a list of vectors; the square brackets unpack a list that must hold exactly one item into <code>vector</code>.</p>'],
  ['.cosine_distance(vector)', '<p>pgvector’s Python helper for the <code>&lt;=&gt;</code> operator you met in SQL. SQLAlchemy turns this into <code>embedding &lt;=&gt; :vector</code>.</p>'],
  ['.order_by(distance, help_chunks.c.chunk_id).limit(top_k)', '<p>Closest first; if two distances are equal, the lower id wins, so results are always in the same order. <code>top_k</code> is 3.</p>'],
])}
${pyNote('<p><code>sa.select(…).order_by(…).limit(…)</code> is <strong>method chaining</strong>: each method returns a new query with one more clause, so you can read it top to bottom like the SQL it becomes.</p>')}
<p>The tool itself is a thin wrapper that tidies the query and puts the results under <code>"results"</code>:</p>
${code({ title: 'app/services/agent/tools.py', src: `
async def search_help_articles(token: str, query: str) -> dict:
    """Help articles are public, so the token is not needed; every tool takes it anyway."""
    query = query.strip()[:300]
    if not query:
        return {"error": "INVALID_TOOL_INPUT", "message": "The query is empty"}
    return {"results": await help_articles.search(query)}
` })}
<p>The test endpoint <code>POST /test/help-search</code> runs the same search without the model. Real output, shortened to the first result:</p>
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

<h2>What scores can and cannot tell you</h2>
<p>It is tempting to add a rule like “ignore results below 0.7”. These two real searches, from the real-model check, show why CardVault does not:</p>
<ul>
<li>“What does token inactive mean?”: the right section (the decline reasons) scored <strong>0.664</strong>.</li>
<li>“How do I change my card PIN?”: no article is about PINs, yet the top result (adding a card) scored <strong>0.703</strong>.</li>
</ul>
<p>The wrong match scored higher than the right one. Any fixed cut-off would either drop the token answer or keep the PIN noise. So CardVault always returns the top 3 with their scores and text, and the prompt makes the model judge whether they actually answer the question. In both cases it judged correctly.</p>
${mixUp('<p>“The top result is always relevant.” Nearest-neighbour search always returns <em>something</em>: the nearest of whatever exists, even when nothing is close. Relevance needs a judgement on top, by the model, a cut-off tuned on real questions, or a second “re-ranking” model. A search with no good answer is a case you must design for.</p>')}

${keyIdea('<p>Articles are cut into one chunk per section, embedded with their titles, and stored at start-up. A search embeds the question, orders the chunks by cosine distance in SQL and returns the top 3 with their scores. Scores are useful for ranking, but not as a fixed yes/no threshold, so the model reads the text and decides.</p>')}

${testerEye('<p>Retrieval can be tested without any model: send questions to <code>/test/help-search</code> and check the expected article is in the results. Build a list of real customer phrasings, including ones with no answer, and track how often the right article is first or in the top 3. That number is a <strong>retrieval metric</strong>, and the evaluation lessons build on it.</p>')}

${checkYourself([
  {
    q: 'Why does CardVault embed “title. section + body” rather than the body alone?',
    options: ['To save space', 'Headings carry meaning a short body lacks, such as which feature a “Steps” section is about', 'Postgres requires titles', 'The model cannot read bodies'],
    answer: 1,
    why: '<p>A section body like “Choose Add to wallet…” is clearer with “Adding a card to the wallet. Steps” in front of it. The extra words move its vector towards the right questions.</p>',
  },
  {
    q: 'Why is the embedding run with asyncio.to_thread?',
    options: ['It makes the maths more accurate', 'It is CPU work that would otherwise block the event loop and stall every other request', 'Threads are required by pgvector', 'To use the GPU'],
    answer: 1,
    why: '<p>The event loop only switches tasks at an <code>await</code>. Pure CPU work has none, so it runs in a thread while the loop keeps serving other customers.</p>',
  },
  {
    q: 'A question has no matching article. What does the search return?',
    options: ['An empty list', 'An error', 'The 3 nearest sections anyway, probably with lowish scores', 'Every section'],
    answer: 2,
    why: '<p>Nearest-neighbour search always returns the nearest items. That is why the prompt tells the model to say it does not know when none of the results is about the question.</p>',
  },
])}

${interview({
  say: `<p>“We chunk by section, since our articles are written one idea per section, and embed each chunk with its titles. The index is rebuilt at start-up in one transaction. A search embeds the query, orders by cosine distance in pgvector and returns the top 3 with scores. We found a fixed score threshold doesn’t separate relevant from irrelevant, so the model judges relevance and is told to say when nothing matches.”</p>`,
  qa: [
    ['How do you choose a chunk size?', '<p>Follow the document’s own structure when it has one; otherwise use a size that keeps one idea per chunk, often a few hundred tokens with some overlap. Then measure retrieval on real questions and adjust. Too big blurs topics; too small loses context.</p>'],
    ['How would you handle questions with no good answer?', '<p>Design for them explicitly: have the model say it does not know, include such questions in the test set, and consider a tuned threshold or a re-ranker if the model struggles.</p>'],
  ],
})}
`,
};
