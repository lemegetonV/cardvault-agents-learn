"""Measure RAG retrieval with hit@1, hit@3 and MRR over a tiny list of questions."""

# (question, right article ids, top 3 returned by search)
CASES = [
    ("Top-up card in wallet?", ["prepaid-cards"], ["prepaid-cards", "adding-a-card", "wallet-statuses"]),
    ("Why was payment declined?", ["why-was-my-payment-declined"], ["insufficient-funds", "why-was-my-payment-declined", "purchase-statuses"]),
    ("Why was I logged out?", ["session-timeout"], ["signing-in", "keeping-your-card-safe", "verify-email-and-phone"]),
    ("Not enough money on card", ["insufficient-funds", "limits-and-available"], ["limits-and-available", "insufficient-funds", "card-expiry"]),
]


def first_rank(expected, returned):
    for position, article_id in enumerate(returned, start=1):
        if article_id in expected:
            return position
    return None


ranks = []
for question, expected, returned in CASES:
    rank = first_rank(expected, returned)
    ranks.append(rank)
    print(f"rank {str(rank):<4}  {question}")

found = [r for r in ranks if r is not None]
hit1 = found.count(1) / len(CASES)
hit3 = len(found) / len(CASES)
mrr = sum(1 / r for r in found) / len(CASES)
print(f"hit@1: {hit1:.0%}, hit@3: {hit3:.0%}, MRR: {mrr:.3f}")
