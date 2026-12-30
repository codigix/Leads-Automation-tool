from app.schemas.business import simplify
from app.services.domain_age import parse_creation_date
from app.utils.domain_utils import extract_domain


def test_extract_domain_strips_www_and_scheme():
    assert extract_domain("https://www.example.com/path") == "example.com"
    assert extract_domain("http://example.co.in") == "example.co.in"
    assert extract_domain(None) is None
    assert extract_domain("") is None


def test_parse_creation_date_matches_known_labels():
    assert parse_creation_date("Creation Date: 2020-01-01T00:00:00Z\n") == "2020-01-01T00:00:00Z"
    assert parse_creation_date("Registered on: 01-Jan-2020") == "01-Jan-2020"
    assert parse_creation_date("no date here") is None


def test_simplify_extracts_expected_fields():
    place = {
        "id": "abc123",
        "displayName": {"text": "Acme Co"},
        "formattedAddress": "123 Main St",
        "websiteUri": "https://acme.test",
        "rating": 4.5,
        "reviews": [{"authorAttribution": {"displayName": "Jane"}, "rating": 5, "text": {"text": "Great"}}],
    }
    result = simplify(place)
    assert result["place_id"] == "abc123"
    assert result["name"] == "Acme Co"
    assert result["website"] == "https://acme.test"
    assert result["reviews"] == [{
        "author": "Jane", "rating": 5, "text": "Great",
        "published": None, "published_at": None, "review_url": None,
    }]
