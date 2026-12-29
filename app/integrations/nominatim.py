import time

import httpx

from app.config import GEOCODE_CACHE_SIZE, GEOCODE_CACHE_TTL
from app.utils.cache import AsyncTTLCache

NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search"

_cache = AsyncTTLCache("geocode", GEOCODE_CACHE_TTL, GEOCODE_CACHE_SIZE)


async def geocode_location(location: str) -> dict | None:
    return await _cache.get_or_set(
        location.strip().lower(),
        lambda: _lookup_geocode(location),
        should_cache=lambda result: result is not None,
    )


async def _lookup_geocode(location: str) -> dict | None:
    start = time.perf_counter()
    print(f"[geocode] resolving '{location}'")
    async with httpx.AsyncClient(timeout=10, headers={"User-Agent": "leads-automation-tool"}) as client:
        resp = await client.get(
            NOMINATIM_SEARCH_URL,
            params={"q": location, "format": "json", "limit": 1},
        )
    elapsed = time.perf_counter() - start

    if resp.status_code != 200:
        print(f"[geocode] upstream HTTP error for '{location}': status {resp.status_code} ({elapsed:.2f}s)")
        return None

    try:
        data = resp.json()
    except ValueError:
        print(f"[geocode] non-JSON response for '{location}' (content-type {resp.headers.get('content-type')}, {elapsed:.2f}s)")
        return None

    if not isinstance(data, list) or not data:
        print(f"[geocode] no match found for '{location}' ({elapsed:.2f}s)")
        return None

    first = data[0]
    if not isinstance(first, dict):
        print(f"[geocode] unexpected result structure for '{location}' ({elapsed:.2f}s)")
        return None

    try:
        center = {"latitude": float(first["lat"]), "longitude": float(first["lon"])}
    except (KeyError, TypeError, ValueError):
        print(f"[geocode] missing/invalid lat-lon for '{location}' ({elapsed:.2f}s)")
        return None

    print(f"[geocode] '{location}' -> {center} ({elapsed:.2f}s)")
    return center
