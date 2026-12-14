# Three customers chat at once. Each reply waits one second for "Claude".
import asyncio
import time

import httpx
from fastapi import FastAPI

app = FastAPI()


@app.post("/chat/good")
async def good(customer: str) -> dict:
    await asyncio.sleep(1)  # waiting for Claude: other requests run meanwhile
    return {"reply": f"Hello {customer}"}


@app.post("/chat/blocking")
async def blocking(customer: str) -> dict:
    finish = time.monotonic() + 1
    while time.monotonic() < finish:  # busy for a second with no await, like a
        pass                           # synchronous client: nothing else can run
    return {"reply": f"Hello {customer}"}


async def three_customers(path):
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://agent") as client:
        start = time.monotonic()
        await asyncio.gather(*[client.post(path, params={"customer": name})
                               for name in ["alice", "bob", "carol"]])
        print(f"{path:14} 3 chats took {time.monotonic() - start:.1f} s")


asyncio.run(three_customers("/chat/good"))
asyncio.run(three_customers("/chat/blocking"))
