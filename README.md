# Leads Automation Tool

FastAPI lead-generation API: searches Google Places, then enriches each
result with domain age (WHOIS/RDAP), Hunter.io contacts, and scraped
website emails/phones.

## Setup

```powershell
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env   # fill in GOOGLE_PLACES_API_KEY and HUNTER_API_KEY
```

## Run

```powershell
uvicorn app.main:app --reload
```

Docs at http://127.0.0.1:8000/docs.

## Endpoints

- `GET /emails?domain=`
- `GET /emails/scrape?domain=`
- `GET /businesses?business_name=&location=&max_results=`
- `GET /businesses/new?business_name=&location=&max_results=&search_pool=`

## Tests

```powershell
pip install -r requirements-dev.txt
pytest
```

Tests mock all external HTTP calls; no real/paid API calls are made.
