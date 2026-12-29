import asyncio
import time
from urllib.parse import urljoin

import httpx
import phonenumbers
from bs4 import BeautifulSoup

from app.config import CONTACT_PATHS, EMAIL_PATTERN, scrape_semaphore
from app.security.ssrf_guard import SSRFBlocked, safe_get


async def _scrape_page(client: httpx.AsyncClient, url: str) -> dict:
    page_start = time.perf_counter()
    page_result = {"emails": [], "phones": [], "source": None}
    try:
        response = await safe_get(client, url)
        page_elapsed = time.perf_counter() - page_start
        if response.status_code != 200:
            print(f"[scrape] {url} -> HTTP {response.status_code}, skipping ({page_elapsed:.2f}s)")
            return page_result
        print(f"[scrape] {url} -> OK ({page_elapsed:.2f}s)")

        soup = BeautifulSoup(response.text, "html.parser")
        text = soup.get_text(" ", strip=True)

        for email in EMAIL_PATTERN.findall(text):
            page_result["emails"].append({"value": email.lower(), "source_url": str(response.url)})

        for match in phonenumbers.PhoneNumberMatcher(text, "IN"):
            number = phonenumbers.format_number(match.number, phonenumbers.PhoneNumberFormat.E164)
            page_result["phones"].append({"value": number, "source_url": str(response.url)})

        for link in soup.select('a[href^="mailto:"], a[href^="tel:"]'):
            href = link.get("href", "")
            if href.startswith("mailto:"):
                email = href[7:].split("?")[0]
                page_result["emails"].append({"value": email.lower(), "source_url": str(response.url)})
            elif href.startswith("tel:"):
                page_result["phones"].append({"value": href[4:].split("?")[0], "source_url": str(response.url)})

        page_result["source"] = str(response.url)
    except httpx.HTTPError as exc:
        print(f"[scrape] {url} -> request failed: {exc} ({time.perf_counter() - page_start:.2f}s)")
    except SSRFBlocked as exc:
        print(f"[scrape] {url} -> blocked: {exc} ({time.perf_counter() - page_start:.2f}s)")
    return page_result


async def scrape_contacts(website: str) -> dict:
    start = time.perf_counter()
    results = {"emails": [], "phones": [], "sources": []}
    headers = {"User-Agent": "BusinessContactResearch/1.0"}

    async with scrape_semaphore:
        print(f"[scrape] crawling {website}")
        async with httpx.AsyncClient(timeout=8, follow_redirects=False, headers=headers) as client:
            urls = [urljoin(website.rstrip("/") + "/", path.lstrip("/")) for path in CONTACT_PATHS]
            pages = await asyncio.gather(*(_scrape_page(client, url) for url in urls))

    for page in pages:
        results["emails"].extend(page["emails"])
        results["phones"].extend(page["phones"])
        if page["source"]:
            results["sources"].append(page["source"])

    results["emails"] = list({e["value"]: e for e in results["emails"]}.values())
    results["phones"] = list({p["value"]: p for p in results["phones"]}.values())
    elapsed = time.perf_counter() - start
    print(f"[scrape] {website} -> {len(results['emails'])} emails, {len(results['phones'])} phones ({elapsed:.2f}s total)")
    return results


async def no_scrape() -> dict:
    return {"emails": [], "phones": [], "sources": []}
