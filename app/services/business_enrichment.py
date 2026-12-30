import time
from typing import Awaitable, Callable

from app.config import ENRICHMENT_WORKERS, MANUAL_VERIFICATION_LINKS
from app.integrations import justdial
from app.schemas.business import simplify
from app.scrapers import website_contacts
from app.services import contact_discovery
from app.services import domain_age as domain_age_service
from app.utils.domain_utils import extract_domain
from app.utils.worker_pool import run_with_workers


async def _no_justdial() -> None:
    return None


def _has_text(value) -> bool:
    return isinstance(value, str) and value.strip() != ""


def _hunter_has_contacts(contact: dict) -> bool:
    emails = contact.get("emails") or []
    phones = contact.get("phone_numbers") or []
    return any(_has_text(e.get("email")) for e in emails) or any(_has_text(p) for p in phones)


def _scrape_has_contacts(scrape: dict) -> bool:
    emails = scrape.get("emails") or []
    phones = scrape.get("phones") or []
    return any(_has_text(e.get("value")) for e in emails) or any(_has_text(p.get("value")) for p in phones)


async def _gather_by_key(
    keys: list[str | None],
    lookup: Callable[[str], Awaitable[dict]],
    empty: Callable[[], Awaitable[dict]],
) -> list[dict]:
    """Run `lookup(key)` once per distinct key (skipping falsy keys), then map
    results back onto the original key list so duplicate domains/websites in
    one request don't trigger duplicate external lookups."""
    unique_keys = list(dict.fromkeys(k for k in keys if k))
    looked_up = await run_with_workers([lambda k=k: lookup(k) for k in unique_keys], ENRICHMENT_WORKERS)
    by_key = dict(zip(unique_keys, looked_up))
    return [by_key[k] if k else await empty() for k in keys]


async def enrich_with_domain_age(places: list[dict], location: str | None = None) -> list[dict]:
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

    stage_start = time.perf_counter()
    print("[enrich] looking up businesses on Justdial (no website, or no usable contacts found)...")
    justdial_factories = [
        (lambda r=r: justdial.find_business_details(r["name"], location, phone=r["phone"], address=r["address"]))
        if r["name"] and location and (
            not r["website"]
            or (not _hunter_has_contacts(contact) and not _scrape_has_contacts(scrape))
        )
        else _no_justdial
        for r, contact, scrape in zip(results, contacts, scraped)
    ]
    justdial_lookups = await run_with_workers(justdial_factories, ENRICHMENT_WORKERS)
    print(f"[enrich] Justdial stage done ({time.perf_counter() - stage_start:.2f}s)")

    for r, age, contact, scrape, jd in zip(results, domain_ages, contacts, scraped, justdial_lookups):
        r["domain_age"] = age
        r["contacts"] = contact
        r["website_contacts"] = scrape
        r["justdial"] = jd
        r["manual_verification"] = MANUAL_VERIFICATION_LINKS
    print(f"[enrich] done enriching {len(results)} places ({time.perf_counter() - overall_start:.2f}s total)")
    return results
