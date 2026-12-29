import asyncio
import time
from typing import Awaitable, Callable

from app.config import MANUAL_VERIFICATION_LINKS
from app.schemas.business import simplify
from app.scrapers import website_contacts
from app.services import contact_discovery
from app.services import domain_age as domain_age_service
from app.utils.domain_utils import extract_domain


async def _gather_by_key(
    keys: list[str | None],
    lookup: Callable[[str], Awaitable[dict]],
    empty: Callable[[], Awaitable[dict]],
) -> list[dict]:
    """Run `lookup(key)` once per distinct key (skipping falsy keys), then map
    results back onto the original key list so duplicate domains/websites in
    one request don't trigger duplicate external lookups."""
    unique_keys = list(dict.fromkeys(k for k in keys if k))
    looked_up = await asyncio.gather(*(lookup(k) for k in unique_keys))
    by_key = dict(zip(unique_keys, looked_up))
    return [by_key[k] if k else await empty() for k in keys]


async def enrich_with_domain_age(places: list[dict]) -> list[dict]:
    overall_start = time.perf_counter()
    print(f"[enrich] enriching {len(places)} places")
    results = [simplify(p) for p in places]
    domains = [extract_domain(r["website"]) for r in results]
    websites = [r["website"] for r in results]

    stage_start = time.perf_counter()
    print("[enrich] running domain-age lookups...")
    domain_ages = await _gather_by_key(domains, domain_age_service.get_domain_age, domain_age_service.no_domain)
    print(f"[enrich] domain-age stage done ({time.perf_counter() - stage_start:.2f}s)")

    stage_start = time.perf_counter()
    print("[enrich] running Hunter email lookups...")
    contacts = await _gather_by_key(domains, contact_discovery.find_contacts, contact_discovery.no_contacts)
    print(f"[enrich] Hunter stage done ({time.perf_counter() - stage_start:.2f}s)")

    stage_start = time.perf_counter()
    print("[enrich] scraping business websites...")
    scraped = await _gather_by_key(websites, website_contacts.scrape_contacts, website_contacts.no_scrape)
    print(f"[enrich] scrape stage done ({time.perf_counter() - stage_start:.2f}s)")

    for r, age, contact, scrape in zip(results, domain_ages, contacts, scraped):
        r["domain_age"] = age
        r["contacts"] = contact
        r["website_contacts"] = scrape
        r["manual_verification"] = MANUAL_VERIFICATION_LINKS
    print(f"[enrich] done enriching {len(results)} places ({time.perf_counter() - overall_start:.2f}s total)")
    return results
