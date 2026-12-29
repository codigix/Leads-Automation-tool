import re
import time
from dataclasses import dataclass

import httpx

from app.config import JUSTDIAL_LOCATION_CACHE_SIZE, JUSTDIAL_LOCATION_CACHE_TTL
from app.integrations.nominatim import NOMINATIM_SEARCH_URL
from app.utils.cache import AsyncTTLCache

# Small, exceptional overrides for localities whose own Justdial "city" does
# not match their administrative city (e.g. Pimpri-Chinchwad is its own
# municipal corporation, but Justdial files it under Pune). Everything else
# is resolved dynamically via Nominatim -- do not add ordinary cities or
# neighbourhoods here.
AREA_ALIASES = {
    "pcmc": ("Pune", "Pimpri-Chinchwad"),
    "pimpri chinchwad": ("Pune", "Pimpri-Chinchwad"),
    "pimpri-chinchwad": ("Pune", "Pimpri-Chinchwad"),
    "pimpri": ("Pune", "Pimpri"),
    "chinchwad": ("Pune", "Chinchwad"),
}

# Plain city names used often enough (and already relied on elsewhere) to
# short-circuit without a geocoding round trip. Only applied when the whole
# input is exactly one of these -- "Mumbai, Bandra" still goes to dynamic
# resolution below so its area isn't silently dropped.
CITY_ALIASES = {
    "pune": "Pune",
    "mumbai": "Mumbai",
}

_location_cache = AsyncTTLCache("justdial_location", JUSTDIAL_LOCATION_CACHE_TTL, JUSTDIAL_LOCATION_CACHE_SIZE)


@dataclass(frozen=True)
class NormalizedLocation:
    city: str | None
    area: str | None
    resolved: bool


def _tokenize(location: str) -> list[str]:
    """Pieces split on commas, plus each piece's individual words, so both a
    whole multi-word alias key (e.g. "pimpri chinchwad") and single words
    (e.g. "pcmc") can match."""
    pieces = [re.sub(r"\s+", " ", p.strip().lower()) for p in location.split(",") if p.strip()]
    tokens = []
    for piece in pieces:
        tokens.append(piece)
        tokens.extend(piece.split(" "))
    seen = []
    for token in tokens:
        if token and token not in seen:
            seen.append(token)
    return seen


def _match_area_alias(location: str) -> tuple[str, str] | None:
    hits = {AREA_ALIASES[t] for t in _tokenize(location) if t in AREA_ALIASES}
    if len(hits) == 1:
        return next(iter(hits))
    return None  # no alias, or two conflicting aliases named together


async def resolve_justdial_location(location: str | None) -> NormalizedLocation:
    """Resolve a free-form location (as used for Google Places/Nominatim,
    never modified here) into an explicit Justdial city + area. Checks the
    small exceptional-alias table first, then falls back to live Nominatim
    geocoding for everything else. Never guesses: an unknown or ambiguous
    location comes back unresolved."""
    if not location or not location.strip():
        return NormalizedLocation(None, None, False)

    alias = _match_area_alias(location)
    if alias:
        return NormalizedLocation(alias[0], alias[1], True)

    key = re.sub(r"\s+", " ", location.strip().lower())
    plain_city = CITY_ALIASES.get(key)
    if plain_city:
        return NormalizedLocation(plain_city, None, True)

    return await _location_cache.get_or_set(
        key,
        lambda: _lookup_via_nominatim(location),
        should_cache=lambda result: result.resolved,
    )


def _extract_city_area(address: dict) -> tuple[str | None, str | None]:
    city = address.get("city") or address.get("town") or address.get("village") or address.get("municipality")
    area = address.get("suburb") or address.get("neighbourhood") or address.get("quarter") or address.get("city_district")
    return city, area


async def _lookup_via_nominatim(location: str) -> NormalizedLocation:
    start = time.perf_counter()
    print(f"[justdial-location] resolving '{location}' via Nominatim")
    try:
        async with httpx.AsyncClient(timeout=10, headers={"User-Agent": "leads-automation-tool"}) as client:
            resp = await client.get(
                NOMINATIM_SEARCH_URL,
                params={"q": location, "format": "json", "addressdetails": 1, "limit": 5},
            )
    except Exception as exc:
        print(f"[justdial-location] request failed for '{location}': {exc} ({time.perf_counter() - start:.2f}s)")
        return NormalizedLocation(None, None, False)

    elapsed = time.perf_counter() - start
    if resp.status_code != 200:
        print(f"[justdial-location] upstream HTTP error for '{location}': status {resp.status_code} ({elapsed:.2f}s)")
        return NormalizedLocation(None, None, False)

    try:
        data = resp.json()
    except ValueError:
        print(f"[justdial-location] non-JSON response for '{location}' ({elapsed:.2f}s)")
        return NormalizedLocation(None, None, False)

    if not isinstance(data, list) or not data:
        print(f"[justdial-location] no geocoding match for '{location}' ({elapsed:.2f}s)")
        return NormalizedLocation(None, None, False)

    candidates = []
    for item in data:
        if not isinstance(item, dict):
            continue
        address = item.get("address")
        if not isinstance(address, dict):
            continue
        city, area = _extract_city_area(address)
        if city:
            candidates.append((city, area))

    if not candidates:
        print(f"[justdial-location] '{location}' had no usable city field ({elapsed:.2f}s)")
        return NormalizedLocation(None, None, False)

    # Several returned results naming different cities means the input is
    # ambiguous (e.g. a neighbourhood name that exists in more than one
    # city) -- don't guess which one was meant.
    distinct_cities = {city for city, _ in candidates[:3]}
    if len(distinct_cities) > 1:
        print(f"[justdial-location] ambiguous location '{location}': candidates {distinct_cities} ({elapsed:.2f}s)")
        return NormalizedLocation(None, None, False)

    city, area = candidates[0]
    print(f"[justdial-location] '{location}' -> city={city!r} area={area!r} ({elapsed:.2f}s)")
    return NormalizedLocation(city, area, True)


# A title separator has spaces around it ("Name - Description"); a hyphen
# with no surrounding spaces ("Mahalaxmi-Technologies") is part of the name
# and must be left alone.
_SEO_SEPARATOR = re.compile(r"\s[-|]\s")


def normalize_business_name(name: str | None) -> str:
    """Conservatively reduce an SEO-style Google Places title to the plain
    company name for a Justdial query: cut at the first clear title
    separator, but never touch legal suffixes or real hyphenated names."""
    if not name or not name.strip():
        return ""
    collapsed = re.sub(r"\s+", " ", name.strip())
    match = _SEO_SEPARATOR.search(collapsed)
    if match:
        collapsed = collapsed[: match.start()].strip()
    return collapsed
