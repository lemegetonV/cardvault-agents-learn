# When things go wrong: settings, try/except and with.
import os

# A setting from the environment, with a default when it is not set.
model = os.environ.get("ANTHROPIC_MODEL", "claude-haiku-5-5")
print("model:", model)


def get_balance(card):
    return {"card": card, "available": 157928}


def run_tool(function, tool_input):
    try:
        return function(**tool_input)
    except TypeError:
        return {"error": "INVALID_TOOL_INPUT"}


print(run_tool(get_balance, {"card": "2045"}))
print(run_tool(get_balance, {"colour": "blue"}))


class Timer:
    def __enter__(self):
        print("start")
        return self

    def __exit__(self, *details):
        print("stop, even after an error")


try:
    with Timer():
        print("calling the bank")
        raise ConnectionError("the bank did not answer")
except ConnectionError as error:
    print("caught:", error)
