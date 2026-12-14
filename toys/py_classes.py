# Classes, type hints and the @ line.
from dataclasses import dataclass


class Card:
    def __init__(self, last4: str, available: int) -> None:
        self.last4 = last4
        self.available = available

    def can_pay(self, amount: int) -> bool:
        return amount <= self.available


card = Card("2045", 157928)
print(card.last4)
print(card.can_pay(5000), card.can_pay(9021575))


@dataclass
class Turn:
    question: str
    reply: str = ""
    tool_calls: int = 0


turn = Turn("Why was my payment declined?")
print(turn)
turn.tool_calls += 2
print(turn.tool_calls)
