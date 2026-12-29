import asyncio
from typing import Awaitable, Callable


async def run_with_workers(factories: list[Callable[[], Awaitable]], workers: int) -> list:
    """Run each zero-arg async callable in `factories`, using a fixed pool of
    `workers` tasks (never more than `len(factories)`) instead of one task
    per item, and return results in the same order as `factories`.

    Exception behavior matches `asyncio.gather()` with its default
    `return_exceptions=False`: the first exception raised by any item
    cancels every other in-flight worker and propagates, leaving no orphaned
    tasks running in the background.
    """
    total = len(factories)
    if total == 0:
        return []

    results: list = [None] * total
    queue: asyncio.Queue[int] = asyncio.Queue()
    for index in range(total):
        queue.put_nowait(index)

    async def worker() -> None:
        while True:
            try:
                index = queue.get_nowait()
            except asyncio.QueueEmpty:
                return
            results[index] = await factories[index]()

    worker_count = max(1, min(workers, total))
    tasks = [asyncio.create_task(worker()) for _ in range(worker_count)]
    try:
        await asyncio.gather(*tasks)
    except BaseException:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        raise
    return results
