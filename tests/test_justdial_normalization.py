import httpx

from app.integrations import justdial
from app.services.justdial_query_normalizer import normalize_business_name, resolve_justdial_location

# ---------------------------------------------------------------------------
# Helpers: a single httpx.AsyncClient.get mock that dispatches by host, so
# Nominatim and Justdial calls can be mocked independently in one test.
# ---------------------------------------------------------------------------

def _address(city, area=None, city_key="city", area_key="suburb"):
    addr = {city_key: city}
    if area:
        addr[area_key] = area
    return addr


def _nominatim_items(*addresses):
    return [{"address": a} for a in addresses]


def _dispatcher(nominatim_calls, justdial_calls, nominatim_items=None, justdial_results=None,
                 nominatim_status=200, justdial_status=200):
    async def fake_get(self, url, *args, **kwargs):
        params = kwargs.get("params")
        if "nominatim" in url:
            nominatim_calls.append(params)
            return httpx.Response(nominatim_status, json=nominatim_items or [], request=httpx.Request("GET", url))
        justdial_calls.append(params)
        return httpx.Response(justdial_status, json={"results": justdial_results or []}, request=httpx.Request("GET", url))

    return fake_get


# ---------------------------------------------------------------------------
# resolve_justdial_location: dynamic resolution via Nominatim
# ---------------------------------------------------------------------------

async def _resolve(monkeypatch, location, nominatim_items=None, nominatim_status=200):
    nominatim_calls = []
    monkeypatch.setattr(
        httpx.AsyncClient, "get",
        _dispatcher(nominatim_calls, [], nominatim_items=nominatim_items, nominatim_status=nominatim_status),
    )
    result = await resolve_justdial_location(location)
    return result, nominatim_calls


async def test_mumbai_bandra(monkeypatch):
    result, _ = await _resolve(monkeypatch, "Mumbai, Bandra", _nominatim_items(_address("Mumbai", "Bandra")))
    assert (result.city, result.area, result.resolved) == ("Mumbai", "Bandra", True)


async def test_mumbai_andheri(monkeypatch):
    result, _ = await _resolve(monkeypatch, "Mumbai, Andheri", _nominatim_items(_address("Mumbai", "Andheri")))
    assert (result.city, result.area, result.resolved) == ("Mumbai", "Andheri", True)


async def test_mumbai_borivali(monkeypatch):
    result, _ = await _resolve(monkeypatch, "Mumbai, Borivali", _nominatim_items(_address("Mumbai", "Borivali")))
    assert (result.city, result.area, result.resolved) == ("Mumbai", "Borivali", True)


async def test_pune_kothrud(monkeypatch):
    result, _ = await _resolve(monkeypatch, "Pune, Kothrud", _nominatim_items(_address("Pune", "Kothrud")))
    assert (result.city, result.area, result.resolved) == ("Pune", "Kothrud", True)


async def test_pune_baner(monkeypatch):
    result, _ = await _resolve(monkeypatch, "Pune, Baner", _nominatim_items(_address("Pune", "Baner")))
    assert (result.city, result.area, result.resolved) == ("Pune", "Baner", True)


async def test_pune_wakad(monkeypatch):
    result, _ = await _resolve(monkeypatch, "Pune, Wakad", _nominatim_items(_address("Pune", "Wakad")))
    assert (result.city, result.area, result.resolved) == ("Pune", "Wakad", True)


async def test_pune_hinjewadi(monkeypatch):
    result, _ = await _resolve(monkeypatch, "Pune, Hinjewadi", _nominatim_items(_address("Pune", "Hinjewadi")))
    assert (result.city, result.area, result.resolved) == ("Pune", "Hinjewadi", True)


async def test_nashik_city_only(monkeypatch):
    result, _ = await _resolve(monkeypatch, "Nashik", _nominatim_items(_address("Nashik")))
    assert (result.city, result.area, result.resolved) == ("Nashik", None, True)


async def test_delhi_rohini(monkeypatch):
    result, _ = await _resolve(monkeypatch, "Delhi, Rohini", _nominatim_items(_address("Delhi", "Rohini")))
    assert (result.city, result.area, result.resolved) == ("Delhi", "Rohini", True)


