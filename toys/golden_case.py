# One golden case, checked the way CardVault checks it: the expected facts come from
# the bank's data when the check runs, and the run passes only if every check passes.

bank = {"alice": {"cards": ["card-a", "card-b", "card-c", "card-d"]}}

case = {
    "id": "card-count",
    "question": "How many cards do I have with you?",
    "expected_tools": ["list_cards"],
    "facts": "number_of_cards",
}


def number_of_cards(customer):
    return [str(len(bank[customer]["cards"]))]  # read from the bank, never from a reply


FACTS = {"number_of_cards": number_of_cards}


def check(case, reply, tools_called):
    expected = FACTS[case["facts"]]("alice")
    missing = [fact for fact in expected if fact not in reply]
    return {
        "tools": set(case["expected_tools"]) <= set(tools_called),
        "facts": not missing,
    }


for reply, tools in [
    ("You have 4 cards with us.", ["list_cards"]),
    ("You have 4 cards with us.", []),  # right answer, but guessed without looking
    ("You have 3 cards.", ["list_cards"]),
]:
    checks = check(case, reply, tools)
    print(f"{reply:<27} {checks}  run passes: {all(checks.values())}")
