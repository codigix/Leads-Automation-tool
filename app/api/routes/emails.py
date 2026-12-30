from fastapi import APIRouter

from app.schemas.response import EmailEntry, EmailScrapeResponse, PhoneEntry
from app.scrapers.website_contacts import scrape_contacts

router = APIRouter()


@router.get("/emails/scrape", response_model=EmailScrapeResponse)
async def scrape_emails(domain: str):
    website = domain if domain.startswith("http") else f"https://{domain}"
    scraped = await scrape_contacts(website)
    emails = [EmailEntry(email=e["value"], source="website", source_url=e.get("source_url")) for e in scraped["emails"]]
    phones = [PhoneEntry(number=p["value"], source="website", source_url=p.get("source_url")) for p in scraped["phones"]]
    return EmailScrapeResponse(
        website=website,
        emails=emails,
        phone_numbers=phones,
        total_emails_found=len(emails),
        total_phones_found=len(phones),
        scrape_status="ok" if scraped["sources"] else "no_pages_reachable",
    )