async def test_bengaluru_whitefield(monkeypatch):
    result, _ = await _resolve(monkeypatch, "Bengaluru, Whitefield", _nominatim_items(_address("Bengaluru", "Whitefield")))
    assert (result.city, result.area, result.resolved) == ("Bengaluru", "Whitefield", True)


async def test_existing_pcmc_alias_still_works_without_any_http_call(monkeypatch):
    calls = []
    monkeypatch.setattr(httpx.AsyncClient, "get", _dispatcher(calls, []))
    result = await resolve_justdial_location("PCMC, Pune")
    assert (result.city, result.area, result.resolved) == ("Pune", "Pimpri-Chinchwad", True)
    assert calls == []  # the alias table short-circuits before any geocoding request


async def test_unknown_location_is_unresolved(monkeypatch):
    result, _ = await _resolve(monkeypatch, "Zzqqxnotarealplace", nominatim_items=[])
    assert result.resolved is False


async def test_ambiguous_geocoding_results_are_unresolved(monkeypatch):
    result, _ = await _resolve(
        monkeypatch, "Springfield",
        _nominatim_items(_address("Springfield City A"), _address("Springfield City B")),
    )
    assert result.resolved is False


async def test_nominatim_failure_is_unresolved(monkeypatch):
    result, _ = await _resolve(monkeypatch, "Pune, Kothrud", nominatim_items=[], nominatim_status=503)
    assert result.resolved is False


async def test_repeated_location_is_a_cache_hit(monkeypatch):
    result1, calls = await _resolve(monkeypatch, "Pune, Kothrud", _nominatim_items(_address("Pune", "Kothrud")))
    monkeypatch.setattr(httpx.AsyncClient, "get", _dispatcher(calls, [], nominatim_items=_nominatim_items(_address("Pune", "Kothrud"))))
    result2 = await resolve_justdial_location("pune, kothrud")  # different casing, same place
    assert len(calls) == 1  # second lookup served from cache
    assert result1 == result2


async def test_different_areas_do_not_share_location_cache(monkeypatch):
    calls = []
    monkeypatch.setattr(httpx.AsyncClient, "get", _dispatcher(calls, [], nominatim_items=_nominatim_items(_address("Pune", "Baner"))))
    r1 = await resolve_justdial_location("Pune, Baner")
    monkeypatch.setattr(httpx.AsyncClient, "get", _dispatcher(calls, [], nominatim_items=_nominatim_items(_address("Pune", "Wakad"))))
    r2 = await resolve_justdial_location("Pune, Wakad")
    assert len(calls) == 2
    assert r1.area == "Baner" and r2.area == "Wakad"


# ---------------------------------------------------------------------------
# Business-name normalizer (unchanged by this change; still covered)
# ---------------------------------------------------------------------------

def test_name_long_seo_title():
    raw = "Minibot Media Solutions - Digital Marketing Agency in PCMC, Pune | Digital Marketing for Doctors"
    assert normalize_business_name(raw) == "Minibot Media Solutions"


def test_name_normal_business_name_unchanged():
    assert normalize_business_name("Prime Motors") == "Prime Motors"


def test_name_hyphenated_business_name_preserved():
    assert normalize_business_name("Mahalaxmi-Technologies") == "Mahalaxmi-Technologies"


def test_name_legal_suffix_preserved():
    assert normalize_business_name("Sharada Business Solutions Pvt. Ltd.") == "Sharada Business Solutions Pvt. Ltd."


# ---------------------------------------------------------------------------
# Integration with justdial.find_business_details
# ---------------------------------------------------------------------------

async def test_original_location_string_unchanged_after_lookup(monkeypatch):
    calls = []
    monkeypatch.setattr(httpx.AsyncClient, "get", _dispatcher(calls, calls, nominatim_items=_nominatim_items(_address("Mumbai", "Bandra"))))
    original_location = "Mumbai, Bandra"
    await justdial.find_business_details("Some Biz", original_location)
    assert original_location == "Mumbai, Bandra"


async def test_correct_city_and_area_sent_to_justdial(monkeypatch):
    nominatim_calls, justdial_calls = [], []
    monkeypatch.setattr(
        httpx.AsyncClient, "get",
        _dispatcher(nominatim_calls, justdial_calls, nominatim_items=_nominatim_items(_address("Mumbai", "Bandra"))),
    )
    await justdial.find_business_details("Business Name", "Mumbai, Bandra")
    assert justdial_calls == [{"name": "Business Name", "city": "Mumbai", "area": "Bandra"}]


