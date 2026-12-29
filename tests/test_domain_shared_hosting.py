import httpx

from app.services import domain_age
from app.utils.domain_utils import extract_domain, is_shared_hosting_domain

# ---------------------------------------------------------------------------
# extract_domain: public-suffix-aware extraction
# ---------------------------------------------------------------------------

def test_extract_domain_normal_com():
    assert extract_domain("https://www.example.com") == "example.com"


def test_extract_domain_normal_in():
    assert extract_domain("https://business.in") == "business.in"


def test_extract_domain_multipart_suffix_co_in():
    assert extract_domain("https://business.co.in") == "business.co.in"


def test_extract_domain_normal_business_subdomain():
    # a business's own subdomain resolves to its own registrable domain
    assert extract_domain("https://shop.example.com") == "example.com"


def test_extract_domain_grexa_subdomain():
    assert extract_domain("https://mahalaxmi-technologies.grexa.site") == "grexa.site"


def test_extract_domain_wixsite_subdomain():
    assert extract_domain("https://business.wixsite.com") == "wixsite.com"


def test_extract_domain_carrd_subdomain():
    assert extract_domain("https://business.carrd.co") == "carrd.co"


def test_extract_domain_blogspot_subdomain():
    assert extract_domain("https://business.blogspot.com") == "blogspot.com"


def test_extract_domain_custom_domain_on_wix_hosting():
    # a business's own registered domain, even if it happens to be hosted on
    # Wix infrastructure, is not itself "wixsite.com" and must not be flagged
    assert extract_domain("https://www.mybusiness.com") == "mybusiness.com"
    assert not is_shared_hosting_domain(extract_domain("https://www.mybusiness.com"))


def test_extract_domain_malformed_url():
    assert extract_domain("not a url!!") is not None  # does not crash
    assert extract_domain("") is None
    assert extract_domain(None) is None


# ---------------------------------------------------------------------------
# is_shared_hosting_domain
# ---------------------------------------------------------------------------

def test_is_shared_hosting_domain_true_for_known_platforms():
    for domain in ("wixsite.com", "carrd.co", "blogspot.com", "wordpress.com", "weebly.com", "grexa.site"):
        assert is_shared_hosting_domain(domain)


def test_is_shared_hosting_domain_false_for_business_domain():
    assert not is_shared_hosting_domain("example.com")
    assert not is_shared_hosting_domain("business.co.in")


# ---------------------------------------------------------------------------
# domain_age: shared-hosting domains short-circuit to Unknown, no WHOIS/RDAP call
# ---------------------------------------------------------------------------

async def test_shared_hosting_result_is_unknown_without_upstream_call(monkeypatch):
    calls = []

    async def fake_fetch_rdap(domain):
        calls.append(domain)
        return httpx.Response(200, json={}, request=httpx.Request("GET", "https://example.test"))

    async def fake_whois_query(host, query, timeout=5):
        calls.append((host, query))
        return ""

    monkeypatch.setattr(domain_age, "fetch_rdap", fake_fetch_rdap)
    monkeypatch.setattr(domain_age, "whois_query", fake_whois_query)

    result = await domain_age.get_domain_age("wixsite.com")

    assert calls == []
    assert result["status"] == "Unknown"
    assert result["age_years"] is None
    assert result["domain"] == "wixsite.com"


async def test_shared_hosting_result_never_classified_new_or_growing(monkeypatch):
    async def fake_fetch_rdap(domain):
        raise AssertionError("must not call RDAP for shared-hosting domains")

    monkeypatch.setattr(domain_age, "fetch_rdap", fake_fetch_rdap)

    result = await domain_age.get_domain_age("blogspot.com")

    assert result["status"] not in ("New (<1 yr)", "Growing (1-3 yrs)", "Established (3+ yrs)")
    assert result["status"] == "Unknown"


# ---------------------------------------------------------------------------
# normal domain-age calculations unaffected
# ---------------------------------------------------------------------------

async def test_normal_domain_age_calculation_unchanged(monkeypatch):
    async def fake_fetch_rdap(domain):
        return httpx.Response(
            200,
            json={"events": [{"eventAction": "registration", "eventDate": "2020-01-01T00:00:00Z"}]},
            request=httpx.Request("GET", "https://example.test"),
        )

    monkeypatch.setattr(domain_age, "fetch_rdap", fake_fetch_rdap)

    result = await domain_age.get_domain_age("example.com")

    assert result["age_years"] is not None
    assert result["status"] in ("New (<1 yr)", "Growing (1-3 yrs)", "Established (3+ yrs)")


# ---------------------------------------------------------------------------
# existing domain-age cache behavior remains correct
# ---------------------------------------------------------------------------

async def test_domain_age_cache_still_works_for_normal_domains(monkeypatch):
    calls = []

    async def fake_fetch_rdap(domain):
        calls.append(domain)
        return httpx.Response(
            200,
            json={"events": [{"eventAction": "registration", "eventDate": "2020-01-01T00:00:00Z"}]},
            request=httpx.Request("GET", "https://example.test"),
        )

    monkeypatch.setattr(domain_age, "fetch_rdap", fake_fetch_rdap)

    first = await domain_age.get_domain_age("cached-example.com")
    second = await domain_age.get_domain_age("cached-example.com")

    assert len(calls) == 1
    assert first == second
