import asyncio

from app import config
from app.services.business_enrichment import enrich_with_domain_age


def _patch_fast(monkeypatch, *, contacts=None, scrape=None, justdial_result=None):
    contacts = contacts or {"emails": [], "phone_numbers": [], "error": None}
    scrape = scrape or {"emails": [], "phones": [], "sources": []}

    async def fake_get_domain_age(domain):
        return {"domain": domain, "age_years": 1.0}

    async def fake_find_contacts(domain):
        return contacts

    async def fake_scrape_contacts(website):
        return scrape

    justdial_calls = []

    async def fake_find_business_details(name, city, **kwargs):
        justdial_calls.append((name, city))
        return justdial_result if justdial_result is not None else {"results": [], "error": None}

    monkeypatch.setattr("app.services.business_enrichment.domain_age_service.get_domain_age", fake_get_domain_age)
    monkeypatch.setattr("app.services.business_enrichment.contact_discovery.find_contacts", fake_find_contacts)
    monkeypatch.setattr("app.services.business_enrichment.website_contacts.scrape_contacts", fake_scrape_contacts)
    monkeypatch.setattr("app.services.business_enrichment.justdial.find_business_details", fake_find_business_details)
    return justdial_calls


def _place(i, website=None):
    return {"id": str(i), "displayName": {"text": f"Business {i}"}, "websiteUri": website}


async def test_processes_100_businesses_with_fixed_worker_pool(monkeypatch):
    monkeypatch.setattr(config, "ENRICHMENT_WORKERS", 10)
    monkeypatch.setattr("app.services.business_enrichment.ENRICHMENT_WORKERS", 10)
    _patch_fast(monkeypatch)

    places = [_place(i, website=f"https://biz{i}.test") for i in range(100)]
    results = await enrich_with_domain_age(places, "Pune")

    assert len(results) == 100
    assert all(r["domain_age"]["age_years"] == 1.0 for r in results)


async def test_original_result_ordering_is_preserved(monkeypatch):
    monkeypatch.setattr(config, "ENRICHMENT_WORKERS", 4)
    monkeypatch.setattr("app.services.business_enrichment.ENRICHMENT_WORKERS", 4)

    async def fake_get_domain_age(domain):
        # Slower for earlier domains, to catch ordering bugs.
        delay = 0.01 if domain.startswith("biz0") else 0.001
        await asyncio.sleep(delay)
        return {"domain": domain, "age_years": float(domain[3])}

    async def fake_find_contacts(domain):
        return {"emails": [], "phone_numbers": [], "error": None}

    async def fake_scrape_contacts(website):
        return {"emails": [], "phones": [], "sources": []}

    async def fake_find_business_details(name, city, **kwargs):
        return {"results": [], "error": None}

    monkeypatch.setattr("app.services.business_enrichment.domain_age_service.get_domain_age", fake_get_domain_age)
    monkeypatch.setattr("app.services.business_enrichment.contact_discovery.find_contacts", fake_find_contacts)
    monkeypatch.setattr("app.services.business_enrichment.website_contacts.scrape_contacts", fake_scrape_contacts)
    monkeypatch.setattr("app.services.business_enrichment.justdial.find_business_details", fake_find_business_details)

    places = [_place(i, website=f"https://biz{i}.test") for i in range(10)]
    results = await enrich_with_domain_age(places, "Pune")

    assert [r["name"] for r in results] == [f"Business {i}" for i in range(10)]
    assert [r["domain_age"]["age_years"] for r in results] == [float(i) for i in range(10)]


async def test_duplicate_domain_lookups_still_occur_only_once(monkeypatch):
    monkeypatch.setattr(config, "ENRICHMENT_WORKERS", 3)
    monkeypatch.setattr("app.services.business_enrichment.ENRICHMENT_WORKERS", 3)
    calls = []

    async def fake_get_domain_age(domain):
        calls.append(domain)
        return {"domain": domain, "age_years": 2.0}

    _patch_fast(monkeypatch)
    monkeypatch.setattr("app.services.business_enrichment.domain_age_service.get_domain_age", fake_get_domain_age)

    places = [_place(i, website="https://shared.test") for i in range(20)]
    results = await enrich_with_domain_age(places, "Pune")

    assert calls == ["shared.test"]
    assert all(r["domain_age"]["age_years"] == 2.0 for r in results)


