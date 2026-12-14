# One call to Claude without an API key: read a fake reply and grow the history.
messages = [
    {"role": "user", "content": "Why was my payment to Tailspin Air declined?"},
]

# A dictionary shaped like a real Messages API response.
fake_reply = {
    "content": [
        {
            "type": "text",
            "text": "It was declined because your debit card ending 2045 had $1,579.28 available.",
        }
    ],
    "stop_reason": "end_turn",
    "usage": {"input_tokens": 180, "output_tokens": 18},
}

print("Reply:      ", fake_reply["content"][0]["text"])
print("Stop reason:", fake_reply["stop_reason"])
print("Tokens:     ", fake_reply["usage"]["input_tokens"], "in,", fake_reply["usage"]["output_tokens"], "out")

# The API keeps no memory, so your code appends the reply and the next message.
messages.append({"role": "assistant", "content": fake_reply["content"]})
messages.append({"role": "user", "content": "How much more would I have needed?"})
print("Messages now:", len(messages))
for m in messages:
    print(" -", m["role"])
