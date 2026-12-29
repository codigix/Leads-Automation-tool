import asyncio
import time

import httpx
from fastapi import HTTPException

from app.config import GOOGLE_PLACES_API_KEY
from app.integrations.google_places import text_search
from app.integrations.nominatim import geocode_location


async def search_places(business_name: str, location: str, limit: int) -> list[dict]:
    if not GOOGLE_PLACES_API_KEY:
        raise HTTPException(status_code=500, detail="GOOGLE_PLACES_API_KEY is not set")

    start = time.perf_counter()
    print(f"[places] searching '{business_name}' in '{location}' (want up to {limit})")
    places = []
    body = {"textQuery": f"{business_name} in {location}", "pageSize": 20}

    center = await geocode_location(location)
    if center:
        body["locationBias"] = {"circle": {"center": center, "radius": 20000.0}}

    async with httpx.AsyncClient(timeout=10) as client:
        page_num = 1
        while True:
            print(f"[places] fetching page {page_num}")
            response = await text_search(client, body)

            try:
                data = response.json()
            except ValueError:
                print(
                    f"[places] error: non-JSON response (status {response.status_code}, "
                    f"content-type {response.headers.get('content-type')})"
                )
                raise HTTPException(status_code=502, detail="Google Places API error")

            if not isinstance(data, dict):
                print(f"[places] error: unexpected response structure (status {response.status_code}, type {type(data).__name__})")
                raise HTTPException(status_code=502, detail="Google Places API error")

            if response.status_code != 200:
                error = data.get("error")
                detail = error.get("message", "Google Places API error") if isinstance(error, dict) else "Google Places API error"
                print(f"[places] error: {detail}")
                raise HTTPException(status_code=502, detail=detail)

            page_places = data.get("places", [])
            if not isinstance(page_places, list):
                page_places = []
            places.extend(page_places)
            print(f"[places] page {page_num} -> {len(page_places)} results (total so far: {len(places)})")

            next_page_token = data.get("nextPageToken")
            if not next_page_token or len(places) >= limit:
                break

            body["pageToken"] = next_page_token
            page_num += 1
            await asyncio.sleep(2)  # token needs a moment to activate

    elapsed = time.perf_counter() - start
    print(f"[places] done, returning {min(len(places), limit)} places ({elapsed:.2f}s)")
    return places[:limit]
