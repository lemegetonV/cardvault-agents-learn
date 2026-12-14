# A CI gate in miniature: which evals run for which event, and how a result becomes an exit code.
# A CI job fails when the command it runs exits with a code other than 0.

EVALS = {
    "guardrails": {"paid": False},
    "golden": {"paid": True},
    "redteam": {"paid": True},
}


def evals_for(event, ticked=()):
    """Free evals on every pull request; paid ones only when someone asks for them."""
    chosen = [name for name, info in EVALS.items() if not info["paid"]]
    if event == "manual":
        chosen += [name for name in ticked if EVALS[name]["paid"]]
    return chosen


def exit_code(results):
    """0 when everything passed, 1 when anything failed: what turns the check red."""
    return 0 if all(results.values()) else 1


print("pull request:", evals_for("pull_request"))
print("manual, real ticked:", evals_for("manual", ["golden"]))

results = {"nothing changes until Confirm": True, "card numbers hidden": True}
print("exit code:", exit_code(results))
results["tool limit"] = False
print("exit code:", exit_code(results))
