import re
from difflib import SequenceMatcher

# How much each signal counts toward a candidate's total score.
NAME_WEIGHT = 0.55
CITY_WEIGHT = 0.35
RELIABILITY_WEIGHT = 0.10

# A candidate is promoted to the front only when it clears this absolute bar
# and beats the runner-up by at least this margin (otherwise the match is
# ambiguous and the original Justdial order is kept).
CONFIDENCE_THRESHOLD = 0.72
AMBIGUITY_MARGIN = 0.05

# Phone is the strongest identity signal we can cross-check against the
# Google Maps record: an exact match is corroborating evidence, but a
# candidate whose listed phone flatly contradicts Google's is never the same
# business, no matter how similar its name looks, so it's vetoed outright.
PHONE_MATCH_BONUS = 0.20
ADDRESS_MATCH_BONUS = 0.10

# A name/city match alone is never enough to confirm identity: confirming a
# candidate additionally requires either an exact phone match, or (when no
# phone is available to compare) a matching city plus enough address overlap
# to count as real independent corroboration.
ADDRESS_CONFIRM_THRESHOLD = 0.6

# A phone match must not override address evidence that actively conflicts:
# both addresses were present and essentially unrelated (not just worded
# differently). SequenceMatcher ratios on free-text addresses rarely go much
# below ~0.25-0.3 even for two genuinely unrelated addresses (shared words
# like the city name, numbers, common punctuation inflate it), while real
# same-address pairs observed in validation scored 0.4+, so 0.3 is the gap
# between "clearly unrelated" and "same place, worded differently". Below
# this, a phone match alone drops to manual review instead of confirming --
# the same phone number pointing at two very different addresses is itself a
# reason to have a human check it (shared number, data error, or a different
# branch), not a confirmation.
ADDRESS_CONFLICT_THRESHOLD = 0.3

_LEGAL_SUFFIXES = re.compile(
    r"\b(private limited|pvt\.?\s*ltd\.?|limited|ltd\.?|llp|inc\.?|pvt\.?)\b", re.IGNORECASE
)
_NON_ALNUM = re.compile(r"[^a-z0-9 ]")


def _normalize(text: str | None) -> str:
    text = (text or "").lower()
    text = _LEGAL_SUFFIXES.sub(" ", text)
    text = _NON_ALNUM.sub(" ", text)
    return " ".join(text.split())


def _name_similarity(requested_name: str | None, candidate_name: str | None) -> float:
    a, b = _normalize(requested_name), _normalize(candidate_name)
    if not a or not b:
        return 0.0
    return SequenceMatcher(None, a, b).ratio()


def _city_score(requested_city: str | None, candidate: dict) -> tuple[float, str]:
    candidate_city = (candidate.get("address") or {}).get("city")
    requested, found = _normalize(requested_city), _normalize(candidate_city)
    if not requested or not found:
        return 0.5, "unknown"
    return (1.0, "match") if requested == found else (0.0, "mismatch")


def _phone_digits(phone: str | None) -> str | None:
    digits = re.sub(r"\D", "", phone or "")
    return digits[-10:] if len(digits) >= 10 else None


# Real-world validation (30 live businesses) found the Justdial microservice
# rarely fills contact.phone -- the usable number is often only under
# contact.mobile/landline/whatsapp instead, so checking phone alone left
# phone-matching almost never firing. toll_free/fax are deliberately excluded:
# a toll-free line is commonly shared across many branches of the same chain
# and a fax number isn't a contactable identity signal, so neither is reliable
# evidence that this specific candidate is the one physical establishment.
CONTACT_NUMBER_FIELDS = ("phone", "mobile", "landline", "whatsapp")


