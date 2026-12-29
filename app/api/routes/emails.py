from fastapi import APIRouter

from app.integrations.hunter import find_contacts
from app.scrapers.website_contacts import scrape_contacts

router = APIRouter()


@router.get("/emails")
async def find_emails(domain: str):
    return await find_contacts(domain)


@router.get("/emails/scrape")
async def scrape_emails(domain: str):
    website = domain if domain.startswith("http") else f"https://{domain}"
    return await scrape_contacts(website)
