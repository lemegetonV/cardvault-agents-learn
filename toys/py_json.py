# JSON: dictionaries and lists written as text, so they can travel.
import json

# Text that arrived over the network, for example a tool request from a model.
text = '{"name": "list_cards", "input": {"limit": 5}, "urgent": false}'
print(type(text).__name__)

request = json.loads(text)          # text -> dictionary
print(type(request).__name__)
print(request["name"], request["input"]["limit"], request["urgent"])

# A result to send back, as Python data.
result = {"cards": [{"last4": "2045", "nickname": None, "frozen": False}]}
print(result)

back = json.dumps(result)           # dictionary -> text
print(back)
print(type(back).__name__)
