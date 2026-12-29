import asyncio

import httpx
import pytest
from fastapi import HTTPException

from app import config
from app.integrations import nominatim
from app.services import business_search


def _resp(status_code, content=b"", json_body=None, headers=None):
    kwargs = {"request": httpx.Request("GET", "https://example.test")}
    if json_body is not None:
        return httpx.Response(status_code, json=json_body, headers=headers, **kwargs)
    return httpx.Response(status_code, content=content, headers=headers, **kwargs)


# ---------------------------------------------------------------------------
# Google Places
# ---------------------------------------------------------------------------

async def _run_search(monkeypatch, responses, limit=10):
    monkeypatch.setattr(config, "GOOGLE_PLACES_API_KEY", "test-key")
    monkeypatch.setattr(business_search, "GOOGLE_PLACES_API_KEY", "test-key")
    monkeypatch.setattr(business_search, "geocode_location", lambda location: _async_none())

    calls = iter(responses)

    async def fake_text_search(client, body):
        return next(calls)

    monkeypatch.setattr(business_search, "text_search", fake_text_search)
    return await business_search.search_places("cafe", "Pune", limit)


async def _async_none():
    return None


async def test_google_places_valid_successful_response(monkeypatch):
    places = [{"id": "1", "displayName": {"text": "Acme"}}]
    resp = _resp(200, json_body={"places": places})
    result = await _run_search(monkeypatch, [resp])
    assert result == places


async def test_google_places_valid_error_response(monkeypatch):
    resp = _resp(400, json_body={"error": {"message": "Invalid request"}})
    with pytest.raises(HTTPException) as exc_info:
        await _run_search(monkeypatch, [resp])
    assert exc_info.value.status_code == 502
    assert exc_info.value.detail == "Invalid request"


async def test_google_places_html_error_response(monkeypatch):
    resp = _resp(502, content=b"<html><body>Bad Gateway</body></html>", headers={"content-type": "text/html"})
    with pytest.raises(HTTPException) as exc_info:
        await _run_search(monkeypatch, [resp])
    assert exc_info.value.status_code == 502
    assert exc_info.value.detail == "Google Places API error"


async def test_google_places_invalid_json_http_200(monkeypatch):
    resp = _resp(200, content=b"not json at all")
    with pytest.raises(HTTPException) as exc_info:
        await _run_search(monkeypatch, [resp])
    assert exc_info.value.status_code == 502
    assert exc_info.value.detail == "Google Places API error"


async def test_google_places_invalid_json_http_500(monkeypatch):
    resp = _resp(500, content=b"internal error, not json")
    with pytest.raises(HTTPException) as exc_info:
        await _run_search(monkeypatch, [resp])
    assert exc_info.value.status_code == 502
    assert exc_info.value.detail == "Google Places API error"


async def test_google_places_empty_response(monkeypatch):
    resp = _resp(200, content=b"")
    with pytest.raises(HTTPException) as exc_info:
        await _run_search(monkeypatch, [resp])
    assert exc_info.value.status_code == 502


async def test_google_places_unexpected_json_structure(monkeypatch):
    resp = _resp(200, json_body=["not", "a", "dict"])
    with pytest.raises(HTTPException) as exc_info:
        await _run_search(monkeypatch, [resp])
    assert exc_info.value.status_code == 502
    assert exc_info.value.detail == "Google Places API error"


async def test_google_places_pagination_still_works(monkeypatch):
    page1 = _resp(200, json_body={"places": [{"id": "1"}], "nextPageToken": "tok"})
    page2 = _resp(200, json_body={"places": [{"id": "2"}]})

    async def fast_sleep(_seconds):
        return None

    monkeypatch.setattr(asyncio, "sleep", fast_sleep)
    result = await _run_search(monkeypatch, [page1, page2], limit=10)
    assert [p["id"] for p in result] == ["1", "2"]


# ---------------------------------------------------------------------------
# Nominatim
# ---------------------------------------------------------------------------

def _patch_get(monkeypatch, response):
    async def fake_get(self, url, *args, **kwargs):
        return response

    monkeypatch.setattr(httpx.AsyncClient, "get", fake_get)


async def test_nominatim_valid_response(monkeypatch):
    _patch_get(monkeypatch, _resp(200, json_body=[{"lat": "18.52", "lon": "73.86"}]))
    result = await nominatim._lookup_geocode("Pune")
    assert result == {"latitude": 18.52, "longitude": 73.86}


async def test_nominatim_empty_results(monkeypatch):
    _patch_get(monkeypatch, _resp(200, json_body=[]))
    assert await nominatim._lookup_geocode("Nowhere") is None


async def test_nominatim_html_error_response(monkeypatch):
    _patch_get(monkeypatch, _resp(200, content=b"<html>error</html>", headers={"content-type": "text/html"}))
    assert await nominatim._lookup_geocode("Pune") is None


async def test_nominatim_invalid_json(monkeypatch):
    _patch_get(monkeypatch, _resp(200, content=b"not json"))
    assert await nominatim._lookup_geocode("Pune") is None


async def test_nominatim_http_error_response(monkeypatch):
    _patch_get(monkeypatch, _resp(503, content=b"service unavailable"))
    assert await nominatim._lookup_geocode("Pune") is None


async def test_nominatim_missing_lat_lon(monkeypatch):
    _patch_get(monkeypatch, _resp(200, json_body=[{"display_name": "Pune"}]))
    assert await nominatim._lookup_geocode("Pune") is None


async def test_nominatim_invalid_coordinate_values(monkeypatch):
    _patch_get(monkeypatch, _resp(200, json_body=[{"lat": "not-a-number", "lon": "73.86"}]))
    assert await nominatim._lookup_geocode("Pune") is None


async def test_nominatim_response_format_unchanged(monkeypatch):
    _patch_get(monkeypatch, _resp(200, json_body=[{"lat": "1.23", "lon": "4.56"}]))
    result = await nominatim._lookup_geocode("Somewhere")
    assert set(result.keys()) == {"latitude", "longitude"}
    assert result["latitude"] == 1.23 and result["longitude"] == 4.56
