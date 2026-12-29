import pytest

from app.integrations import justdial, nominatim
from app.services import domain_age
from app.services import justdial_query_normalizer


@pytest.fixture(autouse=True)
def _reset_caches():
    """Each test gets a clean slate: the integration caches are module-level
    singletons that would otherwise leak cached results (and in-flight
    single-flight futures) across tests reusing the same domains/names."""
    for cache in (domain_age._cache, nominatim._cache, justdial._cache, justdial_query_normalizer._location_cache):
        cache._entries.clear()
        cache._inflight.clear()
    yield
