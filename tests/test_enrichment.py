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

    async def fake_find_business_details(name, city):
        return {"results": [], "error": None}

    monkeypatch.setattr("app.services.business_enrichment.justdial.find_business_details", fake_find_business_details)

    places = [
        {"id": "1", "displayName": {"text": "A"}, "websiteUri": "https://shared.test"},
        {"id": "2", "displayName": {"text": "B"}, "websiteUri": "https://shared.test"},
        {"id": "3", "displayName": {"text": "C"}, "websiteUri": None},
    ]

    results = await enrich_with_domain_age(places, "Pune")

    assert calls == ["shared.test"]
    assert results[0]["domain_age"]["age_years"] == 2.0
    assert results[1]["domain_age"]["age_years"] == 2.0
    assert results[2]["domain_age"]["status"] == "No website"


async def test_justdial_is_looked_up_for_websiteless_places_and_skipped_when_contacts_found(monkeypatch):
    async def fake_get_domain_age(domain):
        return {"domain": domain, "age_years": 2.0}

    async def fake_find_contacts(domain):
        return {"emails": [{"email": "sales@haswebsite.test"}], "phone_numbers": [], "error": None}

    async def fake_scrape_contacts(website):
        return {"emails": [], "phones": [], "sources": []}

    justdial_calls = []

    async def fake_find_business_details(name, city):
        justdial_calls.append((name, city))
        return {"results": [{"name": name}], "error": None}

    monkeypatch.setattr("app.services.business_enrichment.domain_age_service.get_domain_age", fake_get_domain_age)
    monkeypatch.setattr("app.services.business_enrichment.contact_discovery.find_contacts", fake_find_contacts)
    monkeypatch.setattr("app.services.business_enrichment.website_contacts.scrape_contacts", fake_scrape_contacts)
    monkeypatch.setattr("app.services.business_enrichment.justdial.find_business_details", fake_find_business_details)

    places = [
        {"id": "1", "displayName": {"text": "No Website Co"}, "websiteUri": None},
        {"id": "2", "displayName": {"text": "Has Website Co"}, "websiteUri": "https://haswebsite.test"},
    ]

    results = await enrich_with_domain_age(places, "Mumbai")

    assert justdial_calls == [("No Website Co", "Mumbai")]
    assert results[0]["justdial"] == {"results": [{"name": "No Website Co"}], "error": None}
    assert results[1]["justdial"] is None
