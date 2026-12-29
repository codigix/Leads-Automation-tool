import httpx

RDAP_URL = "https://rdap.org/domain/{domain}"


async def fetch_rdap(domain: str) -> httpx.Response:
    async with httpx.AsyncClient(timeout=10) as client:
        return await client.get(RDAP_URL.format(domain=domain))
