from app.services.response_serializer import serialize_business

BASE = {
    "place_id": "p1",
    "name": "Acme Traders",
    "primary_type": "Hardware Store",
    "address": "123 Main St, Pune",
    "city": "Pune",
    "state": "Maharashtra",
    "pincode": "411001",
    "phone": None,
    "international_phone": None,
    "website": None,
    "google_maps_url": "https://maps.google.com/?cid=1",
    "rating": 4.2,
    "user_rating_count": 10,
    "reviews": [],
    "domain_age": {"age_years": None, "domain": None, "registered_on": None},
    "contacts": {"emails": [], "phone_numbers": []},
    "website_contacts": {"emails": [], "phones": [], "sources": []},
    "justdial": None,
}


def _business(**overrides) -> dict:
    return {**BASE, **overrides}


def test_business_with_no_website():
    biz = serialize_business(_business())
    assert biz.website.has_website is False
    assert biz.online_presence.has_website is False


def test_business_with_website_and_domain_age():
    biz = serialize_business(_business(
        website="https://acme.test",
        domain_age={"age_years": 2.5, "domain": "acme.test", "registered_on": "2023-01-01T00:00:00Z"},
    ))
    assert biz.website.model_dump() == {
        "has_website": True, "url": "https://acme.test", "domain": "acme.test",
        "domain_age_years": 2.5, "domain_registered_on": "2023-01-01T00:00:00Z",
    }


def test_business_with_website_extracted_contacts():
    biz = serialize_business(_business(
        website="https://acme.test",
        website_contacts={
            "emails": [{"value": "info@acme.test", "source_url": "https://acme.test/contact"}],
            "phones": [{"value": "+919999999999", "source_url": "https://acme.test/contact"}],
            "sources": ["https://acme.test/contact"],
        },
    ))
    assert [e.model_dump() for e in biz.emails] == [{"email": "info@acme.test", "source": "website", "source_url": "https://acme.test/contact"}]
    assert [p.model_dump() for p in biz.phone_numbers] == [{"number": "+919999999999", "source": "website", "source_url": "https://acme.test/contact"}]
    assert biz.online_presence.has_email is True
    assert biz.online_presence.has_phone is True


def test_business_with_confirmed_justdial_match():
    jd_candidate = {
        "name": "Acme Traders", "link": "https://justdial.test/acme",
        "tagline": "Hardware and tools", "services": [{"name": "Tool rental"}],
        "contact": {
            "phone": None, "mobile": "9876543210", "landline": None, "whatsapp": "9123456789",
            "email": "contact@acme.test", "emails": ["contact@acme.test"],
            "contact_persons": [{"name": "Ramesh", "role": "Owner"}],
        },
        "address": {"text": "123 Main St, Pune", "city": "Pune"},
        "business": {"gst_number": "27AAA"},
    }
    biz = serialize_business(_business(justdial={"status": "confirmed_same_business", "results": [jd_candidate]}))
    assert biz.verification.justdial_status == "confirmed_same_business"
    assert biz.business_description == "Hardware and tools"
    assert biz.products_services == ["Tool rental"]
    assert biz.contact_person.model_dump() == {"name": "Ramesh", "role": "Owner"}
    assert "justdial" in biz.verification.contact_sources
    numbers = {p.number for p in biz.phone_numbers}
    assert "9876543210" in numbers
    assert {w.number for w in biz.whatsapp_numbers} == {"9123456789"}
    assert any(e.email == "contact@acme.test" for e in biz.emails)


def test_business_with_no_justdial_match():
    biz = serialize_business(_business(justdial={"status": "no_match", "results": []}))
    assert biz.verification.justdial_status == "no_match"
    assert biz.phone_numbers == []
    assert biz.contact_person is None


def test_business_with_unverified_justdial_candidates_not_attached():
    # "results" is only ever populated once verified; "candidates" holds the
    # rest for debugging and must never surface in the public response.
    biz = serialize_business(_business(justdial={
        "status": "needs_manual_verification", "results": [],
        "candidates": [{"name": "Maybe Acme", "contact": {"phone": "1112223333"}}],
    }))
    assert biz.verification.justdial_status == "needs_manual_verification"
    assert biz.phone_numbers == []
    assert biz.contact_person is None


def test_business_with_whatsapp_and_mobile_numbers_not_lost():
    jd_candidate = {"name": "Acme", "contact": {"whatsapp": "9000000001", "mobile": "9000000002"}, "address": {}}
    biz = serialize_business(_business(justdial={"status": "confirmed_same_business", "results": [jd_candidate]}))
    assert {w.number for w in biz.whatsapp_numbers} == {"9000000001"}
    assert {p.number for p in biz.phone_numbers} == {"9000000002"}


def test_business_with_missing_contact_details():
    biz = serialize_business(_business())
    assert biz.phone_numbers == []
    assert biz.whatsapp_numbers == []
    assert biz.emails == []
    assert biz.contact_person is None
    assert biz.online_presence.model_dump() == {"has_website": False, "has_email": False, "has_phone": False}


def _review(text, rating, published_at):
    return {"author": "A", "rating": rating, "text": text, "published": None, "published_at": published_at, "review_url": None}


def test_business_with_positive_and_negative_reviews():
    reviews = [
        _review("Great service", 5, "2026-01-03T00:00:00Z"),
        _review("Terrible experience", 1, "2026-01-01T00:00:00Z"),
        _review("It was okay", 3, "2026-01-02T00:00:00Z"),
    ]
    biz = serialize_business(_business(reviews=reviews))
    ratings = [r.rating for r in biz.google_business.top_reviews]
    assert 5 in ratings
    assert 1 in ratings


def test_business_with_no_review_text():
    reviews = [{"author": "A", "rating": 5, "text": None, "published": None, "published_at": None, "review_url": None}]
    biz = serialize_business(_business(reviews=reviews))
    assert biz.google_business.top_reviews == []


def test_business_with_fewer_than_3_useful_reviews():
    reviews = [_review("Good", 5, "2026-01-01T00:00:00Z")]
    biz = serialize_business(_business(reviews=reviews))
    assert len(biz.google_business.top_reviews) == 1


def test_business_with_more_than_3_available_reviews():
    reviews = [_review(f"Review {i}", 5, f"2026-01-0{i}T00:00:00Z") for i in range(1, 6)]
    biz = serialize_business(_business(reviews=reviews))
    assert len(biz.google_business.top_reviews) == 3


def test_duplicate_contacts_from_multiple_sources_deduplicated():
    biz = serialize_business(_business(
        phone="9999999999",
        website="https://acme.test",
        website_contacts={"emails": [], "phones": [{"value": "9999999999", "source_url": "https://acme.test"}], "sources": ["https://acme.test"]},
    ))
    assert len(biz.phone_numbers) == 1
    assert biz.phone_numbers[0].source == "google_places"


def test_no_raw_provider_data_leaks_into_response():
    jd_candidate = {"name": "Acme", "contact": {"mobile": "9000000002"}, "address": {}, "media": {"photos_count": 18}}
    biz = serialize_business(_business(justdial={"status": "confirmed_same_business", "results": [jd_candidate]}))
    dumped = biz.model_dump()
    assert "media" not in str(dumped.keys())
    assert "candidates" not in dumped
