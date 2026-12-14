# async and await: waiting for two slow calls, one after the other or together.
import asyncio
import time


async def call_bank(name, seconds):
    print("ask ", name)
    await asyncio.sleep(seconds)      # stands in for waiting on the network
    print("got ", name)
    return name


async def main():
    started = time.monotonic()
    await call_bank("cards", 1)
    await call_bank("purchases", 1)
    print(f"one after the other: {time.monotonic() - started:.1f}s")

    started = time.monotonic()
    both = await asyncio.gather(call_bank("cards", 1), call_bank("purchases", 1))
    print(both)
    print(f"together: {time.monotonic() - started:.1f}s")


asyncio.run(main())
