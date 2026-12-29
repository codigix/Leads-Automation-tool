import time

import httpx

from app.config import HUNTER_API_KEY, HUNTER_DOMAIN_SEARCH_URL


async def find_contacts(domain: str) -> dict:
    start = time.perf_counter()
    print(f"[hunter] searching emails for {domain}")
    if not HUNTER_API_KEY:
        return {"emails": [], "phone_numbers": [], "error": "HUNTER_API_KEY is not set"}
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(
                HUNTER_DOMAIN_SEARCH_URL,
                params={"domain": domain, "api_key": HUNTER_API_KEY},
            )
        body = resp.json()
        if resp.status_code != 200:
            detail = body.get("errors", [{}])[0].get("details", f"Hunter API error (HTTP {resp.status_code})")
            print(f"[hunter] {domain} -> error: {detail} ({time.perf_counter() - start:.2f}s)")
            return {"emails": [], "phone_numbers": [], "error": detail}
        emails_data = body.get("data", {}).get("emails", [])
    except Exception as exc:
        print(f"[hunter] {domain} -> exception: {exc} ({time.perf_counter() - start:.2f}s)")
        return {"emails": [], "phone_numbers": [], "error": str(exc)}

    emails = [
        {
            "email": e.get("value"),
            "type": e.get("type"),
            "confidence": e.get("confidence"),
            "first_name": e.get("first_name"),
            "last_name": e.get("last_name"),
            "position": e.get("position"),
        }
        for e in emails_data
    ]
    phone_numbers = sorted({e.get("phone_number") for e in emails_data if e.get("phone_number")})
    elapsed = time.perf_counter() - start
    print(f"[hunter] {domain} -> {len(emails)} emails, {len(phone_numbers)} phone numbers ({elapsed:.2f}s)")
    return {"emails": emails, "phone_numbers": phone_numbers, "error": None}
