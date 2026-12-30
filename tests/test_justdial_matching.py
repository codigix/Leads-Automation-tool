from app.services.justdial_matching import classify_candidates, extract_contact_numbers, rank_candidates


def _candidate(name, city, area=None, address_text=None, gst=None, verified=False,
                jd_verified=False, phone=None, category=None,
                mobile=None, landline=None, whatsapp=None):
    return {
        "name": name,
        "address": {"text": address_text, "area": area, "city": city},
        "business": {"gst_number": gst},
        "contact": {"phone": phone, "mobile": mobile, "landline": landline, "whatsapp": whatsapp},
        "is_verified": verified,
        "is_jd_verified": jd_verified,
        "category": {"name": category} if category else None,
    }


def test_exact_name_and_exact_city_is_promoted():
    requested = _candidate("Nexus Software System", "Pune", verified=True, gst="27AAAAA0000A1Z5")
    other_city = _candidate("Nexus Software Systems", "Bangalore")
    unrelated = _candidate("Nexus Solutions", "Kolhapur")
    results = [other_city, unrelated, requested]

    ranked = rank_candidates("Nexus Software System", "Pune", results)

    assert ranked[0] is requested
    assert len(ranked) == 3
    assert set(id(r) for r in ranked) == set(id(r) for r in results)


def test_exact_name_but_wrong_city_is_not_promoted():
    requested_city_result = _candidate("Acme Traders", "Mumbai")
    wrong_city_exact_name = _candidate("Acme Traders", "Delhi")
    results = [requested_city_result, wrong_city_exact_name]

    ranked = rank_candidates("Acme Traders", "Pune", results)

    # Neither candidate is in the requested city, so no promotion happens.
    assert ranked == results


def test_similar_names_in_different_cities_prefers_matching_city():
    pune_candidate = _candidate("Nexus Software System", "Pune", verified=True, gst="27X")
    bangalore_candidate = _candidate("Nexus Software Systems", "Bangalore", verified=True, gst="29X")
    results = [bangalore_candidate, pune_candidate]

    ranked = rank_candidates("Nexus Software System", "Pune", results)

    assert ranked[0] is pune_candidate


def test_exact_city_but_partial_name_is_not_automatically_promoted():
    partial = _candidate("Nexus", "Pune")
    unrelated = _candidate("Something Else", "Pune")
    results = [unrelated, partial]

    ranked = rank_candidates("Nexus Software System", "Pune", results)

    # City matching alone isn't enough; the name is too partial to clear
    # the confidence threshold, so the original order is kept.
    assert ranked == results


def test_different_area_within_same_city_does_not_block_promotion():
    requested = _candidate("Green Leaf Cafe", "Pune", area="Kothrud", verified=True, gst="27Y")
    other_area = _candidate("Green Leaf Cafe Lounge", "Pune", area="Viman Nagar")
    results = [other_area, requested]

    ranked = rank_candidates("Green Leaf Cafe", "Pune", results)

    assert ranked[0] is requested


def test_multiple_ambiguous_matches_keep_original_order():
    first = _candidate("Shree Enterprises", "Pune")
    second = _candidate("Shree Enterprise", "Pune")
    results = [first, second]

    ranked = rank_candidates("Shree Enterprises", "Pune", results)

    # Both are near-identical candidates in the same city: too close to call.
    assert ranked == results


def test_empty_results_returns_empty_list():
    assert rank_candidates("Any Business", "Pune", []) == []


def test_missing_city_or_address_fields_are_handled_gracefully():
    no_address = {"name": "Mystery Biz"}
    requested = _candidate("Mystery Biz", "Pune", verified=True, gst="27Z")
    results = [no_address, requested]

    ranked = rank_candidates("Mystery Biz", "Pune", results)

    assert ranked[0] is requested
    assert no_address in ranked


def test_no_sufficiently_reliable_match_preserves_original_order():
    weak_a = _candidate("Random Co", "Pune")
    weak_b = _candidate("Other Co", "Pune")
    results = [weak_a, weak_b]

    ranked = rank_candidates("Totally Different Business Name", "Pune", results)

    assert ranked == results


