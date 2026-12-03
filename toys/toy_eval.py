"""A tiny evaluation: ask a pretend agent the same question several times and score the replies.

No API key needed. The pretend agent picks one of a few replies at random, the way a real
model can word an answer differently each time, and now and then get it wrong.
Run it with:  python toy_eval.py
"""

import random

random.seed(3)  # the same "random" picks on every run, so the output is repeatable

RUNS = 6
MIN_PASS_RATE = 0.66  # the case passes when at least 2 runs in 3 pass

# The truth comes from the bank's own data (here, a number we know), never from a reply.
NUMBER_OF_CARDS = 4


def pretend_agent(question):
    return random.choice(
        [
            "You have 4 cards.",
            "I can see 4 cards on your account.",
            "Your account has 4 cards.",
            "You have 3 cards.",  # a wrong answer
        ]
    )


def exact_check(reply):
    """Pass only if the reply is word for word what we expected."""
    return reply == "You have 4 cards."


def fact_check(reply):
    """Pass if the reply contains the fact that matters, however it is worded."""
    return str(NUMBER_OF_CARDS) in reply


def pass_rate(check, replies):
    passed = [reply for reply in replies if check(reply)]
    return len(passed) / len(replies)


replies = [pretend_agent("How many cards do I have?") for _ in range(RUNS)]

print("reply                                exact  fact")
for reply in replies:
    exact = "pass" if exact_check(reply) else "FAIL"
    fact = "pass" if fact_check(reply) else "FAIL"
    print(f"{reply:<37}{exact:<7}{fact}")

for check in (exact_check, fact_check):
    rate = pass_rate(check, replies)
    verdict = "case passes" if rate >= MIN_PASS_RATE else "case fails"
    print(f"{check.__name__}: pass rate {rate:.0%}, {verdict}")
