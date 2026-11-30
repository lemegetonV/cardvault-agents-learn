# A whole agent in plain Python: a pretend model, one tool, and the loop.
# Run it with: python toy_agent.py   (no API key, nothing to install)


# The tool. In CardVault a tool calls the bank's API; here it reads a dictionary.
def get_balance(args):
    balances = {"credit": 1250, "debit": 310}
    return balances[args["card"]]


TOOLS = {"get_balance": get_balance}

# A pretend model that always gives these replies, in this order.
# A real model would decide them itself after reading the messages.
SCRIPT = [
    {"think": "I need the credit card balance.", "tool": "get_balance", "args": {"card": "credit"}},
    {"think": "I have the number, so I can answer.", "answer": "You can spend $1250 on your credit card."},
]


def fake_model(messages):
    replies_so_far = len([m for m in messages if m["role"] == "assistant"])
    return SCRIPT[replies_so_far]


def run_agent(question):
    messages = [{"role": "user", "content": question}]
    for step in range(5):  # a safety limit: never loop forever
        reply = fake_model(messages)  # THINK: the model reads everything so far
        messages.append({"role": "assistant", "content": reply})
        print("Think:  ", reply["think"])
        if "answer" in reply:
            return reply["answer"]  # no tool needed: the agent is done
        tool = TOOLS[reply["tool"]]
        result = tool(reply["args"])  # ACT: our code runs the tool, not the model
        print("Act:    ", reply["tool"], reply["args"])
        messages.append({"role": "tool", "content": result})  # OBSERVE: the result goes back in
        print("Observe:", result)
    return "Sorry, I could not finish."


answer = run_agent("How much can I spend on my credit card?")
print("Answer: ", answer)
