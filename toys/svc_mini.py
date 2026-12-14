# The whole assistant service in miniature: FastAPI + a database + an agent.
import asyncio
import sqlite3
import uuid

import httpx
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI()
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE messages (conversation_id TEXT, role TEXT, content TEXT)")


class ChatRequest(BaseModel):
    conversation_id: str | None = None
    message: str


def run_turn(history: list, message: str) -> str:  # stands in for the agent loop
    return f"This is message {len(history) // 2 + 1} of our chat. You said: {message}"


@app.post("/v1/chat")
async def chat(body: ChatRequest) -> dict:
    conversation_id = body.conversation_id or str(uuid.uuid4())  # new chat if none sent
    history = db.execute("SELECT role, content FROM messages WHERE conversation_id = ?",
                         (conversation_id,)).fetchall()
    reply = run_turn(history, body.message)
    with db:  # save both new messages together
        db.execute("INSERT INTO messages VALUES (?, 'user', ?)", (conversation_id, body.message))
        db.execute("INSERT INTO messages VALUES (?, 'assistant', ?)", (conversation_id, reply))
    return {"conversation_id": conversation_id, "reply": reply}


async def main():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://agent") as client:
        first = (await client.post("/v1/chat", json={"message": "Hi"})).json()
        print(first["reply"])
        same_chat = {"conversation_id": first["conversation_id"], "message": "Thanks"}
        print((await client.post("/v1/chat", json=same_chat)).json()["reply"])
        print((await client.post("/v1/chat", json={"message": "Hello?"})).json()["reply"])


asyncio.run(main())