def test_all_original_candidates_and_their_fields_are_preserved():
    requested = _candidate("Nexus Software System", "Pune", area="Baner", address_text="123 Baner Rd",
                           gst="27AAAAA0000A1Z5", verified=True, jd_verified=True,
                           phone="+911234567890", category="Software Companies")
    other = _candidate("Nexus Software Systems", "Bangalore")
    results = [other, requested]

    ranked = rank_candidates("Nexus Software System", "Pune", results)

    assert len(ranked) == len(results)
    assert all(r in results for r in ranked)
    promoted = ranked[0]
    assert promoted["business"]["gst_number"] == "27AAAAA0000A1Z5"
    assert promoted["contact"]["phone"] == "+911234567890"
    assert promoted["address"]["area"] == "Baner"
    assert promoted["category"]["name"] == "Software Companies"


# ---------------------------------------------------------------------------
# Cross-verification against the Google Maps business's own phone/address --
# the actual root cause this fix addresses: two different real-world
# businesses can share a near-identical name and city, and only the phone
# number tells them apart.
# ---------------------------------------------------------------------------

def test_matching_phone_number_promotes_despite_weaker_name_similarity():
    wrong_business = _candidate("Naomi Enterprises", "Pune", phone="+911111111111")
    right_business = _candidate("Naomi Mfg Co", "Pune", phone="+919876543210")
    results = [wrong_business, right_business]

    ranked = rank_candidates("Naomi Manufacturing", "Pune", results, phone="+919876543210")

    assert ranked[0] is right_business


def test_contradicting_phone_number_vetoes_an_otherwise_top_ranked_candidate():
    same_name_wrong_phone = _candidate("Nexus Software System", "Pune", phone="+911111111111")
    results = [same_name_wrong_phone]

    ranked = rank_candidates("Nexus Software System", "Pune", results, phone="+919876543210")

    # The only candidate's phone contradicts Google's: never promote/confirm it.
    assert ranked == results


def test_contradicting_phone_excludes_candidate_from_promotion_even_with_other_candidates():
    wrong_phone_same_name = _candidate("Nexus Software System", "Pune", phone="+911111111111")
    right_phone_weaker_name = _candidate("Nexus Soft Sys", "Pune", phone="+919876543210")
    results = [wrong_phone_same_name, right_phone_weaker_name]

    ranked = rank_candidates("Nexus Software System", "Pune", results, phone="+919876543210")

    assert ranked[0] is not wrong_phone_same_name


def test_matching_address_text_contributes_supporting_evidence():
    requested = _candidate("Naomi Mfg", "Pune", address_text="Plot 12, MIDC, Bhosari, Pune 411026")
    other = _candidate("Naomi Mfg Pvt Ltd", "Pune", address_text="Shop 4, Kothrud, Pune 411038")
    results = [other, requested]

    ranked = rank_candidates(
        "Naomi Mfg", "Pune", results,
        address="Plot 12, MIDC, Bhosari, Pune 411026",
    )

    assert ranked[0] is requested


def test_no_phone_or_address_given_behaves_exactly_as_before():
    requested = _candidate("Nexus Software System", "Pune", verified=True, gst="27AAAAA0000A1Z5")
    other = _candidate("Nexus Software Systems", "Bangalore")
    results = [other, requested]

    ranked = rank_candidates("Nexus Software System", "Pune", results)

    assert ranked[0] is requested


# ---------------------------------------------------------------------------
# classify_candidates -- the attachment gate: only a status of
# "confirmed_same_business" may ever put a candidate in "verified".
# ---------------------------------------------------------------------------

def test_phone_mismatched_candidate_can_never_be_verified():
    wrong_phone = _candidate("Naomi Manufacturing", "Pune", address_text="Plot 12, MIDC, Bhosari",
                              verified=True, gst="27AAAAA0000A1Z5", phone="+911111111111")

    result = classify_candidates(
        "Naomi Manufacturing", "Pune", [wrong_phone],
        phone="+919876543210", address="Plot 12, MIDC, Bhosari",
    )

    assert result["status"] == "no_match"
    assert result["verified"] == []
    assert wrong_phone not in result["verified"]
    # still kept around for debugging, just never attached
    assert wrong_phone in result["candidates"]


def test_similar_name_alone_cannot_be_verified_without_supporting_evidence():
    similar_name_no_other_evidence = _candidate("Nexus Software System", "Pune")

    result = classify_candidates("Nexus Software System", "Pune", [similar_name_no_other_evidence])

    assert result["status"] == "needs_manual_verification"
    assert result["verified"] == []


