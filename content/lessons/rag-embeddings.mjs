import { code, keyIdea, mixUp, pyNote, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { meaningMap } from '../diagrams/agents.mjs';

export default {
  minutes: 9,
  lede: 'Keyword search missed “top-up card” because it compared spelling instead of meaning. An embedding fixes that by turning text into a list of numbers that places similar meanings close together. Try cosine similarity in plain Python, run CardVault’s local embedding model, and see how pgvector searches those numbers in Postgres.',
  body: `
<h2>A moment in the chat</h2>
<p>alice uses her own everyday words, never the word “prepaid”. Press <b>Next message</b>.</p>
${chat([
  ['you', 'Can a top-up card go in my wallet?'],
  ['tool', 'search_help_articles', '{"query": "Can a top-up card go in my wallet?"}', 'Top match: prepaid-cards (meaning match, zero word overlap on "top-up")'],
  ['bot', 'No, prepaid cards cannot be added to the checkout wallet. Only credit and debit cards are supported. Source: Prepaid cards and the wallet'],
], { play: true, caption: 'With embeddings, “top-up card” lands beside “prepaid card” even though the spellings share nothing.' })}
<p>An <strong>embedding model</strong> reads text and returns a fixed-length list of numbers called an ${w('embedding')} (or <strong>vector</strong>). CardVault’s model returns <strong>384 numbers</strong> for every text. A single number has no human label; what matters is direction. Texts with similar meanings point in similar directions.</p>

<h2>The idea in one picture</h2>
<p>Press <b>Start</b> to place three help articles on a 2-D sketch, then see where two customer questions land.</p>
${walk({
  id: 'meaning-map',
  svg: meaningMap(),
  steps: [
    { title: 'Place the articles', note: 'Each help article becomes a point. Different topics sit far apart.' },
    { title: 'Place the questions', note: 'Each question becomes a point with the same model. “Top-up card” lands next to prepaid cards, and “logged out” lands next to sessions.' },
  ],
  caption: 'A 2-D sketch of 384-number vectors: close together means similar meaning.',
})}
<p>An embedding model is tiny compared with Claude. It never writes replies. CardVault’s model (<code>BAAI/bge-small-en-v1.5</code>, about 65 MB) runs locally on CPU inside <code>agent-service</code> with no API key.</p>

<h2>Try it small</h2>
<p>Real embeddings have <strong>384 numbers</strong>. To see the maths clearly in your browser, <code>toys/rag_vectors.py</code> uses hand-made 3-number vectors for four short help texts and one question. One Python built-in comes back from What a language model is: <code>zip(a, b)</code> pairs up matching items from two lists (first with first, second with second).</p>
${runPy({
  file: 'rag_vectors.py',
  output: `Can a top-up card go in my wallet?
0.991  Prepaid cards cannot go in the wallet.
0.982  Add a credit or debit card in Wallet.
0.185  A session ends after 15 idle minutes.
0.165  Report a lost card on the Cards page.`,
  task: '<p>Change <code>q_vec</code> to <code>[0.05, 0.90, 0.05]</code> (a question about a lost card) and press <b>Run</b>. Watch “Report a lost card on the Cards page.” jump to first place.</p>',
})}
${pyNote('<p><strong>Cosine similarity</strong> measures the angle between two vectors: <code>1.0</code> means the exact same direction, near <code>0</code> means unrelated. Because <code>cosine()</code> divides by both lengths (<code>math.sqrt</code>), scaling a vector up does not change its angle. Many real models already return length-1 vectors, so cosine similarity simplifies to the dot product alone (multiply the matching numbers of the two lists and add up the results). <strong>Cosine distance</strong> is <code>1 − cosine similarity</code>, where smaller is closer.</p>', 'Maths note')}
${predict('In `toys/rag_vectors.py`, suppose you multiply every number in `q_vec` by 10 (`[9.0, 0.5, 1.2]`). How do the scores change?', '<p>They do <b>not</b> change at all. Cosine similarity compares direction, not length, so dividing by <code>len_a</code> cancels the factor of 10.</p>')}
<p>Now compare that 3-number toy with CardVault’s real 384-number model in <code>toys/embeddings.py</code> (using <code>fastembed</code>, which runs on your laptop rather than in the browser). Notice the dictionary comprehension <code>{k: v for …}</code>, the dictionary version of list comprehensions from <a href="/learn/py-data/">Dictionaries and lists</a>:</p>
${runPy({
  file: 'embeddings.py',
  output: `384 [-0.062, -0.067, -0.027, 0.002]
Can a top-up card go in my wallet? [('prepaid-cards', 0.74), ('reporting-a-card-lost', 0.651), ('session-timeout', 0.484)]
Why was I logged out? [('session-timeout', 0.645), ('reporting-a-card-lost', 0.596), ('prepaid-cards', 0.525)]`,
  local: 'Runs on your laptop: pip install fastembed, then python3 toys/embeddings.py',
})}
<p>Both questions now put the right article first with zero keyword tricks. Notice the gap is modest (<code>0.74</code> vs <code>0.651</code>): scores are relative, which becomes crucial in <a href="/learn/rag-chunks-and-search/">Chunking and search</a>.</p>

<h2>See it in CardVault</h2>
<p>CardVault stores its 74 embedded sections inside Postgres using <strong>pgvector</strong>, an extension that adds a <code>vector</code> column type and distance operators. Click the numbered stops.</p>
${codeWalk({
  title: 'app/services/agent/models.py',
  src: `
EMBEDDING_SIZE = 384  # numbers per vector for the embedding model in help_articles.py

help_chunks = sa.Table(
    "help_chunks",
    metadata,
    sa.Column("chunk_id", sa.BigInteger, sa.Identity(), primary_key=True),
    sa.Column("article_id", sa.String(80), nullable=False),
    sa.Column("title", sa.Text, nullable=False),
    sa.Column("section", sa.Text, nullable=False),
    sa.Column("text", sa.Text, nullable=False),
    sa.Column("embedding", Vector(EMBEDDING_SIZE), nullable=False),
)
`,
  notes: [
    ['EMBEDDING_SIZE = 384', '<p>Fixed length matching <code>BAAI/bge-small-en-v1.5</code>. Postgres refuses any vector of another length, preventing mixed models.</p>'],
    ['sa.Column("text",', '<p>The plain words live beside the vector. Vectors cannot be turned back into text; Claude needs the stored words to answer.</p>'],
    ['Vector(EMBEDDING_SIZE)', '<p>The column type from the <code>pgvector</code> Python package.</p>'],
  ],
})}
${codeWalk({
  title: 'app/services/agent/migrations/versions/0003_help_chunks.py',
  src: `
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
...
        # No vector index: an exact scan of about 75 rows is faster than any index. An HNSW
        # index (vector_cosine_ops) pays off at thousands of rows.
        sa.Column("embedding", Vector(384), nullable=False),
`,
  notes: [
    ['CREATE EXTENSION IF NOT EXISTS vector', '<p>Turns pgvector on inside the agent database before creating the table.</p>'],
    ['No vector index:', '<p>With 74 rows, scanning every row exactly is faster than maintaining an approximate index like HNSW (a fast index that finds near neighbours without comparing every row), which pays off at thousands of rows.</p>'],
  ],
})}
<p>In SQL, <code>&lt;=&gt;</code> is pgvector’s cosine distance operator. Here is a real nearest-neighbour query on a local CardVault database:</p>
${code({ title: 'psql, in the agent database (real output, local CardVault)', lang: 'text', src: `
agent=# SELECT article_id, section, vector_dims(embedding) AS numbers FROM help_chunks ORDER BY chunk_id LIMIT 3;
  article_id   |        section         | numbers
---------------+------------------------+---------
 adding-a-card | Steps                  |     384
 adding-a-card | Pending, then enrolled |     384
 adding-a-card | If adding fails        |     384

agent=# SELECT b.article_id, b.section, round((1 - (a.embedding <=> b.embedding))::numeric, 3) AS score
        FROM help_chunks a, help_chunks b WHERE a.section = 'Can I add a prepaid card?'
        ORDER BY a.embedding <=> b.embedding LIMIT 4;
        article_id        |              section              | score
--------------------------+-----------------------------------+-------
 prepaid-cards            | Can I add a prepaid card?         | 1.000
 which-cards-can-be-added | The rules                         | 0.854
 prepaid-cards            | Using a prepaid card              | 0.852
 which-cards-can-be-added | Seeing why a card cannot be added | 0.791
` })}
${mixUp('<p>“You must add a specialised vector database for RAG.” Often you do not. When you already run Postgres and have hundreds or thousands of chunks, pgvector keeps text, metadata and vectors in one database with ordinary backups and SQL. Dedicated vector databases earn their keep at much larger scale.</p>')}
${keyIdea('<p>An embedding turns text into a 384-number vector so similar meanings point in similar directions. Storing text and vector side by side in Postgres lets pgvector’s <code>&lt;=&gt;</code> operator find the nearest sections with plain SQL.</p>')}
${testerEye('<p>Embeddings are deterministic: the same text and model always produce the exact same vector, so retrieval tests are repeatable. If you change the embedding model, every stored vector and score shifts, so pin the model name and re-run retrieval checks.</p>')}

${checkYourself([
  {
    q: 'Two texts have a cosine similarity of 0.95. What does that tell you?',
    options: ['They share 95% of their words', 'Their meanings are very close according to this embedding model', 'One text is 95% as long as the other', 'They live in the same database row'],
    answer: 1,
    why: '<p>Cosine similarity compares vector directions, which reflect learned meaning rather than shared spelling or text length, and has nothing to do with database storage.</p>',
  },
  {
    q: 'In pgvector, which row comes first with `ORDER BY embedding <=> query`?',
    options: ['The least similar section', 'The closest section, because `<=>` returns cosine distance where smaller is closer', 'A random section', 'The newest section'],
    answer: 1,
    why: '<p><code>&lt;=&gt;</code> is cosine distance (<code>1 − similarity</code>), so sorting ascending puts the smallest distance (closest meaning) first. The other options ignore how distance sorting works.</p>',
  },
  {
    q: 'Why does `help_chunks` store the section `text` alongside `embedding`?',
    options: ['To make the table larger', 'You cannot reconstruct words from a vector, and Claude needs the text to answer', 'Postgres requires text to store vectors', 'It stores only the vector, not the text'],
    answer: 1,
    why: '<p>Vectors find the nearest rows, while the stored text is what gets sent to Claude. Postgres does not require text alongside vectors, and the table clearly has a <code>text</code> column.</p>',
  },
])}

${doIt({
  task: '<p>In <code>toys/rag_vectors.py</code>, change the <code>print</code> loop so it prints <b>cosine distance</b> (<code>1 - score</code>) alongside similarity, and verify that the best match has the <i>smallest</i> distance.</p>',
  hint: '<p>Compute <code>dist = 1 - score</code> inside the final <code>for</code> loop and include <code>{dist:.3f}</code> in the f-string.</p>',
  answer: '<pre><code>for score, text in sorted(scores, reverse=True):\n    print(f"sim={score:.3f}  dist={1 - score:.3f}  {text}")</code></pre><p>The top result prints <code>sim=0.991  dist=0.009</code>, matching how pgvector’s <code>ORDER BY embedding &lt;=&gt; query</code> puts the smallest distance first.</p>',
})}

${interview({
  say: '<p>“We embed each help-article section locally with a 384-dimension CPU model and store the text and vector together in Postgres with pgvector. Searching embeds the question the same way and orders by cosine distance. At 74 chunks an exact scan beats an index; we would add an HNSW index once we reach thousands of chunks.”</p>',
  qa: [
    ['Why choose pgvector instead of a dedicated vector database?', '<p>We already operate Postgres, so text, metadata and vectors share one transactional store, one backup pipeline and plain SQL filtering. Dedicated vector databases pay off at much larger scale or specialised workloads.</p>'],
    ['What happens if you swap to a different embedding model?', '<p>Every stored vector must be recomputed because vectors from different models live in different spaces and may even have different lengths. You must also re-measure retrieval quality.</p>'],
  ],
})}
`,
};
