import importlib
import os

from fastapi.testclient import TestClient

from app import config
from app.main import app

client = TestClient(app)

PLACE = {"id": "1", "displayName": {"text": "Acme"}, "websiteUri": None}
RESULT = {"website": None, "domain_age": {"age_years": None}, "name": "Acme"}


def _patch(monkeypatch):
    captured = {}

    async def fake_search_places(business_name, location, limit):
        captured["limit"] = limit
        return [PLACE]

    async def fake_enrich(places, location):
        return [dict(RESULT)]

    monkeypatch.setattr("app.api.routes.businesses.search_places", fake_search_places)
    monkeypatch.setattr("app.api.routes.businesses.enrich_with_domain_age", fake_enrich)
    return captured


# ---------------------------------------------------------------------------
# /businesses max_results
# ---------------------------------------------------------------------------

def test_businesses_default_max_results(monkeypatch):
    captured = _patch(monkeypatch)
    resp = client.get("/businesses", params={"business_name": "cafe", "location": "Pune"})
    assert resp.status_code == 200
    assert captured["limit"] == 10


def test_businesses_max_results_at_limit(monkeypatch):
    _patch(monkeypatch)
    resp = client.get(
        "/businesses",
        params={"business_name": "cafe", "location": "Pune", "max_results": config.MAX_RESULTS_LIMIT},
    )
    assert resp.status_code == 200


def test_businesses_max_results_exceeding_limit(monkeypatch):
    _patch(monkeypatch)
    resp = client.get(
        "/businesses",
        params={"business_name": "cafe", "location": "Pune", "max_results": config.MAX_RESULTS_LIMIT + 1},
    )
    assert resp.status_code == 422


def test_businesses_max_results_zero_or_negative(monkeypatch):
    _patch(monkeypatch)
    for bad_value in (0, -1):
        resp = client.get(
            "/businesses",
            params={"business_name": "cafe", "location": "Pune", "max_results": bad_value},
        )
        assert resp.status_code == 422


# ---------------------------------------------------------------------------
# /businesses/new max_results + search_pool
# ---------------------------------------------------------------------------

def test_businesses_new_default_search_pool(monkeypatch):
    captured = _patch(monkeypatch)
    resp = client.get("/businesses/new", params={"business_name": "cafe", "location": "Pune"})
    assert resp.status_code == 200
    assert captured["limit"] == 60


def test_businesses_new_search_pool_at_limit(monkeypatch):
    _patch(monkeypatch)
    resp = client.get(
        "/businesses/new",
        params={"business_name": "cafe", "location": "Pune", "search_pool": config.MAX_SEARCH_POOL_LIMIT},
    )
    assert resp.status_code == 200


def test_businesses_new_search_pool_exceeding_limit(monkeypatch):
    _patch(monkeypatch)
    resp = client.get(
        "/businesses/new",
        params={"business_name": "cafe", "location": "Pune", "search_pool": config.MAX_SEARCH_POOL_LIMIT + 1},
    )
    assert resp.status_code == 422


# ---------------------------------------------------------------------------
# response structure + combined usage
# ---------------------------------------------------------------------------

def test_businesses_response_uses_structured_schema(monkeypatch):
    _patch(monkeypatch)
    resp = client.get("/businesses", params={"business_name": "cafe", "location": "Pune"})
    result = resp.json()["results"][0]
    assert result["business_name"] == "Acme"
    assert result["website"] == {
        "has_website": False, "url": None, "domain": None,
        "domain_age_years": None, "domain_registered_on": None,
    }


def test_both_endpoints_work_within_limits(monkeypatch):
    _patch(monkeypatch)
    resp1 = client.get(
        "/businesses",
        params={"business_name": "cafe", "location": "Pune", "max_results": 50},
    )
    resp2 = client.get(
        "/businesses/new",
        params={"business_name": "cafe", "location": "Pune", "max_results": 50, "search_pool": 100},
    )
    assert resp1.status_code == 200
    assert resp2.status_code == 200


def test_environment_configured_maximum_values(monkeypatch):
    monkeypatch.setenv("MAX_RESULTS_LIMIT", "5")
    monkeypatch.setenv("MAX_SEARCH_POOL_LIMIT", "7")
    try:
        importlib.reload(config)
        assert config.MAX_RESULTS_LIMIT == 5
        assert config.MAX_SEARCH_POOL_LIMIT == 7
    finally:
        monkeypatch.delenv("MAX_RESULTS_LIMIT", raising=False)
        monkeypatch.delenv("MAX_SEARCH_POOL_LIMIT", raising=False)
        importlib.reload(config)
    assert config.MAX_RESULTS_LIMIT == 100
    assert config.MAX_SEARCH_POOL_LIMIT == 200
