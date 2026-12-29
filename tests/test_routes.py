from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_emails_endpoint_reports_missing_api_key(monkeypatch):
    monkeypatch.setattr("app.integrations.hunter.HUNTER_API_KEY", None)
    resp = client.get("/emails", params={"domain": "example.com"})
    assert resp.status_code == 200
    assert resp.json() == {"emails": [], "phone_numbers": [], "error": "HUNTER_API_KEY is not set"}


def test_businesses_endpoint_returns_enriched_results(monkeypatch):
    place = {"id": "1", "displayName": {"text": "Acme"}, "websiteUri": None}

    async def fake_search_places(business_name, location, limit):
        return [place]

    async def fake_enrich(places):
        return [{"website": None, "domain_age": {"age_years": None}, "name": "Acme"}]

    monkeypatch.setattr("app.api.routes.businesses.search_places", fake_search_places)
    monkeypatch.setattr("app.api.routes.businesses.enrich_with_domain_age", fake_enrich)

    resp = client.get("/businesses", params={"business_name": "cafe", "location": "Pune"})
    assert resp.status_code == 200
    assert resp.json() == {"results": [{"website": None, "domain_age": {"age_years": None}, "name": "Acme"}]}


def test_businesses_new_filters_by_domain_age(monkeypatch):
    enriched = [
        {"website": None, "domain_age": {"age_years": None}, "name": "no-website"},
        {"website": "https://a.test", "domain_age": {"age_years": 1.5}, "name": "one-to-two-years"},
        {"website": "https://b.test", "domain_age": {"age_years": 5.0}, "name": "established"},
    ]

    async def fake_search_places(business_name, location, limit):
        return []

    async def fake_enrich(places):
        return enriched

    monkeypatch.setattr("app.api.routes.businesses.search_places", fake_search_places)
    monkeypatch.setattr("app.api.routes.businesses.enrich_with_domain_age", fake_enrich)

    resp = client.get("/businesses/new", params={"business_name": "cafe", "location": "Pune"})
    assert resp.status_code == 200
    names = [r["name"] for r in resp.json()["results"]]
    assert names == ["no-website", "one-to-two-years"]
