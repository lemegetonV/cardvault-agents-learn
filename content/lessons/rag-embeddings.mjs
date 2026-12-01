import { code, lines, terminal, figure, keyIdea, mixUp, pyNote, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { meaningMap } from '../diagrams/agents.mjs';

export default {
  minutes: 11,
  lede: 'The keyword search in the last lesson failed because customers and authors use different words for the same thing. An embedding fixes that by turning text into numbers that capture its meaning, so “top-up card” lands next to “prepaid card”. This lesson shows embeddings in a tiny toy, then where CardVault keeps them: in Postgres, with the pgvector extension.',
  youWill: 'You will be able to explain what an embedding is, how similarity between two of them is measured, and how CardVault stores and searches them with pgvector.',
  body: `
<h2>What an embedding is</h2>
<p>An <strong>embedding model</strong> reads a piece of text and returns a fixed-length list of numbers, called a <strong>vector</strong>. The model you use in CardVault returns 384 numbers for any text, short or long. On its own, a single number means nothing you could name. What matters is how vectors compare: the model was trained so that texts with similar meaning get vectors that point in similar directions.</p>
${figure({ svg: meaningMap(), narrow: true, caption: 'A sketch in two dimensions. Real embeddings have 384, but the idea is the same: similar meaning, nearby points.' })}
<p>An embedding model is much smaller than a chat model like Claude. It does not write anything; it only turns text into vectors. CardVault’s runs on an ordinary CPU inside the agent service, with no API key and no network once it is downloaded.</p>

<h2>Toy first: the same three articles, by meaning</h2>
<p>This toy uses <code>fastembed</code>, the same library and model as CardVault. Install it with <code>pip install fastembed</code>; the first run downloads the model, about 65 MB.</p>
${code({ title: 'toys/embeddings.py', src: `
from fastembed import TextEmbedding

articles = {
    "prepaid-cards": "Prepaid cards cannot be added to the checkout wallet. Only credit and debit cards.",
    "reporting-a-card-lost": "Report a lost or stolen card on the Cards page. It is blocked at once.",
    "session-timeout": "A session lasts 15 minutes. You are signed out if you do nothing.",
}

model = TextEmbedding("BAAI/bge-small-en-v1.5")


def embed(text):
    return list(model.embed([text]))[0]  # a numpy array of 384 numbers


def similarity(a, b):
    # Cosine similarity. These vectors have length 1, so it is just the dot product:
    # multiply the numbers pair by pair and add them up.
    return float(sum(x * y for x, y in zip(a, b)))


vectors = {article_id: embed(text) for article_id, text in articles.items()}

vector = embed("Can a top-up card go in my wallet?")
print(len(vector), [round(float(n), 3) for n in vector[:4]])
for question in ["Can a top-up card go in my wallet?", "Why was I logged out?"]:
    q = embed(question)
    scores = {article_id: round(similarity(q, v), 3) for article_id, v in vectors.items()}
    print(question, sorted(scores.items(), key=lambda pair: pair[1], reverse=True))
` })}
${terminal([['python embeddings.py', `384 [-0.062, -0.067, -0.027, 0.002]
Can a top-up card go in my wallet? [('prepaid-cards', 0.74), ('reporting-a-card-lost', 0.651), ('session-timeout', 0.484)]
Why was I logged out? [('session-timeout', 0.645), ('reporting-a-card-lost', 0.596), ('prepaid-cards', 0.525)]`]], 'Terminal (real output)')}
${lines([
  ['model.embed([text])', '<p>Takes a <em>list</em> of texts and gives back one vector per text. <code>list(…)[0]</code> takes the first (and only) one.</p>'],
  ['sum(x * y for x, y in zip(a, b))', '<p><code>zip</code> pairs the two vectors’ numbers up: first with first, second with second. Each pair is multiplied and the 384 products are added. That total is the similarity.</p>'],
  ['{article_id: embed(text) for … in articles.items()}', '<p>A <strong>dictionary comprehension</strong>: builds a new dictionary in one line, here article id to vector. It is the dictionary version of the list comprehensions from the Python lessons.</p>'],
])}
<p>The top-up question now finds the prepaid article first, with no shared words, and the logged-out question finds the session article on meaning rather than on the word “out”. Notice the scores: the right article wins, but by less than you might expect (0.74 against 0.651). Similarity scores are relative. That matters in the next lesson.</p>
${pyNote('<p><strong>Cosine similarity</strong> measures the angle between two vectors: 1 means the same direction (same meaning), around 0 means unrelated. Many embedding models, this one included, return vectors of length 1, and then the cosine is simply the dot product computed above. Distance is the opposite view: <em>cosine distance</em> = 1 − cosine similarity, so smaller is closer.</p>', 'Maths note')}

<h2>Where CardVault keeps the vectors: pgvector</h2>
<p>CardVault splits its 26 articles into 74 sections and embeds each one. Those vectors need to live somewhere searchable. Specialised “vector databases” exist, but CardVault already runs Postgres, and <strong>pgvector</strong> is an extension that teaches Postgres a <code>vector</code> column type and distance operators. One database for everything, searched with ordinary SQL.</p>
${code({ title: 'app/services/agent/models.py', src: `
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
` })}
${lines([
  ['Vector(EMBEDDING_SIZE)', '<p>The column type from the <code>pgvector</code> Python package. Postgres stores exactly 384 numbers per row and refuses any other length, so a vector from a different model cannot sneak in.</p>'],
  ['"text", "title", "section"', '<p>The words themselves are stored next to the vector, because the model needs to read the text; the vector is only for finding it.</p>'],
])}
<p>The migration turns the extension on and adds the table. Note the comment about indexes:</p>
${code({ title: 'app/services/agent/migrations/versions/0003_help_chunks.py', src: `
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
...
        # No vector index: an exact scan of about 75 rows is faster than any index. An HNSW
        # index (vector_cosine_ops) pays off at thousands of rows.
        sa.Column("embedding", Vector(384), nullable=False),
` })}
<p>Here is the table in the running database, and a nearest-neighbour search written by hand in SQL. <code>&lt;=&gt;</code> is pgvector’s cosine distance operator; this query asks which sections are closest to the “Can I add a prepaid card?” section:</p>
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
<p>The section is closest to itself (score 1.000, as it should be), then to the general wallet rules and the rest of the prepaid article. That is the whole search: order by distance, take the first few.</p>
${mixUp('<p>“A vector database is a different kind of database you must add.” Often it is not. For a few thousand documents, Postgres with pgvector is plenty, and your text, metadata and vectors stay in one place you already back up. Dedicated vector databases earn their place at much larger scale. An index such as HNSW makes search approximate but fast; with 74 rows, an exact scan is faster still, which is why CardVault has none.</p>')}

${keyIdea('<p>An embedding turns text into a vector of numbers so that similar meanings sit close together; cosine similarity measures how close. CardVault embeds each help section with a small local model and stores text and vector side by side in Postgres, where pgvector’s <code>&lt;=&gt;</code> operator finds the nearest sections with plain SQL.</p>')}

${testerEye('<p>Embeddings are deterministic: the same text and model give the same vector every time, so search results can be checked exactly in ordinary tests. Change the model, though, and every vector and score changes, so pin the model name and re-run your retrieval checks when you change it.</p>')}

${checkYourself([
  {
    q: 'Two texts have a cosine similarity of 0.95. What does that tell you?',
    options: ['They share 95% of their words', 'Their meanings are very close, according to this model', 'One is 95% as long as the other', 'They are in the same database row'],
    answer: 1,
    why: '<p>Similarity compares the directions of the two vectors, which the model learned to align for similar meanings. It says nothing directly about shared words or length.</p>',
  },
  {
    q: 'In pgvector, which comes first with ORDER BY embedding <=> query?',
    options: ['The least similar section', 'The closest section, because <=> is a distance and smaller is closer', 'A random section', 'The newest section'],
    answer: 1,
    why: '<p><code>&lt;=&gt;</code> returns cosine distance (1 − similarity). Ordering by it ascending puts the smallest distance, the closest meaning, first.</p>',
  },
  {
    q: 'Why does help_chunks store the section text as well as the vector?',
    options: ['To make the table bigger', 'The vector finds the section, but the model needs the words to answer', 'Postgres needs text to index vectors', 'It does not'],
    answer: 1,
    why: '<p>You cannot turn a vector back into text. The search uses vectors; what goes to the model is the stored text.</p>',
  },
])}

${interview({
  say: `<p>“We embed each help-article section with a small local model, 384 dimensions, and store the text and vector together in Postgres with pgvector. A search embeds the question the same way and orders by cosine distance. At our size an exact scan is fine; we’d add an HNSW index at thousands of chunks.”</p>`,
  qa: [
    ['Why use pgvector rather than a dedicated vector database?', '<p>We already run Postgres, so text, metadata and vectors live in one place with transactions, backups and SQL filters. A dedicated vector database makes sense at much larger scale or when you need its specialised features.</p>'],
    ['What happens if you change the embedding model?', '<p>All vectors must be recomputed, since vectors from different models are not comparable and may even have a different length. Retrieval quality must be re-measured too.</p>'],
  ],
})}
`,
};
