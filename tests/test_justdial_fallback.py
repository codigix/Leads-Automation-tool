from app.services.business_enrichment import enrich_with_domain_age


def _patch_common(monkeypatch, *, contacts, scrape, justdial_result=None, justdial_unavailable=False):
    async def fake_get_domain_age(domain):
        return {"domain": domain, "age_years": 2.0}

    async def fake_find_contacts(domain):
        return contacts

    async def fake_scrape_contacts(website):
        return scrape

    justdial_calls = []

    async def fake_find_business_details(name, city, **kwargs):
        justdial_calls.append((name, city))
        if justdial_unavailable:
            # mirrors the real integration's fail-soft shape on exception
            return {"results": [], "error": "Justdial service unavailable"}
        return justdial_result if justdial_result is not None else {"results": [{"name": name}], "error": None}

    monkeypatch.setattr("app.services.business_enrichment.domain_age_service.get_domain_age", fake_get_domain_age)
    monkeypatch.setattr("app.services.business_enrichment.contact_discovery.find_contacts", fake_find_contacts)
    monkeypatch.setattr("app.services.business_enrichment.website_contacts.scrape_contacts", fake_scrape_contacts)
    monkeypatch.setattr("app.services.business_enrichment.justdial.find_business_details", fake_find_business_details)
    return justdial_calls


EMPTY_CONTACTS = {"emails": [], "phone_numbers": [], "error": None}
EMPTY_SCRAPE = {"emails": [], "phones": [], "sources": []}
_PLACE = {"id": "1", "displayName": {"text": "Nexus Software"}, "websiteUri": "https://nexus.test"}


async def test_no_website_triggers_justdial(monkeypatch):
    place = {"id": "1", "displayName": {"text": "No Website Co"}, "websiteUri": None}
    calls = _patch_common(monkeypatch, contacts=EMPTY_CONTACTS, scrape=EMPTY_SCRAPE)

    results = await enrich_with_domain_age([place], "Pune")

    assert calls == [("No Website Co", "Pune")]
    assert results[0]["justdial"] is not None


async def test_hunter_email_found_skips_justdial(monkeypatch):
    calls = _patch_common(
        monkeypatch,
        contacts={"emails": [{"email": "a@nexus.test"}], "phone_numbers": [], "error": None},
        scrape=EMPTY_SCRAPE,
    )

    results = await enrich_with_domain_age([_PLACE], "Pune")

    assert calls == []
    assert results[0]["justdial"] is None


async def test_hunter_phone_found_skips_justdial(monkeypatch):
    calls = _patch_common(
        monkeypatch,
        contacts={"emails": [], "phone_numbers": ["+911234567890"], "error": None},
        scrape=EMPTY_SCRAPE,
    )

    results = await enrich_with_domain_age([_PLACE], "Pune")

    assert calls == []
    assert results[0]["justdial"] is None


async def test_scraper_email_found_skips_justdial(monkeypatch):
    calls = _patch_common(
        monkeypatch,
        contacts=EMPTY_CONTACTS,
        scrape={"emails": [{"value": "a@nexus.test", "source_url": "https://nexus.test"}], "phones": [], "sources": ["https://nexus.test"]},
    )

    results = await enrich_with_domain_age([_PLACE], "Pune")

    assert calls == []
    assert results[0]["justdial"] is None


async def test_scraper_phone_found_skips_justdial(monkeypatch):
    calls = _patch_common(
        monkeypatch,
        contacts=EMPTY_CONTACTS,
        scrape={"emails": [], "phones": [{"value": "+911234567890", "source_url": "https://nexus.test"}], "sources": ["https://nexus.test"]},
    )

    results = await enrich_with_domain_age([_PLACE], "Pune")

    assert calls == []
    assert results[0]["justdial"] is None


async def test_hunter_and_scraper_both_empty_triggers_justdial(monkeypatch):
    calls = _patch_common(monkeypatch, contacts=EMPTY_CONTACTS, scrape=EMPTY_SCRAPE)

    results = await enrich_with_domain_age([_PLACE], "Pune")

    assert calls == [("Nexus Software", "Pune")]
    assert results[0]["justdial"] is not None


async def test_hunter_rate_limited_and_scraper_empty_triggers_justdial(monkeypatch):
    calls = _patch_common(
        monkeypatch,
        contacts={"emails": [], "phone_numbers": [], "error": "rate limit exceeded"},
        scrape=EMPTY_SCRAPE,
    )

    results = await enrich_with_domain_age([_PLACE], "Pune")

    assert calls == [("Nexus Software", "Pune")]
    assert results[0]["justdial"] is not None


async def test_hunter_empty_and_scraper_whitespace_only_triggers_justdial(monkeypatch):
    calls = _patch_common(
        monkeypatch,
        contacts=EMPTY_CONTACTS,
        scrape={"emails": [{"value": "   ", "source_url": "https://nexus.test"}], "phones": [], "sources": []},
    )

    results = await enrich_with_domain_age([_PLACE], "Pune")

    assert calls == [("Nexus Software", "Pune")]
    assert results[0]["justdial"] is not None


