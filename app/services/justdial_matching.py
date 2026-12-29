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


def _reliability_score(candidate: dict) -> float:
    """Other identifying signals (GST, verification, a listed phone) that
    make a candidate more trustworthy, independent of name/city matching."""
    business = candidate.get("business") or {}
    contact = candidate.get("contact") or {}
    signals = [
        bool(business.get("gst_number")),
        bool(candidate.get("is_verified")),
        bool(candidate.get("is_jd_verified")),
        bool(contact.get("phone")),
    ]
    return sum(signals) / len(signals)


def score_candidate(name: str | None, city: str | None, candidate: dict) -> dict:
    name_score = _name_similarity(name, candidate.get("name"))
    city_score, city_status = _city_score(city, candidate)
    reliability_score = _reliability_score(candidate)
    total = NAME_WEIGHT * name_score + CITY_WEIGHT * city_score + RELIABILITY_WEIGHT * reliability_score
    return {
        "name_score": round(name_score, 3),
        "city_score": city_score,
        "city_status": city_status,
        "reliability_score": round(reliability_score, 3),
        "total": round(total, 3),
    }


def rank_candidates(name: str | None, city: str | None, results: list[dict]) -> list[dict]:
    """Reorder Justdial's candidates so the strongest match leads, without
    dropping any candidate. Only promotes a candidate when it clears a
    confidence threshold and is not ambiguously close to the runner-up;
    otherwise keeps Justdial's original order."""
    if not results:
        return results

    scored = [(score_candidate(name, city, r), r) for r in results]
    for score, candidate in scored:
        print(f"[justdial-match] candidate '{candidate.get('name')}' "
              f"({(candidate.get('address') or {}).get('city')}) -> {score}")

    if len(scored) < 2:
        return results

    ranking = sorted(range(len(scored)), key=lambda i: scored[i][0]["total"], reverse=True)
    best_idx = ranking[0]
    best_score, best_candidate = scored[best_idx]
    runner_up_score = scored[ranking[1]][0]["total"]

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
