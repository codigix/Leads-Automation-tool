import time

from fastapi import APIRouter, Query

from app.config import MAX_RESULTS_LIMIT, MAX_SEARCH_POOL_LIMIT
from app.services.business_enrichment import enrich_with_domain_age
from app.services.business_search import search_places

router = APIRouter()


@router.get("/businesses")
async def find_businesses(
    business_name: str,
    location: str,
    max_results: int = Query(10, ge=1, le=MAX_RESULTS_LIMIT),
):
    start = time.perf_counter()
    places = await search_places(business_name, location, max_results)
    results = await enrich_with_domain_age(places, location)
    print(f"[/businesses] total request time: {time.perf_counter() - start:.2f}s")
    return {"results": results}


@router.get("/businesses/new")
async def find_new_businesses(
    business_name: str,
    location: str,
    max_results: int = Query(10, ge=1, le=MAX_RESULTS_LIMIT),
    search_pool: int = Query(60, ge=1, le=MAX_SEARCH_POOL_LIMIT),
):
    """Only businesses whose website domain is 1-2 years old."""
    start = time.perf_counter()
    places = await search_places(business_name, location, search_pool)
    results = await enrich_with_domain_age(places, location)
    new_results = [
        r for r in results
        if r["website"] is None or (r["domain_age"]["age_years"] is not None and 1 <= r["domain_age"]["age_years"] < 2)
    ]
    print(f"[/businesses/new] total request time: {time.perf_counter() - start:.2f}s")
    return {"results": new_results[:max_results]}
