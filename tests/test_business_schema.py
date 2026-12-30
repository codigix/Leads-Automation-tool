from app.schemas.business import simplify

# Regression coverage for a real crash found during real-world validation:
# Google's Places API returns LocalizedText fields (displayName, text, etc.)
# as {"text": ...} nested objects most of the time, but some real responses
# return a bare string, or omit the field as None, instead.


def test_review_text_as_bare_string_does_not_crash():
    place = {
        "id": "1",
        "displayName": {"text": "Some Business"},
        "reviews": [{"text": "great service", "rating": 5}],
    }
    result = simplify(place)
    assert result["reviews"][0]["text"] == "great service"


def test_display_name_as_bare_string_does_not_crash():
    place = {"id": "1", "displayName": "Some Business"}
    result = simplify(place)
    assert result["name"] == "Some Business"


def test_missing_optional_nested_fields_default_to_none():
    place = {"id": "1", "displayName": None, "regularOpeningHours": None, "reviews": [{"text": None, "authorAttribution": None}]}
    result = simplify(place)
    assert result["name"] is None
    assert result["open_now"] is None
    assert result["opening_hours"] is None
    assert result["reviews"][0]["text"] is None
    assert result["reviews"][0]["author"] is None
