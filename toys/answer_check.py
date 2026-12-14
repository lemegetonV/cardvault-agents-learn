# Does a spoken answer cover what an interviewer listens for?
# Each part has a few words that show it is there. Plain string checks, no model.

PARTS = {
    "the problem": ["customer", "support"],
    "how it works": ["tool", "loop", "graph"],
    "safety": ["confirm", "own login", "mask"],
    "evaluation": ["eval", "golden", "pass rate", "judge"],
}

ANSWER = """
I built a support assistant for a bank's customers. Claude runs in a loop and calls
tools that read the customer's cards and wallet with the customer's own login.
Anything that changes data waits for the customer to press Confirm.
"""


def has_a_number(answer):
    """True when any character is a digit: a real result makes an answer believable."""
    return any(character.isdigit() for character in answer)


text = ANSWER.lower()
missing = []
for part, words in PARTS.items():
    found = any(word in text for word in words)
    print(("yes  " if found else "no   ") + part)
    if not found:
        missing.append(part)

print(("yes  " if has_a_number(text) else "no   ") + "a real number")
if not has_a_number(text):
    missing.append("a real number")
print("missing:", ", ".join(missing) if missing else "nothing")
