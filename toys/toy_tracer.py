# A tiny tracer: it records each step of an agent turn, how long it took, and which step called it.
# Run it with: python toy_tracer.py   (nothing to install)
import time

spans = []    # every finished step (a "span"), in the order it finished
running = []  # the steps still running; the last one is the parent of any new step


def traced(function):
    """A decorator: every call of the wrapped function becomes a span."""
    def run(*args):
        span = {
            "id": len(spans) + len(running) + 1,
            "name": function.__name__,
            "parent": running[-1]["id"] if running else None,
            "input": args,
        }
        running.append(span)
        started = time.monotonic()
        try:
            span["output"] = function(*args)
            return span["output"]
        finally:  # runs even if the function fails, so a failed step is still recorded
            span["ms"] = round((time.monotonic() - started) * 1000)
            running.pop()
            spans.append(span)
    return run


@traced
def call_model(prompt):
    time.sleep(0.3)  # pretend to wait for the model
    if "DECLINED" in prompt:
        return "It was declined: not enough money on the card."
    return "I need list_wallet_transactions"


@traced
def list_wallet_transactions(status):
    time.sleep(0.1)  # pretend to call the bank
    return ["Tailspin Air $90,215.75 DECLINED"]


@traced
def chat_turn(question):
    call_model(question)                          # Think
    found = list_wallet_transactions("DECLINED")  # Act
    return call_model(question + " " + str(found))  # Observe, then answer


def show(parent=None, depth=0):
    """Print the spans as a tree: each step under the step that called it."""
    for span in spans:
        if span["parent"] == parent:
            print("  " * depth + span["name"], str(span["ms"]) + " ms")
            show(span["id"], depth + 1)


print(chat_turn("Why was my payment declined?"))
show()
print(len(spans), "spans")
