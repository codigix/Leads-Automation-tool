from app.services.justdial_matching import rank_candidates


def _candidate(name, city, area=None, address_text=None, gst=None, verified=False,
                jd_verified=False, phone=None, category=None):
    return {
        "name": name,
        "address": {"text": address_text, "area": area, "city": city},
        "business": {"gst_number": gst},
        "contact": {"phone": phone},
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
