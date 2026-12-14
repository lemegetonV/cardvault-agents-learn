# Cosine similarity with hand-made 3-number vectors (real embeddings use 384).
# Plain Python only. Run: python3 toys/rag_vectors.py
import math

# Hand-made meaning scores: [wallet, lost_card, sign_in]
articles = [
    ("Prepaid cards cannot go in the wallet.", [0.95, 0.05, 0.00]),
    ("Add a credit or debit card in Wallet.", [0.80, 0.20, 0.10]),
    ("Report a lost card on the Cards page.", [0.10, 0.95, 0.05]),
    ("A session ends after 15 idle minutes.", [0.05, 0.05, 0.98]),
]

question = "Can a top-up card go in my wallet?"
q_vec = [0.90, 0.05, 0.12]


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    len_a = math.sqrt(sum(x * x for x in a))
    len_b = math.sqrt(sum(y * y for y in b))
    return dot / (len_a * len_b)


scores = []
for text, vec in articles:
    scores.append((round(cosine(q_vec, vec), 3), text))

print(question)
for score, text in sorted(scores, reverse=True):
    print(f"{score:.3f}  {text}")
