import asyncio

import httpx
import pytest

from app import config
from app.integrations import justdial, rdap, whois


class _ConcurrencyTracker:
    """Counts overlapping calls so tests can assert the configured limit held."""

    def __init__(self):
        self.current = 0
        self.max_seen = 0
        self.calls = 0
        self._lock = asyncio.Lock()

    async def enter(self):
        async with self._lock:
            self.current += 1
            self.max_seen = max(self.max_seen, self.current)
            self.calls += 1

    async def exit(self):
        async with self._lock:
            self.current -= 1


def _make_client_get(tracker, delay=0.02, raise_error=False):
    async def fake_get(self, *args, **kwargs):
        await tracker.enter()
        try:
            await asyncio.sleep(delay)
            if raise_error:
                raise RuntimeError("boom")
            request = httpx.Request("GET", "https://example.test")
            return httpx.Response(200, json={"data": {"emails": []}}, request=request)
        finally:
            await tracker.exit()

    return fake_get


async def test_whois_requests_respect_configured_limit(monkeypatch):
    monkeypatch.setattr(config, "whois_semaphore", asyncio.Semaphore(2))
    monkeypatch.setattr(whois, "whois_semaphore", config.whois_semaphore)
    tracker = _ConcurrencyTracker()

    async def fake_open_connection(host, port):
        await tracker.enter()

        class FakeReader:
            async def read(self, _n):
                await asyncio.sleep(0.02)
                return b"Creation Date: 2020-01-01T00:00:00Z"

        class FakeWriter:
            def write(self, _data):
                pass

            async def drain(self):
                pass

            def close(self):
                pass

        return FakeReader(), FakeWriter()

    monkeypatch.setattr(asyncio, "open_connection", fake_open_connection)
    orig_exit = tracker.exit

    async def query_and_release(i):
        result = await whois.whois_query("whois.example.test", f"domain{i}.in")
        await orig_exit()
        return result

    await asyncio.gather(*(query_and_release(i) for i in range(8)))

    assert tracker.calls == 8
    assert tracker.max_seen <= 2


async def test_rdap_requests_respect_configured_limit(monkeypatch):
    monkeypatch.setattr(config, "rdap_semaphore", asyncio.Semaphore(2))
    monkeypatch.setattr(rdap, "rdap_semaphore", config.rdap_semaphore)
    tracker = _ConcurrencyTracker()
    monkeypatch.setattr(httpx.AsyncClient, "get", _make_client_get(tracker))

    await asyncio.gather(*(rdap.fetch_rdap(f"example{i}.com") for i in range(8)))

    assert tracker.calls == 8
    assert tracker.max_seen <= 2


async def test_justdial_requests_respect_configured_limit(monkeypatch):
    monkeypatch.setattr(config, "justdial_semaphore", asyncio.Semaphore(2))
    monkeypatch.setattr(justdial, "justdial_semaphore", config.justdial_semaphore)
    tracker = _ConcurrencyTracker()
    monkeypatch.setattr(httpx.AsyncClient, "get", _make_client_get(tracker))

    await asyncio.gather(*(justdial.find_business_details(f"Biz {i}", "Pune") for i in range(8)))

    assert tracker.calls == 8
    assert tracker.max_seen <= 2


async def test_semaphore_releases_capacity_on_exception(monkeypatch):
    monkeypatch.setattr(config, "justdial_semaphore", asyncio.Semaphore(2))
    monkeypatch.setattr(justdial, "justdial_semaphore", config.justdial_semaphore)
    tracker = _ConcurrencyTracker()
    monkeypatch.setattr(httpx.AsyncClient, "get", _make_client_get(tracker, delay=0.01, raise_error=True))

    results = await asyncio.gather(*(justdial.find_business_details(f"Biz {i}", "Pune") for i in range(6)))

    assert tracker.calls == 6
    assert tracker.max_seen <= 2
    assert all(r["error"] == "boom" for r in results)
    assert justdial.justdial_semaphore._value == 2
