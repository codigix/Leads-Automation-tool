import asyncio

import httpx
import pytest

from app.integrations import justdial, nominatim
from app.services import domain_age
from app.utils.cache import AsyncTTLCache


def _make_counting_get(response_factory, delay=0.0):
    calls = []

    async def fake_get(self, url, *args, **kwargs):
        calls.append((url, kwargs.get("params")))
        if delay:
            await asyncio.sleep(delay)
        return response_factory(calls[-1])

    return calls, fake_get


# ---------------------------------------------------------------------------
# domain age cache
# ---------------------------------------------------------------------------

async def test_repeated_domain_lookup_uses_cache(monkeypatch):
    calls = []

    async def fake_fetch_rdap(domain):
        calls.append(domain)
        return httpx.Response(
            200,
            json={"events": [{"eventAction": "registration", "eventDate": "2020-01-01T00:00:00Z"}]},
            request=httpx.Request("GET", "https://example.test"),
        )

    monkeypatch.setattr(domain_age, "fetch_rdap", fake_fetch_rdap)

    first = await domain_age.get_domain_age("Example.com")
    second = await domain_age.get_domain_age("example.com")  # different case, same domain

    assert len(calls) == 1
    assert first["age_years"] == second["age_years"]


async def test_expired_domain_cache_triggers_fresh_lookup(monkeypatch):
    monkeypatch.setattr(domain_age, "_cache", AsyncTTLCache("domain_age", ttl_seconds=0.01, max_size=10))
    calls = []

    async def fake_fetch_rdap(domain):
        calls.append(domain)
        return httpx.Response(
            200,
            json={"events": [{"eventAction": "registration", "eventDate": "2020-01-01T00:00:00Z"}]},
            request=httpx.Request("GET", "https://example.test"),
        )

    monkeypatch.setattr(domain_age, "fetch_rdap", fake_fetch_rdap)

    await domain_age.get_domain_age("example.com")
    await asyncio.sleep(0.02)
    await domain_age.get_domain_age("example.com")

    assert len(calls) == 2


async def test_failed_domain_lookup_is_not_cached(monkeypatch):
    calls = []

    async def fake_fetch_rdap(domain):
        calls.append(domain)
        return httpx.Response(404, json={}, request=httpx.Request("GET", "https://example.test"))

    async def no_iana(*args, **kwargs):
        return ""

    monkeypatch.setattr(domain_age, "fetch_rdap", fake_fetch_rdap)
    monkeypatch.setattr(domain_age, "whois_query", no_iana)

    await domain_age.get_domain_age("unknown.com")
    await domain_age.get_domain_age("unknown.com")

    assert len(calls) == 2


# ---------------------------------------------------------------------------
# geocode cache
# ---------------------------------------------------------------------------

async def test_repeated_location_lookup_uses_cache(monkeypatch):
    calls, fake_get = _make_counting_get(
        lambda call: httpx.Response(200, json=[{"lat": "18.52", "lon": "73.86"}], request=httpx.Request("GET", call[0]))
    )
    monkeypatch.setattr(httpx.AsyncClient, "get", fake_get)

    first = await nominatim.geocode_location("Pune")
    second = await nominatim.geocode_location("pune")

    assert len(calls) == 1
    assert first == second == {"latitude": 18.52, "longitude": 73.86}


async def test_different_locations_do_not_share_cache(monkeypatch):
    calls, fake_get = _make_counting_get(
        lambda call: httpx.Response(200, json=[{"lat": "1.0", "lon": "2.0"}], request=httpx.Request("GET", call[0]))
    )
    monkeypatch.setattr(httpx.AsyncClient, "get", fake_get)

    await nominatim.geocode_location("Pune")
    await nominatim.geocode_location("Mumbai")

    assert len(calls) == 2


async def test_geocode_miss_is_not_cached(monkeypatch):
    calls, fake_get = _make_counting_get(
        lambda call: httpx.Response(200, json=[], request=httpx.Request("GET", call[0]))
    )
    monkeypatch.setattr(httpx.AsyncClient, "get", fake_get)

    first = await nominatim.geocode_location("Nowhere")
    second = await nominatim.geocode_location("Nowhere")

    assert first is None and second is None
    assert len(calls) == 2


# ---------------------------------------------------------------------------
# justdial cache
# ---------------------------------------------------------------------------

async def test_repeated_justdial_lookup_uses_cache(monkeypatch):
    calls, fake_get = _make_counting_get(
        lambda call: httpx.Response(
            200,
            json={"results": [{"name": "Nexus Software", "address": {"city": "Pune"}}]},
            request=httpx.Request("GET", call[0]),
        )
    )
    monkeypatch.setattr(httpx.AsyncClient, "get", fake_get)

    first = await justdial.find_business_details("Nexus Software", "Pune")
    second = await justdial.find_business_details("nexus software", "pune")

    assert len(calls) == 1
    assert first == second


async def test_different_business_or_city_do_not_share_justdial_cache(monkeypatch):
    calls, fake_get = _make_counting_get(
        lambda call: httpx.Response(200, json={"results": []}, request=httpx.Request("GET", call[0]))
    )
    monkeypatch.setattr(httpx.AsyncClient, "get", fake_get)

    await justdial.find_business_details("Nexus Software", "Pune")
    await justdial.find_business_details("Other Co", "Pune")
    await justdial.find_business_details("Nexus Software", "Mumbai")

    assert len(calls) == 3


async def test_justdial_error_is_not_cached(monkeypatch):
    calls, fake_get = _make_counting_get(
        lambda call: httpx.Response(500, json={"error": "boom"}, request=httpx.Request("GET", call[0]))
    )
    monkeypatch.setattr(httpx.AsyncClient, "get", fake_get)

    first = await justdial.find_business_details("Nexus Software", "Pune")
    second = await justdial.find_business_details("Nexus Software", "Pune")

    assert first["error"] is not None and second["error"] is not None
    assert len(calls) == 2


# ---------------------------------------------------------------------------
# generic cache behavior: single-flight + mutation safety
# ---------------------------------------------------------------------------

async def test_concurrent_identical_requests_trigger_one_upstream_call():
    cache = AsyncTTLCache("test", ttl_seconds=60, max_size=10)
    calls = 0

    async def factory():
        nonlocal calls
        calls += 1
        await asyncio.sleep(0.02)
        return {"value": calls}

    results = await asyncio.gather(*(cache.get_or_set("key", factory) for _ in range(5)))

    assert calls == 1
    assert all(r == {"value": 1} for r in results)


async def test_cached_results_cannot_be_mutated_through_returned_dict():
    cache = AsyncTTLCache("test", ttl_seconds=60, max_size=10)

    async def factory():
        return {"emails": ["a@example.com"]}

    first = await cache.get_or_set("key", factory)
    first["emails"].append("mutated@example.com")

    second = await cache.get_or_set("key", factory)

    assert second["emails"] == ["a@example.com"]


async def test_cache_respects_max_size():
    cache = AsyncTTLCache("test", ttl_seconds=60, max_size=2)

    async def factory(n):
        return {"n": n}

    await cache.get_or_set("a", lambda: factory(1))
    await cache.get_or_set("b", lambda: factory(2))
    await cache.get_or_set("c", lambda: factory(3))  # evicts "a"

    assert "a" not in cache._entries
    assert len(cache._entries) == 2
