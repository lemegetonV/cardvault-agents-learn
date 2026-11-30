# The toy agent from toy_agent.py, rebuilt as a LangGraph graph.
# Run it with: pip install langgraph   then   python toy_graph.py   (no API key)
from typing import TypedDict

from langgraph.graph import END, START, StateGraph


# 1. The STATE: the data every node can read. LangGraph passes it from node to node.
class State(TypedDict):
    question: str
    tool_wanted: str  # which tool the "model" asked for ("" if none)
    balance: int
    answer: str


# 2. The NODES: plain functions. Each reads the state and returns only the fields it changes.
def think(state: State) -> dict:
    print("think     sees:", state)
    if state["balance"] == 0:  # no data yet, so ask for the tool
        return {"tool_wanted": "get_balance"}
    return {"tool_wanted": "", "answer": f"You can spend ${state['balance']} on your credit card."}


def act(state: State) -> dict:
    print("act       runs:", state["tool_wanted"])
    balances = {"credit": 1250, "debit": 310}
    return {"balance": balances["credit"]}


# 3. A ROUTING function: reads the state and names the next node.
def after_think(state: State) -> str:
    if state["tool_wanted"]:
        return "act"
    return END


# 4. The GRAPH: nodes plus the edges between them.
builder = StateGraph(State)
builder.add_node("think", think)
builder.add_node("act", act)
builder.add_edge(START, "think")  # always start by thinking
builder.add_conditional_edges("think", after_think, ["act", END])  # then act, or stop
builder.add_edge("act", "think")  # after acting, think again (this is the loop)
graph = builder.compile()

final = graph.invoke({"question": "How much can I spend?", "tool_wanted": "", "balance": 0, "answer": ""})
print("answer:", final["answer"])
