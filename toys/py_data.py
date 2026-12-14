# Dictionaries and lists: the two shapes all agent data comes in.

# A dictionary: one card, with named parts.
card = {"last4": "2045", "product": "DEBIT", "available": 157928}
print(card["last4"])
print(card.get("nickname"))
print(card.get("nickname", "no nickname"))
card["nickname"] = "Everyday"
print(card)

# A list: several cards, in order.
cards = [
    {"last4": "2045", "product": "DEBIT", "available": 157928},
    {"last4": "4417", "product": "CREDIT", "available": 125000},
    {"last4": "7380", "product": "CREDIT", "available": 0},
]
print(len(cards), "cards")
print("first:", cards[0]["last4"], "last:", cards[-1]["last4"])

for c in cards:
    print(c["product"], "ending", c["last4"])

credit = [c["last4"] for c in cards if c["product"] == "CREDIT"]
print(credit)
