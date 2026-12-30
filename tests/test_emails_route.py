from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_scrape_emails_returns_clean_structured_response(monkeypatch):
    async def fake_scrape_contacts(website):
        return {
            "emails": [{"value": "info@acme.test", "source_url": "https://acme.test/contact"}],
            "phones": [{"value": "+919999999999", "source_url": "https://acme.test/contact"}],
            "sources": ["https://acme.test/contact"],
        }

    monkeypatch.setattr("app.api.routes.emails.scrape_contacts", fake_scrape_contacts)

    resp = client.get("/emails/scrape", params={"domain": "acme.test"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["website"] == "https://acme.test"
    assert body["emails"] == [{"email": "info@acme.test", "source": "website", "source_url": "https://acme.test/contact"}]
    assert body["total_emails_found"] == 1
    assert body["total_phones_found"] == 1
    assert body["scrape_status"] == "ok"


def test_scrape_emails_with_no_reachable_pages(monkeypatch):
    async def fake_scrape_contacts(website):
        return {"emails": [], "phones": [], "sources": []}

    monkeypatch.setattr("app.api.routes.emails.scrape_contacts", fake_scrape_contacts)

    resp = client.get("/emails/scrape", params={"domain": "unreachable.test"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["scrape_status"] == "no_pages_reachable"
    assert body["total_emails_found"] == 0
