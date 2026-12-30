import time

from fastapi import APIRouter, Query

from app.config import MAX_RESULTS_LIMIT, MAX_SEARCH_POOL_LIMIT, NEW_BUSINESS_MAX_DOMAIN_AGE_YEARS
from app.schemas.response import BusinessListResponse, LeadFilter
from app.services.business_enrichment import enrich_with_domain_age
from app.services.business_search import search_places
from app.services.response_serializer import serialize_business

router = APIRouter()

NEW_BUSINESS_LEAD_FILTER = f"no_website_or_domain_age_leq_{NEW_BUSINESS_MAX_DOMAIN_AGE_YEARS:g}_years"


@router.get("/businesses", response_model=BusinessListResponse)
async def find_businesses(
    business_name: str,
    location: str,
    max_results: int = Query(10, ge=1, le=MAX_RESULTS_LIMIT),
):
    start = time.perf_counter()
    places = await search_places(business_name, location, max_results)
    results = await enrich_with_domain_age(places, location)
    print(f"[/businesses] total request time: {time.perf_counter() - start:.2f}s")
    return {"results": [serialize_business(r) for r in results]}


@router.get("/businesses/new", response_model=BusinessListResponse)
async def find_new_businesses(
    business_name: str,
    location: str,
    max_results: int = Query(10, ge=1, le=MAX_RESULTS_LIMIT),
    search_pool: int = Query(60, ge=1, le=MAX_SEARCH_POOL_LIMIT),
):
    """Only businesses with no website, or a website domain no older than
    NEW_BUSINESS_MAX_DOMAIN_AGE_YEARS."""
    start = time.perf_counter()
    places = await search_places(business_name, location, search_pool)
    results = await enrich_with_domain_age(places, location)
    new_results = [
        r for r in results
        if r["website"] is None
        or (r["domain_age"]["age_years"] is not None and r["domain_age"]["age_years"] <= NEW_BUSINESS_MAX_DOMAIN_AGE_YEARS)
    ]
    print(f"[/businesses/new] total request time: {time.perf_counter() - start:.2f}s")
    businesses = []
    for r in new_results[:max_results]:
        biz = serialize_business(r)
        biz.lead_filter = LeadFilter(filter=NEW_BUSINESS_LEAD_FILTER, matched=True)
        businesses.append(biz)
    return {"results": businesses}