async def test_businesses_without_domains_get_existing_empty_results(monkeypatch):
    monkeypatch.setattr(config, "ENRICHMENT_WORKERS", 10)
    monkeypatch.setattr("app.services.business_enrichment.ENRICHMENT_WORKERS", 10)
    _patch_fast(monkeypatch)

    places = [_place(i, website=None) for i in range(5)]
    results = await enrich_with_domain_age(places, "Pune")

    assert all(r["domain_age"]["status"] == "No website" for r in results)
    assert all(r["contacts"] == {"emails": [], "phone_numbers": []} for r in results)
    assert all(r["website_contacts"] == {"emails": [], "phones": [], "sources": []} for r in results)


async def test_justdial_processes_all_eligible_businesses(monkeypatch):
    monkeypatch.setattr(config, "ENRICHMENT_WORKERS", 4)
    monkeypatch.setattr("app.services.business_enrichment.ENRICHMENT_WORKERS", 4)
    calls = _patch_fast(monkeypatch)

    # All websiteless -> all eligible for Justdial.
    places = [_place(i, website=None) for i in range(12)]
    results = await enrich_with_domain_age(places, "Pune")

    assert len(calls) == 12
    assert all(r["justdial"] is not None for r in results)


async def test_justdial_skips_businesses_that_already_have_contacts(monkeypatch):
    monkeypatch.setattr(config, "ENRICHMENT_WORKERS", 4)
    monkeypatch.setattr("app.services.business_enrichment.ENRICHMENT_WORKERS", 4)
    calls = _patch_fast(monkeypatch, contacts={"emails": [{"email": "a@biz.test"}], "phone_numbers": [], "error": None})

    places = [_place(i, website=f"https://biz{i}.test") for i in range(12)]
    results = await enrich_with_domain_age(places, "Pune")

    assert calls == []
    assert all(r["justdial"] is None for r in results)


async def test_provider_semaphores_remain_effective_under_worker_pool(monkeypatch):
    monkeypatch.setattr(config, "ENRICHMENT_WORKERS", 50)
    monkeypatch.setattr("app.services.business_enrichment.ENRICHMENT_WORKERS", 50)
    monkeypatch.setattr(config, "justdial_semaphore", asyncio.Semaphore(2))

    from app.integrations import justdial
    monkeypatch.setattr(justdial, "justdial_semaphore", config.justdial_semaphore)

    active = 0
    max_active = 0

    async def fake_find_business_details(name, city, **kwargs):
        nonlocal active, max_active
        async with config.justdial_semaphore:
            active += 1
            max_active = max(max_active, active)
            await asyncio.sleep(0.01)
            active -= 1
        return {"results": [], "error": None}

    _patch_fast(monkeypatch)
    monkeypatch.setattr("app.services.business_enrichment.justdial.find_business_details", fake_find_business_details)

    places = [_place(i, website=None) for i in range(20)]
    await enrich_with_domain_age(places, "Pune")

    assert max_active <= 2


async def test_exception_in_one_lookup_is_handled_without_hanging(monkeypatch):
    monkeypatch.setattr(config, "ENRICHMENT_WORKERS", 4)
    monkeypatch.setattr("app.services.business_enrichment.ENRICHMENT_WORKERS", 4)

    async def flaky_get_domain_age(domain):
        if domain == "biz3.test":
            raise RuntimeError("domain-age service down")
        return {"domain": domain, "age_years": 1.0}

    _patch_fast(monkeypatch)
    monkeypatch.setattr("app.services.business_enrichment.domain_age_service.get_domain_age", flaky_get_domain_age)

    places = [_place(i, website=f"https://biz{i}.test") for i in range(6)]

    try:
        await enrich_with_domain_age(places, "Pune")
    except RuntimeError as exc:
        assert str(exc) == "domain-age service down"
    else:
        assert False, "expected the simulated domain-age failure to propagate"


async def test_existing_contact_and_domain_age_response_structure_unchanged(monkeypatch):
    monkeypatch.setattr(config, "ENRICHMENT_WORKERS", 10)
    monkeypatch.setattr("app.services.business_enrichment.ENRICHMENT_WORKERS", 10)
    _patch_fast(
        monkeypatch,
        contacts={"emails": [{"email": "a@biz.test"}], "phone_numbers": ["+911234567890"], "error": None},
        scrape={"emails": [], "phones": [], "sources": ["https://biz0.test"]},
    )

    places = [_place(0, website="https://biz0.test")]
    results = await enrich_with_domain_age(places, "Pune")

    r = results[0]
    assert set(r.keys()) >= {"domain_age", "contacts", "website_contacts", "justdial", "manual_verification"}
    assert r["contacts"] == {"emails": [{"email": "a@biz.test"}], "phone_numbers": ["+911234567890"], "error": None}
    assert r["website_contacts"] == {"emails": [], "phones": [], "sources": ["https://biz0.test"]}
