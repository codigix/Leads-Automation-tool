import re
import asyncio
from dotenv import load_dotenv
import os

load_dotenv()

GOOGLE_PLACES_API_KEY = os.environ.get("GOOGLE_PLACES_API_KEY")
PLACES_TEXTSEARCH_URL = "https://places.googleapis.com/v1/places:searchText"
FIELD_MASK = "places.*,nextPageToken"

HUNTER_API_KEY = os.environ.get("HUNTER_API_KEY")
HUNTER_DOMAIN_SEARCH_URL = "https://api.hunter.io/v2/domain-search"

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
