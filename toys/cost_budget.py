# What turns cost, and a daily budget per customer.
# Prices: US dollars per million tokens (input, output), as in CardVault's llm.py.
PRICES = {"claude-haiku-5-5": (0.10, 0.50), "claude-sonnet-5-5": (2.00, 10.00)}


def cost_usd(model, input_tokens, output_tokens):
    input_price, output_price = PRICES[model]
    return (input_tokens * input_price + output_tokens * output_price) / 1_000_000


# A real turn from Langfuse: three model calls, 8,168 tokens in and 335 out in total.
turn = cost_usd("claude-haiku-5-5", 8168, 335)
print(f"one turn on Haiku:  ${turn:.6f}")
print(f"same on Sonnet:     ${cost_usd('claude-sonnet-5-5', 8168, 335):.6f}")

# A daily cap per customer: the idea behind a spending limit.
DAILY_CAP = 0.002
spent = 0.0
for message in range(1, 4):
    if spent + turn > DAILY_CAP:
        print(f"message {message}: refused, daily limit reached")
        continue
    spent += turn
    print(f"message {message}: answered, spent today ${spent:.6f}")
