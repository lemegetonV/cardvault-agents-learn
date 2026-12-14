# A tiny next-word predictor built from four bank-support sentences.
import random

SENTENCES = [
    "Your card was declined because funds were low",
    "Your card was added to the phone wallet",
    "Your payment was declined at Tailspin Air",
    "Your debit card ending 2045 is active",
]

# Count which word follows which.
after = {}
for line in SENTENCES:
    words = line.split()
    for a, b in zip(words, words[1:]):
        counts = after.setdefault(a, {})
        counts[b] = counts.get(b, 0) + 1


def generate(start, steps=7):
    out = [start]
    for _ in range(steps):
        counts = after.get(out[-1])
        if not counts:
            break
        out.append(random.choices(list(counts), weights=list(counts.values()))[0])
    return " ".join(out)


print("Run 1:   ", generate("Your"))
print("Run 2:   ", generate("Your"))
random.seed(1)
print("Seeded 1:", generate("Your"))
random.seed(1)
print("Seeded 2:", generate("Your"))