async def test_area_omitted_when_none_resolved(monkeypatch):
    nominatim_calls, justdial_calls = [], []
    monkeypatch.setattr(
        httpx.AsyncClient, "get",
        _dispatcher(nominatim_calls, justdial_calls, nominatim_items=_nominatim_items(_address("Nashik"))),
    )
    await justdial.find_business_details("Spice Route", "Nashik")
    assert justdial_calls == [{"name": "Spice Route", "city": "Nashik"}]


async def test_no_http_request_for_unresolved_location(monkeypatch):
    nominatim_calls, justdial_calls = [], []
    monkeypatch.setattr(httpx.AsyncClient, "get", _dispatcher(nominatim_calls, justdial_calls, nominatim_items=[]))
    result = await justdial.find_business_details("Some Biz", "Zzqqxnotarealplace")
    assert justdial_calls == []  # Justdial itself is never called
    assert result["results"] == []
    assert result["error"] is not None


async def test_normalization_still_applies_but_name_city_alone_needs_manual_verification(monkeypatch):
    nominatim_calls, justdial_calls = [], []
    monkeypatch.setattr(
        httpx.AsyncClient, "get",
        _dispatcher(
            nominatim_calls, justdial_calls,
            nominatim_items=_nominatim_items(_address("Pune")),
            justdial_results=[{"name": "Nexus Software", "address": {"city": "Pune"}, "is_verified": True}],
        ),
    )
    result = await justdial.find_business_details("Nexus Software - Best IT Services in Pune", "Pune")
    assert justdial_calls == [{"name": "Nexus Software", "city": "Pune"}]  # SEO title still stripped before the lookup
    assert result["error"] is None
    # No phone to compare and no address overlap: name+city alone cannot
    # confirm identity, so nothing is attached.
    assert result["status"] == "needs_manual_verification"
    assert result["results"] == []
    assert result["candidates"][0]["name"] == "Nexus Software"


async def test_matching_phone_confirms_the_match_end_to_end(monkeypatch):
    nominatim_calls, justdial_calls = [], []
    monkeypatch.setattr(
        httpx.AsyncClient, "get",
        _dispatcher(
            nominatim_calls, justdial_calls,
            nominatim_items=_nominatim_items(_address("Pune")),
            justdial_results=[{
                "name": "Nexus Software", "address": {"city": "Pune"},
                "contact": {"phone": "+919876543210"}, "is_verified": True,
            }],
        ),
    )
    result = await justdial.find_business_details(
        "Nexus Software - Best IT Services in Pune", "Pune", phone="+919876543210",
    )
    assert result["error"] is None
    assert result["status"] == "confirmed_same_business"
    assert result["results"][0]["name"] == "Nexus Software"


async def test_phone_mismatch_prevents_promotion_end_to_end(monkeypatch):
    nominatim_calls, justdial_calls = [], []
    monkeypatch.setattr(
        httpx.AsyncClient, "get",
        _dispatcher(
            nominatim_calls, justdial_calls,
            nominatim_items=_nominatim_items(_address("Pune")),
            justdial_results=[
                {"name": "Naomi Mfg", "address": {"city": "Pune"}, "contact": {"phone": "+911111111111"}},
                {"name": "Naomi Mnf Co", "address": {"city": "Pune"}, "contact": {"phone": "+919876543210"}},
            ],
        ),
    )
    result = await justdial.find_business_details("Naomi Manufacturing", "Pune", phone="+919876543210")
    assert result["error"] is None
    # The better name match's phone contradicts Google's own phone for this
    # business, so the weaker-name candidate whose phone actually matches
    # wins instead.
    assert result["results"][0]["name"] == "Naomi Mnf Co"


async def test_justdial_http_failure_is_fail_soft(monkeypatch):
    nominatim_calls, justdial_calls = [], []
    monkeypatch.setattr(
        httpx.AsyncClient, "get",
        _dispatcher(nominatim_calls, justdial_calls, nominatim_items=_nominatim_items(_address("Pune")), justdial_status=500),
    )
    result = await justdial.find_business_details("Some Biz", "Pune")
    assert result["results"] == []
    assert result["error"] is not None