def extract_contact_numbers(candidate: dict) -> list[dict]:
    """Pull every usable phone number out of a Justdial candidate's `contact`
    object, across all the fields that field actually populates (not just
    `contact.phone`). Returns one entry per distinct normalized number:
    {"normalized": <last 10 digits>, "field": <source field name>, "raw": <original value>}.
    Handles missing/null fields and a field holding a list instead of a
    string. Invalid/too-short values are dropped. A number appearing under
    more than one field is deduplicated, keeping the first field it was
    found under (in CONTACT_NUMBER_FIELDS order, i.e. phone/mobile/landline
    ranked above whatsapp, since whatsapp reachability alone doesn't carry
    the same identity weight as a registered phone/mobile/landline number)."""
    contact = candidate.get("contact") or {}
    seen: dict[str, dict] = {}
    for field in CONTACT_NUMBER_FIELDS:
        value = contact.get(field)
        raw_values = value if isinstance(value, list) else [value]
        for raw in raw_values:
            if not isinstance(raw, str):
                continue
            normalized = _phone_digits(raw)
            if normalized and normalized not in seen:
                seen[normalized] = {"normalized": normalized, "field": field, "raw": raw}
    return list(seen.values())


def _phone_status(requested_phone: str | None, candidate: dict) -> str:
    """'match' / 'mismatch' / 'unknown'. Compares the requester's phone
    against every number Justdial lists for this candidate (phone, mobile,
    landline, whatsapp) -- any one of them matching is a match. 'mismatch'
    only fires when the candidate has at least one real number and none of
    them match; a candidate with no usable number at all is 'unknown', never
    auto-rejected."""
    requested = _phone_digits(requested_phone)
    if not requested:
        return "unknown"
    candidate_numbers = extract_contact_numbers(candidate)
    if not candidate_numbers:
        return "unknown"
    return "match" if any(n["normalized"] == requested for n in candidate_numbers) else "mismatch"


def _address_similarity(requested_address: str | None, candidate: dict) -> tuple[float, str]:
    """Returns (score, status). status is "unknown" when either side has no
    address to compare (score is 0.0 but that's absence, not conflict);
    "present" means both existed and were actually compared, so a low score
    there reflects a real, meaningful difference between the two addresses."""
    candidate_address = (candidate.get("address") or {}).get("text")
    a, b = _normalize(requested_address), _normalize(candidate_address)
    if not a or not b:
        return 0.0, "unknown"
    return SequenceMatcher(None, a, b).ratio(), "present"


def _reliability_score(candidate: dict) -> float:
    """Other identifying signals (GST, verification, having any contactable
    number at all) that make a candidate more trustworthy, independent of
    name/city matching."""
    business = candidate.get("business") or {}
    signals = [
        bool(business.get("gst_number")),
        bool(candidate.get("is_verified")),
        bool(candidate.get("is_jd_verified")),
        bool(extract_contact_numbers(candidate)),
    ]
    return sum(signals) / len(signals)


def score_candidate(
    name: str | None, city: str | None, candidate: dict,
    phone: str | None = None, address: str | None = None,
) -> dict:
    name_score = _name_similarity(name, candidate.get("name"))
    city_score, city_status = _city_score(city, candidate)
    reliability_score = _reliability_score(candidate)
    phone_status = _phone_status(phone, candidate)
    address_score, address_status = _address_similarity(address, candidate)
    total = NAME_WEIGHT * name_score + CITY_WEIGHT * city_score + RELIABILITY_WEIGHT * reliability_score
    if phone_status == "match":
        total += PHONE_MATCH_BONUS
    total += ADDRESS_MATCH_BONUS * address_score
    return {
        "name_score": round(name_score, 3),
        "city_score": city_score,
        "city_status": city_status,
        "reliability_score": round(reliability_score, 3),
        "phone_status": phone_status,
        "address_score": round(address_score, 3),
        "address_status": address_status,
        "total": round(min(total, 1.0), 3),
    }


def _score_all(
    name: str | None, city: str | None, results: list[dict],
    phone: str | None, address: str | None,
) -> list[tuple[dict, dict]]:
    scored = [(score_candidate(name, city, r, phone, address), r) for r in results]
    for score, candidate in scored:
        print(f"[justdial-match] candidate '{candidate.get('name')}' "
              f"({(candidate.get('address') or {}).get('city')}) -> {score}")
    return scored


