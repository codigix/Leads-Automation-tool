import re
import time
from datetime import datetime, timezone

from app.config import CREATION_DATE_RE, DOMAIN_AGE_CACHE_SIZE, DOMAIN_AGE_CACHE_TTL
from app.integrations.rdap import fetch_rdap
from app.integrations.whois import whois_query
from app.utils.cache import AsyncTTLCache
from app.utils.domain_utils import is_shared_hosting_domain

_cache = AsyncTTLCache("domain_age", DOMAIN_AGE_CACHE_TTL, DOMAIN_AGE_CACHE_SIZE)


def parse_creation_date(text: str) -> str | None:
    match = CREATION_DATE_RE.search(text)
    return match.group(1).strip() if match else None


def _unreliable_age(domain: str) -> dict:
    return {
        "domain": domain,
        "registry_domain_id": None,
        "domain_status": [],
        "nameservers": [],
        "registered_on": None,
        "expires_on": None,
        "updated_on": None,
        "age_years": None,
        "status": "Unknown",
    }


async def get_domain_age(domain: str) -> dict:
    if is_shared_hosting_domain(domain):
        print(f"[domain_age] {domain} is a shared-hosting/website-builder domain; its registration date "
              f"belongs to the platform, not the business, so the age signal is unreliable and skipped")
        return _unreliable_age(domain)

    return await _cache.get_or_set(
        domain.strip().lower(),
        lambda: _lookup_domain_age(domain),
        should_cache=lambda result: result["status"] != "Unknown",
    )


async def _lookup_domain_age(domain: str) -> dict:
    start = time.perf_counter()
    print(f"[domain_age] checking {domain}")
    created = None
    expires = None
    updated = None
    nameservers = []
    domain_status = []
    registry_domain_id = None

    try:
        if domain.endswith(".in"):
            created = parse_creation_date(await whois_query("whois.nixiregistry.in", domain))
        else:
            resp = await fetch_rdap(domain)
            if resp.status_code == 200:
                data = resp.json()
                registry_domain_id = data.get("handle")
                domain_status = data.get("status", [])
                nameservers = [ns.get("ldhName") for ns in data.get("nameservers", []) if ns.get("ldhName")]
                for event in data.get("events", []):
                    action = event.get("eventAction")
                    if action == "registration":
                        created = event.get("eventDate")
                    elif action == "expiration":
                        expires = event.get("eventDate")
                    elif action in ("last changed", "last update of RDAP database"):
                        updated = event.get("eventDate")
            if not created:
                tld = domain.rsplit(".", 1)[-1]
                iana_text = await whois_query("whois.iana.org", tld)
                ref_match = re.search(r"whois:\s*(\S+)", iana_text, re.IGNORECASE)
                if ref_match:
                    created = parse_creation_date(await whois_query(ref_match.group(1), domain))
    except Exception:
        pass

    result = {
        "domain": domain,
        "registry_domain_id": registry_domain_id,
        "domain_status": domain_status,
        "nameservers": nameservers,
        "registered_on": created,
        "expires_on": expires,
        "updated_on": updated,
        "age_years": None,
        "status": "Unknown",
    }

    if not created:
        print(f"[domain_age] {domain} -> no creation date found ({time.perf_counter() - start:.2f}s)")
        return result

    try:
        created_dt = datetime.fromisoformat(created.replace("Z", "+00:00"))
    except ValueError:
        print(f"[domain_age] {domain} -> unparseable date '{created}' ({time.perf_counter() - start:.2f}s)")
        return result

    age_years = round((datetime.now(timezone.utc) - created_dt).days / 365.25, 1)
    result["age_years"] = age_years
    result["status"] = (
        "New (<1 yr)" if age_years < 1
        else "Growing (1-3 yrs)" if age_years < 3
        else "Established (3+ yrs)"
    )
    elapsed = time.perf_counter() - start
    print(f"[domain_age] {domain} -> registered_on={created} age_years={result['age_years']} status={result['status']} ({elapsed:.2f}s)")
    return result


async def no_domain() -> dict:
    return {
        "domain": None,
        "registry_domain_id": None,
        "domain_status": [],
        "nameservers": [],
        "registered_on": None,
        "expires_on": None,
        "updated_on": None,
        "age_years": None,
        "status": "No website",
    }
