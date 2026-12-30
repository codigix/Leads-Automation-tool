import time

import httpx

from app.config import (
    JUSTDIAL_API_URL,
    JUSTDIAL_CACHE_SIZE,
    JUSTDIAL_CACHE_TTL,
    justdial_semaphore,
)
from app.services.justdial_matching import classify_candidates
from app.services.justdial_query_normalizer import normalize_business_name, resolve_justdial_location
from app.utils.cache import AsyncTTLCache

_cache = AsyncTTLCache("justdial", JUSTDIAL_CACHE_TTL, JUSTDIAL_CACHE_SIZE)


async def find_business_details(
    name: str, city: str, phone: str | None = None, address: str | None = None,
) -> dict:
    """Looks up a business with no website on Justdial (via the separate
    Justdial Business Lookup service) for contacts, address, hours, GST,
    services, photos and reviews. `phone`/`address` are the Google Maps
    business's own values, used to verify (not just rank) the candidates."""
    location = await resolve_justdial_location(city)
    if not location.resolved:
        print(f"[justdial] skipping '{name}': location {city!r} could not be reliably resolved to a city/area")
        return {"results": [], "error": f"Unrecognized or ambiguous location: {city!r}"}

    normalized_name = normalize_business_name(name)
    key = f"{normalized_name.strip().lower()}|{location.city.strip().lower()}|{(location.area or '').strip().lower()}"
    raw = await _cache.get_or_set(
        key,
        lambda: _lookup_business_details(normalized_name, location.city, location.area),
        should_cache=lambda result: result.get("error") is None,
    )
    if raw.get("error") is not None:
        return raw
    # Classification depends on the requesting Google Maps business's own
    # phone/address, so it's applied fresh on every call rather than cached
    # with the raw candidates. "results" is the attachment boundary: it only
    # ever holds a candidate once it's confirmed as the same business --
    # unverified/rejected candidates are kept under "candidates" for
    # debugging only and must never be attached to the Google Maps record.
    classification = classify_candidates(normalized_name, location.city, raw["results"], phone=phone, address=address)
    return {
        "results": classification["verified"],
        "status": classification["status"],
        "candidates": classification["candidates"],
        "error": None,
    }


async def _lookup_business_details(name: str, city: str, area: str | None) -> dict:
    start = time.perf_counter()
    print(f"[justdial] looking up '{name}' in '{city}'" + (f", area '{area}'" if area else ""))
    try:
        params = {"name": name, "city": city}
        if area:
            params["area"] = area
        async with justdial_semaphore, httpx.AsyncClient(timeout=15) as client:
            resp = await client.get(f"{JUSTDIAL_API_URL}/business/details", params=params)
        body = resp.json()
        elapsed = time.perf_counter() - start
        if resp.status_code != 200:
            detail = body.get("error", f"Justdial lookup error (HTTP {resp.status_code})")
            print(f"[justdial] '{name}' -> error: {detail} ({elapsed:.2f}s)")
            return {"results": [], "error": detail}
        results = body.get("results", [])
        print(f"[justdial] '{name}' -> {len(results)} raw candidate(s) ({elapsed:.2f}s)")
        return {"results": results, "error": None}
    except Exception as exc:
        print(f"[justdial] '{name}' -> exception: {exc} ({time.perf_counter() - start:.2f}s)")
        return {"results": [], "error": str(exc)}
