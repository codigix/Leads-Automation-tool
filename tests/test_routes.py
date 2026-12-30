from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_emails_endpoint_is_removed():
    resp = client.get("/emails", params={"domain": "example.com"})
    assert resp.status_code == 404


def test_businesses_endpoint_returns_enriched_results(monkeypatch):
    place = {"id": "1", "displayName": {"text": "Acme"}, "websiteUri": None}

    async def fake_search_places(business_name, location, limit):
        return [place]

    async def fake_enrich(places, location):
        assert location == "Pune"
        return [{"website": None, "domain_age": {"age_years": None}, "name": "Acme"}]

    monkeypatch.setattr("app.api.routes.businesses.search_places", fake_search_places)
    monkeypatch.setattr("app.api.routes.businesses.enrich_with_domain_age", fake_enrich)

    resp = client.get("/businesses", params={"business_name": "cafe", "location": "Pune"})
    assert resp.status_code == 200
    result = resp.json()["results"][0]
    assert result["business_name"] == "Acme"
    assert result["website"]["has_website"] is False


def test_businesses_new_filters_by_domain_age(monkeypatch):
    enriched = [
        {"website": None, "domain_age": {"age_years": None}, "name": "no-website"},
        {"website": "https://a.test", "domain_age": {"age_years": 0.5}, "name": "brand-new"},
        {"website": "https://b.test", "domain_age": {"age_years": 3.0}, "name": "at-cutoff"},
        {"website": "https://c.test", "domain_age": {"age_years": None}, "name": "unknown-age"},
        {"website": "https://d.test", "domain_age": {"age_years": 3.1}, "name": "just-over-cutoff"},
        {"website": "https://e.test", "domain_age": {"age_years": 10.0}, "name": "established"},
    ]

    async def fake_search_places(business_name, location, limit):
        return []

    async def fake_enrich(places, location):
        return enriched

    monkeypatch.setattr("app.api.routes.businesses.search_places", fake_search_places)
    monkeypatch.setattr("app.api.routes.businesses.enrich_with_domain_age", fake_enrich)

    resp = client.get("/businesses/new", params={"business_name": "cafe", "location": "Pune"})
    assert resp.status_code == 200
    names = [r["business_name"] for r in resp.json()["results"]]
    assert names == ["no-website", "brand-new", "at-cutoff"]
    assert all(r["lead_filter"]["matched"] is True for r in resp.json()["results"])
