# Work out what one Claude call costs, and what a full evaluation run adds up to.
PRICES = {
    "claude-opus-5-5": (4.00, 20.00),
    "claude-sonnet-5-5": (2.00, 10.00),
    "claude-haiku-5-5": (0.10, 0.50),
    "fake": (0.0, 0.0),
}


def cost_usd(model, input_tokens, output_tokens):
    input_price, output_price = PRICES.get(model, (0.0, 0.0))
    return round((input_tokens * input_price + output_tokens * output_price) / 1_000_000, 6)


print("One call (2,000 in, 150 out):")
for model in PRICES:
    print(f"  {model:18} ${cost_usd(model, 2000, 150):.6f}")

eval_calls = 13 * 3 * 4  # 13 cases x 3 runs x 4 calls per turn
haiku_eval = round(eval_calls * cost_usd("claude-haiku-5-5", 2000, 150), 4)
print(f"\nEval run ({eval_calls} calls on claude-haiku-5-5): ${haiku_eval:.4f}")
