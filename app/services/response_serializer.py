from app.schemas.response import (
    BusinessResponse,
    EmailEntry,
    GoogleBusiness,
    OnlinePresence,
    PhoneEntry,
    Review,
    Verification,
    Website,
)
from app.services.justdial_matching import _phone_digits, extract_contact_numbers


def _justdial_candidate(r: dict) -> dict | None:
    jd = r.get("justdial")
    if jd and jd.get("results"):
        return jd["results"][0]
    return None


def _dedupe_phones(entries: list[dict]) -> list[dict]:
    seen: dict[str, dict] = {}
    for e in entries:
        key = _phone_digits(e["number"]) or e["number"]
        seen.setdefault(key, e)
    return list(seen.values())


def _dedupe_emails(entries: list[dict]) -> list[dict]:
    seen: dict[str, dict] = {}
    for e in entries:
        key = e["email"].strip().lower()
        seen.setdefault(key, e)
    return list(seen.values())


def _phone_and_whatsapp(r: dict, jd_candidate: dict | None) -> tuple[list[dict], list[dict]]:
    phones = []
    whatsapp = []

    if r.get("phone"):
        phones.append({"number": r["phone"], "source": "google_places", "source_url": r.get("google_maps_url")})

    for p in (r.get("website_contacts") or {}).get("phones", []):
        phones.append({"number": p["value"], "source": "website", "source_url": p.get("source_url")})

    for p in (r.get("contacts") or {}).get("phone_numbers", []):
        value = p.get("value") if isinstance(p, dict) else p
        if value:
            phones.append({"number": value, "source": "hunter", "source_url": None})

    if jd_candidate:
        link = jd_candidate.get("link")
        for entry in extract_contact_numbers(jd_candidate):
            bucket = whatsapp if entry["field"] == "whatsapp" else phones
            bucket.append({"number": entry["raw"], "source": "justdial", "source_url": link})

    return _dedupe_phones(phones), _dedupe_phones(whatsapp)


def _emails(r: dict, jd_candidate: dict | None) -> list[dict]:
    emails = []

    for e in (r.get("website_contacts") or {}).get("emails", []):
        emails.append({"email": e["value"], "source": "website", "source_url": e.get("source_url")})

    for e in (r.get("contacts") or {}).get("emails", []):
        value = (e.get("email") or e.get("value")) if isinstance(e, dict) else e
        if value:
            emails.append({"email": value, "source": "hunter", "source_url": None})

    if jd_candidate:
        contact = jd_candidate.get("contact") or {}
        jd_emails = contact.get("emails") or ([contact["email"]] if contact.get("email") else [])
        for value in jd_emails:
            if value:
                emails.append({"email": value, "source": "justdial", "source_url": jd_candidate.get("link")})

    return _dedupe_emails(emails)


def _contact_person(jd_candidate: dict | None) -> dict | None:
    if not jd_candidate:
        return None
    persons = (jd_candidate.get("contact") or {}).get("contact_persons") or []
    if not persons or not persons[0].get("name"):
        return None
    return {"name": persons[0]["name"], "role": persons[0].get("role")}


def _business_description(jd_candidate: dict | None) -> str | None:
    if not jd_candidate:
        return None
    return jd_candidate.get("tagline") or jd_candidate.get("summary")


def _products_services(jd_candidate: dict | None) -> list[str] | None:
    if not jd_candidate:
        return None
    names = [s.get("name") if isinstance(s, dict) else s for s in (jd_candidate.get("services") or [])]
    names = [n for n in names if n]
    if not names:
        names = [c.get("name") for c in (jd_candidate.get("categories") or []) if c.get("name")]
    return names or None


def _select_reviews(reviews: list[dict]) -> list[dict]:
    """At most 3 reviews: exclude empty/rating-only, prefer a positive and a
    negative one when both exist, otherwise the most recent with text."""
    useful = [rv for rv in reviews if isinstance(rv.get("text"), str) and rv["text"].strip()]
    useful.sort(key=lambda rv: rv.get("published_at") or "", reverse=True)

    selected: list[dict] = []
    seen_ids: set[int] = set()

    def add(rv: dict | None) -> None:
        if rv is not None and id(rv) not in seen_ids:
            selected.append(rv)
            seen_ids.add(id(rv))

    add(next((rv for rv in useful if (rv.get("rating") or 0) >= 4), None))
    add(next((rv for rv in useful if (rv.get("rating") or 0) <= 2), None))
    for rv in useful:
        if len(selected) >= 3:
            break
        add(rv)

    selected.sort(key=lambda rv: rv.get("published_at") or "", reverse=True)
    return selected[:3]


def serialize_business(r: dict) -> BusinessResponse:
    jd = r.get("justdial")
    jd_candidate = _justdial_candidate(r)
    phones, whatsapp = _phone_and_whatsapp(r, jd_candidate)
    emails = _emails(r, jd_candidate)
    age = r.get("domain_age") or {}

    sources = set()
    if r.get("phone") or r.get("international_phone"):
        sources.add("google_places")
    wc = r.get("website_contacts") or {}
    if wc.get("emails") or wc.get("phones"):
        sources.add("website")
    if jd_candidate:
        sources.add("justdial")

    return BusinessResponse(
        business_id=r.get("place_id"),
        business_name=r.get("name"),
        business_category=r.get("primary_type"),
        business_description=_business_description(jd_candidate),
        products_services=_products_services(jd_candidate),
        address=r.get("address"),
        city=r.get("city"),
        state=r.get("state"),
        pincode=r.get("pincode"),
        phone_numbers=[PhoneEntry(**p) for p in phones],
        whatsapp_numbers=[PhoneEntry(**p) for p in whatsapp],
        emails=[EmailEntry(**e) for e in emails],
        contact_person=_contact_person(jd_candidate),
        website=Website(
            has_website=r.get("website") is not None,
            url=r.get("website"),
            domain=age.get("domain"),
            domain_age_years=age.get("age_years"),
            domain_registered_on=age.get("registered_on"),
        ),
        google_business=GoogleBusiness(
            rating=r.get("rating"),
            total_reviews=r.get("user_rating_count"),
            google_maps_url=r.get("google_maps_url"),
            top_reviews=[
                Review(
                    reviewer_name=rv.get("author"),
                    rating=rv.get("rating"),
                    review_text=rv["text"],
                    review_date=(rv.get("published_at") or "")[:10] or None,
                    review_url=rv.get("review_url"),
                )
                for rv in _select_reviews(r.get("reviews") or [])
            ],
        ),
        online_presence=OnlinePresence(
            has_website=r.get("website") is not None,
            has_email=bool(emails),
            has_phone=bool(phones) or bool(whatsapp),
        ),
        verification=Verification(
            google_places=True,
            justdial_status=jd.get("status") if jd else None,
            contact_sources=sorted(sources),
        ),
    )
