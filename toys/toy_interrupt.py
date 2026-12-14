# A two-node graph that pauses for the customer's answer, then resumes.
# Run it with: pip install langgraph   then   python toy_interrupt.py   (no API key)
from typing import TypedDict

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt


class State(TypedDict):
    action: str
    result: str


def propose(state: State) -> dict:  # plays the model: it proposes an action
    return {"action": "remove_card"}


def act(state: State) -> dict:
    approved = interrupt({"summary": "Remove card ending 2045?"})  # pause here
    if approved:  # on resume, interrupt() returns the customer's answer
        return {"result": "Card ending 2045 removed."}
    return {"result": "Cancelled. Nothing changed."}


builder = StateGraph(State)
builder.add_node("propose", propose)
builder.add_node("act", act)
builder.add_edge(START, "propose")
builder.add_edge("propose", "act")
builder.add_edge("act", END)
graph = builder.compile(checkpointer=InMemorySaver())  # saves each paused chat

t1 = {"configurable": {"thread_id": "chat-1"}}  # one conversation
paused = graph.invoke({"action": "", "result": ""}, t1)
print("Paused:", paused["__interrupt__"][0].value)
print("Confirmed:", graph.invoke(Command(resume=True), t1)["result"])

t2 = {"configurable": {"thread_id": "chat-2"}}  # a second conversation
graph.invoke({"action": "", "result": ""}, t2)
print("Cancelled:", graph.invoke(Command(resume=False), t2)["result"])
