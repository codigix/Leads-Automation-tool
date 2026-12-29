from app.services.business_enrichment import enrich_with_domain_age


async def test_duplicate_domains_are_looked_up_once(monkeypatch):
    calls = []

    async def fake_get_domain_age(domain):
        calls.append(domain)
        return {"domain": domain, "age_years": 2.0}

    async def fake_find_contacts(domain):
        return {"emails": [], "phone_numbers": [], "error": None}

    async def fake_scrape_contacts(website):
        return {"emails": [], "phones": [], "sources": []}

    monkeypatch.setattr("app.services.business_enrichment.domain_age_service.get_domain_age", fake_get_domain_age)
    monkeypatch.setattr("app.services.business_enrichment.contact_discovery.find_contacts", fake_find_contacts)
    monkeypatch.setattr("app.services.business_enrichment.website_contacts.scrape_contacts", fake_scrape_contacts)

    places = [
        {"id": "1", "displayName": {"text": "A"}, "websiteUri": "https://shared.test"},
        {"id": "2", "displayName": {"text": "B"}, "websiteUri": "https://shared.test"},
        {"id": "3", "displayName": {"text": "C"}, "websiteUri": None},
    ]

    results = await enrich_with_domain_age(places)

    assert calls == ["shared.test"]
    assert results[0]["domain_age"]["age_years"] == 2.0
    assert results[1]["domain_age"]["age_years"] == 2.0
    assert results[2]["domain_age"]["status"] == "No website"
