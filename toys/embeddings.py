# The same three articles, searched by meaning with a small local embedding model.
# Setup: pip install fastembed   (the first run downloads the model, about 65 MB)
# Run:   python embeddings.py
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