def test_unverified_first_candidate_is_not_attached():
    unverified_first = _candidate("Totally Unrelated Biz", "Pune")
    real_match = _candidate("Naomi Manufacturing", "Pune", phone="+919876543210")

    result = classify_candidates("Naomi Manufacturing", "Pune", [unverified_first, real_match],
                                  phone="+919876543210")

    assert result["status"] == "confirmed_same_business"
    assert result["verified"] == [real_match]
    assert unverified_first not in result["verified"]


def test_no_qualifying_candidate_returns_empty_verified_list_and_no_match_status():
    weak_a = _candidate("Random Co", "Pune")
    weak_b = _candidate("Other Co", "Pune")

    result = classify_candidates("Totally Different Business Name", "Pune", [weak_a, weak_b])

    assert result["status"] == "no_match"
    assert result["verified"] == []
    assert result["candidates"] == [weak_a, weak_b]


def test_valid_candidate_with_matching_phone_is_verified():
    valid = _candidate("Naomi Manufacturing", "Pune", address_text="Plot 12, MIDC, Bhosari",
                        gst="27AAAAA0000A1Z5", phone="+919876543210", verified=True)

    result = classify_candidates(
        "Naomi Manufacturing", "Pune", [valid],
        phone="+919876543210", address="Plot 12, MIDC, Bhosari",
    )

    assert result["status"] == "confirmed_same_business"
    assert result["verified"] == [valid]


def test_no_phone_available_but_city_and_address_corroborate_is_verified():
    valid = _candidate("Naomi Manufacturing", "Pune", address_text="Plot 12, MIDC, Bhosari, Pune 411026")

    result = classify_candidates(
        "Naomi Manufacturing", "Pune", [valid],
        address="Plot 12, MIDC, Bhosari, Pune 411026",
    )

    assert result["status"] == "confirmed_same_business"
    assert result["verified"] == [valid]


def test_empty_candidate_list_returns_no_match():
    result = classify_candidates("Any Business", "Pune", [])

    assert result == {"status": "no_match", "verified": [], "candidates": []}


# ---------------------------------------------------------------------------
# extract_contact_numbers -- unified extraction across phone/mobile/landline/
# whatsapp. Real-world validation found contact.phone is rarely populated by
# the Justdial microservice; the usable number is often only under one of
# the other fields.
# ---------------------------------------------------------------------------

def test_extract_contact_numbers_reads_phone_field():
    candidate = _candidate("Biz", "Pune", phone="+91 98765 43210")
    numbers = extract_contact_numbers(candidate)
    assert numbers == [{"normalized": "9876543210", "field": "phone", "raw": "+91 98765 43210"}]


def test_extract_contact_numbers_reads_whatsapp_field():
    candidate = _candidate("Biz", "Pune", whatsapp="9876543210")
    numbers = extract_contact_numbers(candidate)
    assert numbers == [{"normalized": "9876543210", "field": "whatsapp", "raw": "9876543210"}]


def test_extract_contact_numbers_reads_mobile_field():
    candidate = _candidate("Biz", "Pune", mobile="9876543210")
    numbers = extract_contact_numbers(candidate)
    assert numbers == [{"normalized": "9876543210", "field": "mobile", "raw": "9876543210"}]


def test_extract_contact_numbers_collects_all_distinct_numbers():
    candidate = _candidate("Biz", "Pune", phone="9876543210", mobile="9123456780", whatsapp="9988776655")
    numbers = extract_contact_numbers(candidate)
    assert {n["normalized"] for n in numbers} == {"9876543210", "9123456780", "9988776655"}
    assert {n["field"] for n in numbers} == {"phone", "mobile", "whatsapp"}


def test_extract_contact_numbers_deduplicates_same_number_across_fields():
    candidate = _candidate("Biz", "Pune", phone="9876543210", mobile="9876543210", whatsapp="+91-9876543210")
    numbers = extract_contact_numbers(candidate)
    assert len(numbers) == 1
    # phone/mobile/landline are preferred over whatsapp as the recorded source
    # when the same number appears under more than one field.
    assert numbers[0]["field"] == "phone"


def test_extract_contact_numbers_ignores_missing_and_invalid_values():
    candidate = _candidate("Biz", "Pune", phone=None, mobile="12345", whatsapp="not-a-number")
    assert extract_contact_numbers(candidate) == []


