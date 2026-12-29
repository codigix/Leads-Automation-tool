import asyncio

from app.config import WHOIS_PORT, whois_semaphore


async def whois_query(host: str, query: str, timeout: float = 5) -> str:
    async with whois_semaphore:
        reader, writer = await asyncio.wait_for(asyncio.open_connection(host, WHOIS_PORT), timeout)
        try:
            writer.write(f"{query}\r\n".encode())
            await writer.drain()
            data = await asyncio.wait_for(reader.read(-1), timeout)
        finally:
            writer.close()
    return data.decode(errors="ignore")
