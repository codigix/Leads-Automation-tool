import time

import httpx

NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search"


async def geocode_location(location: str) -> dict | None:
    start = time.perf_counter()
    print(f"[geocode] resolving '{location}'")
    async with httpx.AsyncClient(timeout=10, headers={"User-Agent": "leads-automation-tool"}) as client:
        resp = await client.get(
            NOMINATIM_SEARCH_URL,
            params={"q": location, "format": "json", "limit": 1},
        )
    data = resp.json()
    elapsed = time.perf_counter() - start
    if not data:
        print(f"[geocode] no match found for '{location}' ({elapsed:.2f}s)")
        return None
    center = {"latitude": float(data[0]["lat"]), "longitude": float(data[0]["lon"])}
    print(f"[geocode] '{location}' -> {center} ({elapsed:.2f}s)")
    return center
