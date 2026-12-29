import asyncio
import ipaddress
import socket
from urllib.parse import urljoin, urlsplit, urlunsplit

import httpx

ALLOWED_SCHEMES = {"http", "https"}
DEFAULT_PORTS = {"http": 80, "https": 443}
DNS_TIMEOUT = 3.0
MAX_REDIRECTS = 5
_BLOCKED_HOSTNAMES = {"localhost", "localhost.localdomain"}


class SSRFBlocked(Exception):
    """A URL, or one of its redirects, targets a disallowed destination."""


def _is_blocked_ip(ip) -> bool:
    return (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
        or not ip.is_global
    )


def _parse_url(url: str):
    try:
        parts = urlsplit(url)
        hostname = parts.hostname
    except ValueError as exc:
        raise SSRFBlocked(f"malformed URL: {exc}") from exc
    if parts.scheme not in ALLOWED_SCHEMES:
        raise SSRFBlocked(f"unsupported URL scheme {parts.scheme!r}")
    if parts.username or parts.password:
        raise SSRFBlocked("URLs with embedded credentials are not allowed")
    if not hostname:
        raise SSRFBlocked("URL has no hostname")
    if hostname.lower().strip(".") in _BLOCKED_HOSTNAMES:
        raise SSRFBlocked("localhost is not allowed")
    return parts


async def _resolve_public_ips(hostname: str, port: int) -> list[str]:
    """Resolve every address for `hostname` and require all of them to be
    public. A hostname is rejected outright if any resolved address is not
    public, so an attacker can't hide a private address behind a public
    one in the same DNS answer."""
    loop = asyncio.get_running_loop()
    try:
        infos = await asyncio.wait_for(
            loop.getaddrinfo(hostname, port, type=socket.SOCK_STREAM),
            timeout=DNS_TIMEOUT,
        )
    except (asyncio.TimeoutError, socket.gaierror, UnicodeError, OSError) as exc:
        raise SSRFBlocked(f"DNS resolution failed for {hostname!r}") from exc

    addresses = []
    for info in infos:
        ip_text = info[-1][0].split("%")[0]  # drop an IPv6 zone id, if present
        try:
            ip = ipaddress.ip_address(ip_text)
        except ValueError as exc:
            raise SSRFBlocked(f"could not parse resolved address for {hostname!r}") from exc
        if _is_blocked_ip(ip):
            raise SSRFBlocked(f"{hostname!r} resolves to a non-public address")
        addresses.append(ip_text)
    if not addresses:
        raise SSRFBlocked(f"no addresses resolved for {hostname!r}")
    return addresses


def _build_pinned_url(parts, ip: str) -> str:
    """The request URL with its hostname replaced by the one validated,
    public IP it will actually connect to."""
    host = f"[{ip}]" if ipaddress.ip_address(ip).version == 6 else ip
    netloc = host if not parts.port else f"{host}:{parts.port}"
    return urlunsplit((parts.scheme, netloc, parts.path or "/", parts.query, ""))


async def safe_get(client: httpx.AsyncClient, url: str) -> httpx.Response:
    """GET `url`, with every hop - including redirects - validated and
    pinned against SSRF: DNS is resolved and checked immediately before
    each connection, and the connection is made directly to the validated
    IP address (while keeping the original hostname for the Host header
    and the TLS SNI/certificate check via the `sni_hostname` extension).
    Because the IP used to validate is the very IP used to connect, a
    second DNS answer for the same hostname (DNS rebinding) can never
    bypass validation."""
    current_url = url
    for _ in range(MAX_REDIRECTS + 1):
        parts = _parse_url(current_url)
        port = parts.port or DEFAULT_PORTS[parts.scheme]
        addresses = await _resolve_public_ips(parts.hostname, port)
        pinned_url = _build_pinned_url(parts, addresses[0])
        host_header = parts.hostname if not parts.port else f"{parts.hostname}:{parts.port}"

        request = client.build_request(
            "GET",
            pinned_url,
            headers={"Host": host_header},
            extensions={"sni_hostname": parts.hostname},
        )
        response = await client.send(request)

        if response.has_redirect_location:
            location = response.headers["location"]
            await response.aclose()
            current_url = urljoin(current_url, location)
            continue

        response.request.url = httpx.URL(current_url)  # report the real hostname, not the pinned IP
        return response

    raise SSRFBlocked("too many redirects")
