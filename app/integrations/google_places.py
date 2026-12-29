import httpx

from app.config import FIELD_MASK, GOOGLE_PLACES_API_KEY, PLACES_TEXTSEARCH_URL

PLACES_HEADERS = {
    "X-Goog-Api-Key": GOOGLE_PLACES_API_KEY,
    "X-Goog-FieldMask": FIELD_MASK,
}


async def text_search(client: httpx.AsyncClient, body: dict) -> httpx.Response:
    return await client.post(PLACES_TEXTSEARCH_URL, json=body, headers=PLACES_HEADERS)
