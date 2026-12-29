def simplify(p: dict) -> dict:
    return {
        "place_id": p.get("id"),
        "name": p.get("displayName", {}).get("text"),
        "address": p.get("formattedAddress"),
        "short_address": p.get("shortFormattedAddress"),
        "location": p.get("location"),
        "rating": p.get("rating"),
        "user_rating_count": p.get("userRatingCount"),
        "phone": p.get("nationalPhoneNumber"),
        "international_phone": p.get("internationalPhoneNumber"),
        "website": p.get("websiteUri"),
        "business_status": p.get("businessStatus"),
        "primary_type": p.get("primaryTypeDisplayName", {}).get("text"),
        "types": p.get("types"),
        "price_level": p.get("priceLevel"),
        "open_now": p.get("regularOpeningHours", {}).get("openNow"),
        "opening_hours": p.get("regularOpeningHours", {}).get("weekdayDescriptions"),
        "google_maps_url": p.get("googleMapsUri"),
        "photo_count": len(p.get("photos", [])),
        "reviews": [
            {
                "author": r.get("authorAttribution", {}).get("displayName"),
                "rating": r.get("rating"),
                "text": r.get("text", {}).get("text"),
                "published": r.get("relativePublishTimeDescription"),
            }
            for r in p.get("reviews", [])
        ],
    }
