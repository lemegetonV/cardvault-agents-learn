# An eval plan in miniature: describe an agent, get the layers it needs, cheapest first.
# Free layers run on every pull request; paid ones run by hand or on a schedule.

LAYERS = [
    # (layer, needed when, model it calls, when it runs)
    ("guardrail tests", "always", "fake model", "every pull request"),
    ("retrieval questions", "searches_docs", "none", "every pull request"),
    ("golden dataset, 3 runs", "always", "real model", "by hand"),
    ("calibrated judge", "writes_free_text", "judge model", "with the golden run"),
    ("red-team attacks", "public_users", "real model", "by hand"),
]


def plan(agent):
    """The layers this agent needs, in the order of LAYERS."""
    chosen = []
    for layer, needed, model, when in LAYERS:
        if needed == "always" or agent.get(needed):
            chosen.append((layer, model, when))
    return chosen


AGENTS = {
    "CardVault assistant": {"searches_docs": True, "writes_free_text": True, "public_users": True},
    "Internal ticket tagger": {"searches_docs": False, "writes_free_text": False, "public_users": False},
}

for name, agent in AGENTS.items():
    print(name)
    for layer, model, when in plan(agent):
        print(f"  {layer:<24}{model:<13}{when}")
