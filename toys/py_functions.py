# Functions: named pieces of work, and how an agent finds one by name.

def describe(card, currency="$"):
    dollars = card["available"] / 100   # cents to dollars
    return f"{card['product']} ending {card['last4']}: {currency}{dollars:,.2f}"

card = {"last4": "2045", "product": "DEBIT", "available": 157928}
print(describe(card))
print(describe(card, currency="USD "))

# Two "tools". Each is an ordinary function.
def list_cards():
    return ["2045", "4417"]

def get_balance(card):
    return {"card": card, "available": 157928}

# Functions are values: keep them in a dictionary, look them up by name.
TOOLS = {"list_cards": list_cards, "get_balance": get_balance}

request = {"name": "get_balance", "input": {"card": "2045"}}   # as a model sends it
function = TOOLS[request["name"]]
print(function(**request["input"]))      # same as get_balance(card="2045")
