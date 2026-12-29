from urllib.parse import urlparse


def extract_domain(website: str | None) -> str | None:
    if not website:
        return None
    netloc = (urlparse(website).netloc or urlparse(website).path).split(":")[0]
    domain = netloc[4:] if netloc.startswith("www.") else netloc
    return domain.strip(".") or None
