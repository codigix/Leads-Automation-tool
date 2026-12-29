# Refactor plan

Single 419-line `main.py` split by responsibility into `app/`, with no behavior
change. Mapping, old -> new:

- `extract_domain` -> `app/utils/domain_utils.py`
- `whois_query` -> `app/integrations/whois.py`
- RDAP HTTP call (inline in `get_domain_age`) -> `app/integrations/rdap.py` (`fetch_rdap`)
- `geocode_location` -> `app/integrations/nominatim.py`
- Google Places POST call (inline in `search_places`) -> `app/integrations/google_places.py` (`text_search`)
- `find_contacts` -> `app/integrations/hunter.py`
- `get_domain_age`, `parse_creation_date`, `_no_domain` -> `app/services/domain_age.py`
- `_no_contacts` -> `app/services/contact_discovery.py` (re-exports `find_contacts`)
- `_scrape_page`, `scrape_contacts`, `_no_scrape` -> `app/scrapers/website_contacts.py`
- `search_places` (pagination/geocode orchestration) -> `app/services/business_search.py`
- `simplify` -> `app/schemas/business.py`
- `enrich_with_domain_age` -> `app/services/business_enrichment.py`
- route handlers -> `app/api/routes/emails.py`, `app/api/routes/businesses.py`
- env vars/constants -> `app/config.py`
- `FastAPI()` + router wiring -> `app/main.py`; top-level `main.py` kept as a
  1-line shim (`from app.main import app`) so `uvicorn main:app` still works.

No file in the suggested layout was skipped except `app/schemas/business.py`
holding a plain-dict transformer rather than a pydantic model (keeps response
JSON byte-for-byte identical — introducing pydantic models risked changing
field presence/ordering for an unrequested feature).

## Optimization made

`enrich_with_domain_age` used to call `get_domain_age`, `find_contacts`, and
`scrape_contacts` once per place, even when multiple places share the same
domain/website (common with duplicate Places results). Added
`_gather_by_key` in `business_enrichment.py`: dedupes by domain/website first,
looks each one up once, then maps the result back onto every place that
shares it. Output is identical (same dict content for duplicates); verified
with `tests/test_enrichment.py`, which asserts a shared domain is only
looked up once.

Left unchanged: per-call `httpx.AsyncClient` creation (except Google Places
pagination, which already reused one client and still does). Pooling clients
across unrelated calls would need proving no behavioral difference under
concurrency, which isn't worth the risk for this codebase's size.
