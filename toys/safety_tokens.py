# Two ways to give an agent access to a bank. Only one is safe.
CARDS = {"alice": ["CREDIT 4417", "DEBIT 2045"], "bob": ["CREDIT 3258"]}
TOKENS = {"tok-alice": "alice", "tok-bob": "bob"}  # who each login token belongs to


def bank_as_customer(token):
    """What CardVault does: the bank reads the token and answers for that person only."""
    return CARDS[TOKENS[token]]


def bank_as_service_account(customer_name):
    """The risky design: one powerful login, and the model says whose cards it wants."""
    return CARDS[customer_name]


# A fooled model, in alice's chat, asks for bob's cards.
model_asks_for = "bob"
alice_token = "tok-alice"  # added by code from alice's request, never by the model

print("service account:", bank_as_service_account(model_asks_for))
print("alice's token:  ", bank_as_customer(alice_token))