def test_extract_contact_numbers_handles_list_valued_field():
    candidate = _candidate("Biz", "Pune")
    candidate["contact"]["phone"] = ["9876543210", "9123456780"]
    numbers = extract_contact_numbers(candidate)
    assert {n["normalized"] for n in numbers} == {"9876543210", "9123456780"}


def test_extract_contact_numbers_excludes_toll_free_and_fax():
    candidate = _candidate("Biz", "Pune")
    candidate["contact"]["toll_free"] = "18002097979"
    candidate["contact"]["fax"] = "9876543210"
    assert extract_contact_numbers(candidate) == []


# ---------------------------------------------------------------------------
# classify_candidates using the unified contact-number comparison
# ---------------------------------------------------------------------------

def test_match_against_whatsapp_confirms_identity():
    candidate = _candidate("Naomi Manufacturing", "Pune", address_text="Plot 12, MIDC, Bhosari", whatsapp="9876543210")

    result = classify_candidates(
        "Naomi Manufacturing", "Pune", [candidate],
        phone="+919876543210", address="Plot 12, MIDC, Bhosari",
    )

    assert result["status"] == "confirmed_same_business"
    assert result["verified"] == [candidate]


def test_match_against_mobile_confirms_identity():
    candidate = _candidate("Naomi Manufacturing", "Pune", address_text="Plot 12, MIDC, Bhosari", mobile="9876543210")

    result = classify_candidates(
        "Naomi Manufacturing", "Pune", [candidate],
        phone="+919876543210", address="Plot 12, MIDC, Bhosari",
    )

    assert result["status"] == "confirmed_same_business"
    assert result["verified"] == [candidate]


def test_match_found_in_second_contact_field_checked():
    # phone is None (the field our old implementation only checked); the
    # requester's number only matches landline.
    candidate = _candidate("Naomi Manufacturing", "Pune", landline="9876543210")

    result = classify_candidates("Naomi Manufacturing", "Pune", [candidate], phone="9876543210")

    assert result["status"] == "confirmed_same_business"


def test_mismatch_veto_checks_all_contact_fields_not_just_phone():
    # Exact name/city/high score candidate, but every one of its numbers
    # contradicts the requester's -- must still be vetoed from promotion.
    wrong_numbers = _candidate("Nexus Software System", "Pune", mobile="9111111111", whatsapp="9222222222")
    results = [wrong_numbers]

    ranked = rank_candidates("Nexus Software System", "Pune", results, phone="9876543210")
    classification = classify_candidates("Nexus Software System", "Pune", results, phone="9876543210")

    assert ranked == results  # never promoted
    assert classification["status"] == "no_match"
    assert classification["verified"] == []


def test_duplicate_number_across_fields_still_counts_as_one_match():
    candidate = _candidate("Naomi Manufacturing", "Pune", address_text="Plot 12, MIDC, Bhosari",
                            phone="9876543210", mobile="9876543210")

    result = classify_candidates(
        "Naomi Manufacturing", "Pune", [candidate],
        phone="+91 98765 43210", address="Plot 12, MIDC, Bhosari",
    )

    assert result["status"] == "confirmed_same_business"


def test_conflicting_address_prevents_phone_match_from_confirming_alone():
    # Same phone number, but the two addresses are essentially unrelated --
    # a phone match must not override that conflict.
    candidate = _candidate(
        "Naomi Manufacturing", "Pune",
        address_text="45 Civil Lines, Kanpur 208001",
        phone="9876543210",
    )

    result = classify_candidates(
        "Naomi Manufacturing", "Pune", [candidate],
        phone="9876543210", address="Plot 12, MIDC Industrial Area, Bhosari, Pune 411026",
    )

    assert result["status"] == "needs_manual_verification"
    assert result["verified"] == []


def test_missing_phone_does_not_auto_reject_when_address_corroborates():
    candidate = _candidate("Naomi Manufacturing", "Pune", address_text="Plot 12, MIDC, Bhosari, Pune 411026")

    result = classify_candidates(
        "Naomi Manufacturing", "Pune", [candidate],
        phone=None, address="Plot 12, MIDC, Bhosari, Pune 411026",
    )

    assert result["status"] == "confirmed_same_business"
