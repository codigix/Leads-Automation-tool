from urllib.parse import urlparse

import tldextract

# suffix_list_urls=() disables tldextract's live/periodic fetch of the public
# suffix list, so lookups only ever use the snapshot bundled with the package.
_extract = tldextract.TLDExtract(suffix_list_urls=())

# Multi-tenant hosting / website-builder platforms whose own registrable
# domain is never a business's own domain: a subdomain on one of these
# belongs to a different business each time, so its domain-age is meaningless
# as a signal. Add new platforms here as they come up.
SHARED_HOSTING_DOMAINS = {
    "wixsite.com",
    "carrd.co",
    "blogspot.com",
    "wordpress.com",
    "weebly.com",
    "grexa.site",
}


def extract_domain(website: str | None) -> str | None:
    """Return the registrable domain (public-suffix aware) for a website URL,
    e.g. "shop.example.com" -> "example.com", "business.co.in" -> "business.co.in"."""
    if not website:
        return None
    result = _extract(website)
    if result.domain and result.suffix:
        return f"{result.domain}.{result.suffix}"
    # No recognized public suffix (malformed URL, bare host, IP, etc.): fall
    # back to the old best-effort behavior so callers still get *something*.
    netloc = (urlparse(website).netloc or urlparse(website).path).split(":")[0].split("/")[0]
    domain = netloc[4:] if netloc.startswith("www.") else netloc
    return domain.strip(".") or None


def is_shared_hosting_domain(domain: str | None) -> bool:
    """True when `domain` (as returned by extract_domain) is itself a known
    hosting/website-builder platform rather than a business-owned domain."""
    return bool(domain) and domain.lower() in SHARED_HOSTING_DOMAINS
