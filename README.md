# Leads Automation Tool

FastAPI lead-generation API: searches Google Places, then enriches each
result with domain age (WHOIS/RDAP), Hunter.io contacts, scraped website
emails/phones, and — for businesses with no website — a Justdial lookup
(contacts, address, hours, GST, services, photos, reviews) from the separate
[Just-dial-scrapper](../Just-dial-scrapper) service.

Run that service separately before calling `/businesses` or `/businesses/new`
if you want Justdial data for websiteless leads:

```powershell
cd ..\Just-dial-scrapper
.venv\Scripts\activate
uvicorn fastapi_app:app --port 8001
```

Set `JUSTDIAL_API_URL` in `.env` if it runs somewhere other than
`http://127.0.0.1:8001`. If it's unreachable, the `justdial` field in the
response just carries an error instead of breaking the request.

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