def _best_eligible(scored: list[tuple[dict, dict]]) -> tuple[int | None, float]:
    """Index of the highest-scoring candidate whose phone doesn't contradict
    the requester's, and the runner-up's score (-1.0 if there is none)."""
    eligible = [i for i, (score, _) in enumerate(scored) if score["phone_status"] != "mismatch"]
    if not eligible:
        return None, -1.0
    ranking = sorted(eligible, key=lambda i: scored[i][0]["total"], reverse=True)
    runner_up = scored[ranking[1]][0]["total"] if len(ranking) > 1 else -1.0
    return ranking[0], runner_up


def rank_candidates(
    name: str | None, city: str | None, results: list[dict],
    phone: str | None = None, address: str | None = None,
) -> list[dict]:
    """Reorder Justdial's candidates so the strongest match leads, without
    dropping any candidate. Only promotes a candidate when it clears a
    confidence threshold and is not ambiguously close to the runner-up;
    otherwise keeps Justdial's original order. A candidate whose phone
    contradicts the Google Maps business's own phone is never promoted,
    regardless of how high its name/city score is."""
    if not results:
        return results

    scored = _score_all(name, city, results, phone, address)
    best_idx, runner_up_score = _best_eligible(scored)
    if best_idx is None:
        print(f"[justdial-match] every candidate's phone contradicts '{phone}'; keeping original order")
        return results
    if len(scored) < 2:
        return results

    best_score, best_candidate = scored[best_idx]
    if (
        best_score["city_status"] != "mismatch"
        and best_score["total"] >= CONFIDENCE_THRESHOLD
        and best_score["total"] - runner_up_score >= AMBIGUITY_MARGIN
    ):
        print(f"[justdial-match] promoting '{best_candidate.get('name')}' as the best match "
              f"for '{name}' in '{city}' (score={best_score['total']})")
        return [best_candidate] + [r for i, (_, r) in enumerate(scored) if i != best_idx]

    print(f"[justdial-match] no confident match for '{name}' in '{city}'; keeping original order")
    return results


def classify_candidates(
    name: str | None, city: str | None, results: list[dict],
    phone: str | None = None, address: str | None = None,
) -> dict:
    """Decide whether any Justdial candidate is verified enough to be
    attached to the Google Maps business. Unlike rank_candidates (display
    ordering only), this is the gate that controls what downstream code may
    treat as a confirmed match:

    - "confirmed_same_business": the best candidate cleared the usual
      confidence/ambiguity bar AND has independent corroboration (an exact
      phone match, or -- when no phone was available to compare -- a
      matching city plus enough address overlap). Name/city similarity
      alone can never reach this status.
    - "needs_manual_verification": the name/city score was strong but there
      was no phone to check and not enough address overlap to confirm.
    - "no_match": no candidate, every candidate's phone contradicted the
      requester's, or the score was too weak/ambiguous.

    Returns {"status", "verified" (0 or 1 candidates), "candidates" (all,
    for debugging -- never exposed as a confirmed match)}.
    """
    if not results:
        return {"status": "no_match", "verified": [], "candidates": []}

    scored = _score_all(name, city, results, phone, address)
    best_idx, runner_up_score = _best_eligible(scored)
    if best_idx is None:
        return {"status": "no_match", "verified": [], "candidates": results}

    best_score, best_candidate = scored[best_idx]
    strong_enough = (
        best_score["city_status"] != "mismatch"
        and best_score["total"] >= CONFIDENCE_THRESHOLD
        and best_score["total"] - runner_up_score >= AMBIGUITY_MARGIN
    )
    if not strong_enough:
        return {"status": "no_match", "verified": [], "candidates": results}

    phone_conflicts_with_address = (
        best_score["phone_status"] == "match"
        and best_score["address_status"] == "present"
        and best_score["address_score"] < ADDRESS_CONFLICT_THRESHOLD
    )
    has_independent_evidence = (
        best_score["phone_status"] == "match" and not phone_conflicts_with_address
    ) or (
        best_score["city_status"] == "match" and best_score["address_score"] >= ADDRESS_CONFIRM_THRESHOLD
    )
    if not has_independent_evidence:
        return {"status": "needs_manual_verification", "verified": [], "candidates": results}

    return {"status": "confirmed_same_business", "verified": [best_candidate], "candidates": results}
