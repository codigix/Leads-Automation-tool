import re
import asyncio
from dotenv import load_dotenv
import os

load_dotenv()

GOOGLE_PLACES_API_KEY = os.environ.get("GOOGLE_PLACES_API_KEY")
PLACES_TEXTSEARCH_URL = "https://places.googleapis.com/v1/places:searchText"
FIELD_MASK = "places.*,nextPageToken"

JUSTDIAL_API_URL = os.environ.get("JUSTDIAL_API_URL", "http://127.0.0.1:8001")

WHOIS_PORT = 43
CREATION_DATE_RE = re.compile(
    r"(?:Creation Date|Created On|Created|Registered on|Registration Date|Domain Registration Date)\s*:\s*([^\r\n]+)",
    re.IGNORECASE,
)
MANUAL_VERIFICATION_LINKS = {
    "mca": "https://www.mca.gov.in/",
    "gst": "https://services.gst.gov.in/services/searchtp",
    "udyam": "https://udyamregistration.gov.in/",
}

EMAIL_PATTERN = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
CONTACT_PATHS = ["/", "/contact", "/contact-us", "/about", "/about-us"]
SCRAPE_CONCURRENCY = 10
scrape_semaphore = asyncio.Semaphore(SCRAPE_CONCURRENCY)

WHOIS_CONCURRENCY = int(os.environ.get("WHOIS_CONCURRENCY", 10))
RDAP_CONCURRENCY = int(os.environ.get("RDAP_CONCURRENCY", 10))
JUSTDIAL_CONCURRENCY = int(os.environ.get("JUSTDIAL_CONCURRENCY", 5))
whois_semaphore = asyncio.Semaphore(WHOIS_CONCURRENCY)
rdap_semaphore = asyncio.Semaphore(RDAP_CONCURRENCY)
justdial_semaphore = asyncio.Semaphore(JUSTDIAL_CONCURRENCY)

# Number of worker tasks used to process a batch of businesses during
# enrichment (domain-age, Hunter, website scraping, Justdial). This bounds
# task creation; it is separate from the provider-specific semaphores above,
# which bound actual concurrent external requests.
ENRICHMENT_WORKERS = int(os.environ.get("ENRICHMENT_WORKERS", 10))

# In-memory cache TTLs/sizes for repeated lookups within this process.
DOMAIN_AGE_CACHE_TTL = int(os.environ.get("DOMAIN_AGE_CACHE_TTL", 86400))  # 24h
DOMAIN_AGE_CACHE_SIZE = int(os.environ.get("DOMAIN_AGE_CACHE_SIZE", 2000))
GEOCODE_CACHE_TTL = int(os.environ.get("GEOCODE_CACHE_TTL", 86400))  # 24h
GEOCODE_CACHE_SIZE = int(os.environ.get("GEOCODE_CACHE_SIZE", 500))
JUSTDIAL_CACHE_TTL = int(os.environ.get("JUSTDIAL_CACHE_TTL", 3600))  # 1h
JUSTDIAL_CACHE_SIZE = int(os.environ.get("JUSTDIAL_CACHE_SIZE", 2000))
JUSTDIAL_LOCATION_CACHE_TTL = int(os.environ.get("JUSTDIAL_LOCATION_CACHE_TTL", 86400))  # 24h
JUSTDIAL_LOCATION_CACHE_SIZE = int(os.environ.get("JUSTDIAL_LOCATION_CACHE_SIZE", 500))

# Upper bounds on business-search request parameters, to cap API quota,
# memory and processing use per request.
MAX_RESULTS_LIMIT = int(os.environ.get("MAX_RESULTS_LIMIT", 100))
MAX_SEARCH_POOL_LIMIT = int(os.environ.get("MAX_SEARCH_POOL_LIMIT", 200))

# A business counts as "new" for /businesses/new if it has no website, or its
# website's domain is at most this many years old.
NEW_BUSINESS_MAX_DOMAIN_AGE_YEARS = float(os.environ.get("NEW_BUSINESS_MAX_DOMAIN_AGE_YEARS", 3))