async def test_justdial_unavailable_preserves_other_results(monkeypatch):
    calls = _patch_common(monkeypatch, contacts=EMPTY_CONTACTS, scrape=EMPTY_SCRAPE, justdial_unavailable=True)

    results = await enrich_with_domain_age([_PLACE], "Pune")

    assert calls == [("Nexus Software", "Pune")]
    assert results[0]["domain_age"]["age_years"] == 2.0
    assert results[0]["contacts"] == EMPTY_CONTACTS
    assert results[0]["website_contacts"] == EMPTY_SCRAPE
    assert results[0]["justdial"] == {"results": [], "error": "Justdial service unavailable"}


async def test_existing_justdial_ranking_is_preserved(monkeypatch):
    ranked = {
        "results": [
            {"name": "Nexus Software System", "address": {"city": "Pune"}},
            {"name": "Nexus Software System", "address": {"city": "Bangalore"}},
        ],
        "error": None,
    }
    calls = _patch_common(monkeypatch, contacts=EMPTY_CONTACTS, scrape=EMPTY_SCRAPE, justdial_result=ranked)

    results = await enrich_with_domain_age([_PLACE], "Pune")

    assert calls == [("Nexus Software", "Pune")]
    assert results[0]["justdial"] == ranked


async def test_multiple_businesses_processed_correctly(monkeypatch):
    no_website = {"id": "1", "displayName": {"text": "No Website Co"}, "websiteUri": None}
    has_contacts = {"id": "2", "displayName": {"text": "Has Contacts Co"}, "websiteUri": "https://hascontacts.test"}
    needs_fallback = {"id": "3", "displayName": {"text": "Needs Fallback Co"}, "websiteUri": "https://needsfallback.test"}

    async def fake_get_domain_age(domain):
        return {"domain": domain, "age_years": 2.0}

    async def fake_find_contacts(domain):
        if domain == "hascontacts.test":
            return {"emails": [{"email": "a@hascontacts.test"}], "phone_numbers": [], "error": None}
        return {"emails": [], "phone_numbers": [], "error": None}

    async def fake_scrape_contacts(website):
        return {"emails": [], "phones": [], "sources": []}

    justdial_calls = []

    async def fake_find_business_details(name, city, **kwargs):
        justdial_calls.append((name, city))
        return {"results": [{"name": name}], "error": None}

    monkeypatch.setattr("app.services.business_enrichment.domain_age_service.get_domain_age", fake_get_domain_age)
    monkeypatch.setattr("app.services.business_enrichment.contact_discovery.find_contacts", fake_find_contacts)
    monkeypatch.setattr("app.services.business_enrichment.website_contacts.scrape_contacts", fake_scrape_contacts)
    monkeypatch.setattr("app.services.business_enrichment.justdial.find_business_details", fake_find_business_details)

    results = await enrich_with_domain_age([no_website, has_contacts, needs_fallback], "Pune")

    assert sorted(justdial_calls) == sorted([("No Website Co", "Pune"), ("Needs Fallback Co", "Pune")])
    assert results[0]["justdial"] is not None
    assert results[1]["justdial"] is None
    assert results[2]["justdial"] is not None


async def test_justdial_concurrency_limit_is_respected(monkeypatch):
    import asyncio

    from app import config

    monkeypatch.setattr(config, "justdial_semaphore", asyncio.Semaphore(2))

    max_seen = 0
    active = 0

    async def fake_get_domain_age(domain):
        return {"domain": domain, "age_years": 2.0}

    async def fake_find_contacts(domain):
        return {"emails": [], "phone_numbers": [], "error": None}

    async def fake_scrape_contacts(website):
        return {"emails": [], "phones": [], "sources": []}

    async def fake_client_get(self, url, params=None, **kwargs):
        nonlocal active, max_seen
        async with config.justdial_semaphore:
            active += 1
            max_seen = max(max_seen, active)
            await asyncio.sleep(0.01)
            active -= 1

        class _Resp:
            status_code = 200

            def json(self):
                return {"results": [], "error": None}

        return _Resp()

    monkeypatch.setattr("app.services.business_enrichment.domain_age_service.get_domain_age", fake_get_domain_age)
    monkeypatch.setattr("app.services.business_enrichment.contact_discovery.find_contacts", fake_find_contacts)
    monkeypatch.setattr("app.services.business_enrichment.website_contacts.scrape_contacts", fake_scrape_contacts)

    import httpx
    monkeypatch.setattr(httpx.AsyncClient, "get", fake_client_get)

    places = [
        {"id": str(i), "displayName": {"text": f"Co {i}"}, "websiteUri": None}
        for i in range(6)
    ]

    await enrich_with_domain_age(places, "Pune")

    assert max_seen <= 2
