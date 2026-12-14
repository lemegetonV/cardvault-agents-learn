# A tool has two halves: a definition the model reads, and a function your code runs.
# Run it with: python toy_tools.py   (no API key, nothing to install)

# Half 1: the definition. This dictionary is all the model ever sees of the tool.
DEFINITION = {
    "name": "get_balance",
    "description": "How much the customer can spend on one card, in cents.",
    "input_schema": {
        "type": "object",
        "properties": {"card": {"type": "string", "enum": ["credit", "debit"]}},
        "required": ["card"],
    },
}


# Half 2: the function. The model never sees this code; your program runs it.
def get_balance(card):
    balances = {"credit": 125000, "debit": 31000}  # in cents, like the real bank
    if card not in balances:
        return {"error": "CARD_NOT_FOUND"}
    return {"card": card, "available": balances[card]}


TOOLS = {"get_balance": get_balance}  # the name joins the two halves


def run_tool(name, tool_input):
    """Run what the model asked for. A mistake comes back as data, not a crash."""
    function = TOOLS.get(name)
    if function is None:
        return {"error": "UNKNOWN_TOOL"}
    try:
        return function(**tool_input)
    except TypeError:
        return {"error": "INVALID_TOOL_INPUT"}


# Four requests a model might send:
print(run_tool("get_balance", {"card": "credit"}))
print(run_tool("get_balance", {"card": "savings"}))
print(run_tool("get_pin", {"card": "credit"}))
print(run_tool("get_balance", {"card_number": "4111"}))
