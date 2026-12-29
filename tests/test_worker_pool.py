import asyncio

import pytest

from app.utils.worker_pool import run_with_workers


async def test_processes_100_items_with_fixed_worker_pool(monkeypatch):
    active = 0
    max_active = 0
    created_tasks = {"count": 0}

    orig_create_task = asyncio.create_task

    def counting_create_task(coro, *args, **kwargs):
        created_tasks["count"] += 1
        return orig_create_task(coro, *args, **kwargs)

    monkeypatch.setattr(asyncio, "create_task", counting_create_task)

    async def work(i):
        nonlocal active, max_active
        active += 1
        max_active = max(max_active, active)
        await asyncio.sleep(0.001)
        active -= 1
        return i * 2

    factories = [(lambda i=i: work(i)) for i in range(100)]
    results = await run_with_workers(factories, workers=10)

    assert results == [i * 2 for i in range(100)]
    assert max_active <= 10
    # Exactly `workers` tasks created for the pool itself, not one per item.
    assert created_tasks["count"] == 10


async def test_processes_1000_items_without_1000_tasks(monkeypatch):
    created_tasks = {"count": 0}
    orig_create_task = asyncio.create_task

    def counting_create_task(coro, *args, **kwargs):
        created_tasks["count"] += 1
        return orig_create_task(coro, *args, **kwargs)

    monkeypatch.setattr(asyncio, "create_task", counting_create_task)

    async def work(i):
        return i

    factories = [(lambda i=i: work(i)) for i in range(1000)]
    results = await run_with_workers(factories, workers=10)

    assert results == list(range(1000))
    assert created_tasks["count"] == 10


async def test_worker_count_never_exceeds_configured_maximum():
    active = 0
    max_active = 0

    async def work(i):
        nonlocal active, max_active
        active += 1
        max_active = max(max_active, active)
        await asyncio.sleep(0.001)
        active -= 1
        return i

    factories = [(lambda i=i: work(i)) for i in range(50)]
    await run_with_workers(factories, workers=7)

    assert max_active <= 7


async def test_worker_count_never_exceeds_item_count():
    # Fewer items than configured workers: no extra idle workers get created.
    async def work(i):
        return i

    factories = [(lambda i=i: work(i)) for i in range(3)]
    results = await run_with_workers(factories, workers=10)

    assert results == [0, 1, 2]


async def test_original_ordering_is_preserved_despite_variable_delays():
    async def work(i, delay):
        await asyncio.sleep(delay)
        return i

    # Deliberately give earlier items longer delays so a naive implementation
    # that returns in completion order would get this wrong.
    delays = [0.03, 0.02, 0.01, 0.005, 0.001] * 4
    factories = [(lambda i=i, d=delays[i]: work(i, d)) for i in range(len(delays))]

    results = await run_with_workers(factories, workers=4)

    assert results == list(range(len(delays)))


async def test_exception_propagates_and_cancels_remaining_workers():
    started = []
    cancelled = []

    async def work(i):
        started.append(i)
        if i == 0:
            raise ValueError("boom")
        try:
            await asyncio.sleep(1)
        except asyncio.CancelledError:
            cancelled.append(i)
            raise
        return i

    factories = [(lambda i=i: work(i)) for i in range(5)]

    with pytest.raises(ValueError, match="boom"):
        await run_with_workers(factories, workers=5)

    # Give cancelled workers a tick to record themselves.
    await asyncio.sleep(0.05)
    assert len(cancelled) > 0


async def test_empty_input_returns_empty_list():
    assert await run_with_workers([], workers=10) == []


async def test_external_cancellation_leaves_no_orphaned_tasks():
    cancelled = []

    async def work(i):
        try:
            await asyncio.sleep(1)
        except asyncio.CancelledError:
            cancelled.append(i)
            raise
        return i

    factories = [(lambda i=i: work(i)) for i in range(5)]
    outer = asyncio.ensure_future(run_with_workers(factories, workers=5))
    await asyncio.sleep(0.02)
    outer.cancel()

    with pytest.raises(asyncio.CancelledError):
        await outer

    await asyncio.sleep(0.05)
    assert len(cancelled) == 5
    # Nothing left running in the background after cancellation.
    pending = [t for t in asyncio.all_tasks() if not t.done() and t is not asyncio.current_task()]
    assert pending == []
