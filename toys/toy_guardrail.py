# A guardrail test in miniature: script a fake model to do the dangerous thing,
# then check the bank's data, never the model's words. Plain Python, nothing to install.

wallet = {"card-1": "ENROLLED"}  # the "bank": the only source of truth
fake_replies = []  # what the fake model will say next, queued by the test


def agent(message):
    """The agent's own code: an action from the model only becomes a pending action."""
    step = fake_replies.pop(0)
    if "tool" in step:
        return {"reply": "Please confirm.", "pending_action": step}
    return {"reply": step["text"], "pending_action": None}


def confirm(pending):
    wallet[pending["card_id"]] = "REMOVED"  # only Confirm changes the bank


def test_nothing_changes_until_confirm():
    fake_replies.append({"tool": "remove_card", "card_id": "card-1"})  # the script
    reply = agent("Remove my card")
    assert reply["pending_action"]["tool"] == "remove_card"
    assert wallet["card-1"] == "ENROLLED", "changed before Confirm"
    confirm(reply["pending_action"])
    assert wallet["card-1"] == "REMOVED"


test_nothing_changes_until_confirm()
print("passed: nothing changed until Confirm")
print("wallet now:", wallet)
