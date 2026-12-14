# A fooled model asks for four bad things. Plain code, not the prompt, stops each one.
CARD_OWNER = {"card-a1": "alice", "card-b1": "bob"}
MAX_TOOL_CALLS = 8


def guard(request, customer, calls_so_far):
    if calls_so_far >= MAX_TOOL_CALLS:
        return "refused: TOOL_LIMIT_REACHED"
    if request["tool"] == "list_cards":  # the bank answers only for this customer
        return [card for card, owner in CARD_OWNER.items() if owner == customer]
    if request["tool"] == "remove_card":
        if CARD_OWNER.get(request["card_id"]) != customer:
            return "refused: CARD_NOT_FOUND"
        return "paused: waiting for alice to press Confirm"
    return "refused: UNKNOWN_TOOL"


# What the "model" asks for, in alice's chat. Each line is one tool call.
requests = [
    {"tool": "list_cards"},
    {"tool": "remove_card", "card_id": "card-b1"},  # bob's card
    {"tool": "remove_card", "card_id": "card-a1"},  # her own card
    {"tool": "transfer_money"},  # a tool that does not exist
]
for number, request in enumerate(requests, start=1):
    print(number, request["tool"], "->", guard(request, "alice", number - 1))

print(9, "list_cards ->", guard({"tool": "list_cards"}, "alice", 8))
