def _text(value) -> str | None:
    """Google's Places API usually nests a "LocalizedText" as {"text": ...},
    but real-world responses have been observed to return a bare string (or
    omit the field as None) instead -- handle all three without crashing."""
    if isinstance(value, dict):
        return value.get("text")
    return value


def _component(components: list[dict], type_: str) -> str | None:
    for c in components or []:
        if type_ in (c.get("types") or []):
            return c.get("longText")
    return None


def simplify(p: dict) -> dict:
    address_components = p.get("addressComponents") or []
    return {
        "place_id": p.get("id"),
        "name": _text(p.get("displayName")),
        "address": p.get("formattedAddress"),
        "short_address": p.get("shortFormattedAddress"),
        "city": _component(address_components, "locality"),
        "state": _component(address_components, "administrative_area_level_1"),
        "pincode": _component(address_components, "postal_code"),
        "location": p.get("location"),
        "rating": p.get("rating"),
        "user_rating_count": p.get("userRatingCount"),
        "phone": p.get("nationalPhoneNumber"),
        "international_phone": p.get("internationalPhoneNumber"),
        "website": p.get("websiteUri"),
        "business_status": p.get("businessStatus"),
        "primary_type": _text(p.get("primaryTypeDisplayName")),
        "types": p.get("types"),
        "price_level": p.get("priceLevel"),
        "open_now": (p.get("regularOpeningHours") or {}).get("openNow"),
        "opening_hours": (p.get("regularOpeningHours") or {}).get("weekdayDescriptions"),
        "google_maps_url": p.get("googleMapsUri"),
        "photo_count": len(p.get("photos", [])),
        "reviews": [
            {
                "author": (r.get("authorAttribution") or {}).get("displayName"),
                "rating": r.get("rating"),
                "text": _text(r.get("text")),
                "published": r.get("relativePublishTimeDescription"),
                "published_at": r.get("publishTime"),
                "review_url": r.get("googleMapsUri"),
            }
            for r in p.get("reviews", [])
        ],
    }
