# A tiny chat API built with FastAPI, called without starting a server.
import asyncio

import httpx
from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI()


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)


@app.post("/v1/chat")
async def chat(body: ChatRequest) -> dict:
    return {"reply": f"You asked: {body.message}"}


async def main():
    # ASGITransport hands each request straight to the app: no network, no server.
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://agent") as client:
        response = await client.post("/v1/chat", json={"message": "Hi"})
        print(response.status_code, response.json())

        response = await client.post("/v1/chat", json={"message": ""})
        print(response.status_code, response.json()["detail"][0]["msg"])


asyncio.run(main())
