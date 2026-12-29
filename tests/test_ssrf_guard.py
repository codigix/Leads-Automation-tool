import socket

import httpx
import pytest

from app.security import ssrf_guard
from app.security.ssrf_guard import SSRFBlocked, safe_get


class _FakeLoop:
    def __init__(self, ip_map):
        self.ip_map = ip_map

    async def getaddrinfo(self, host, port, type=None):
        if host not in self.ip_map:
            raise socket.gaierror("name or service not known")
        return [
            (socket.AF_INET6 if ":" in ip else socket.AF_INET, socket.SOCK_STREAM, 6, "", (ip, port))
            for ip in self.ip_map[host]
        ]


def _patch_dns(monkeypatch, ip_map):
    monkeypatch.setattr(ssrf_guard.asyncio, "get_running_loop", lambda: _FakeLoop(ip_map))


def _client(handler):
    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


async def test_valid_public_http_website(monkeypatch):
    _patch_dns(monkeypatch, {"example.com": ["93.184.216.34"]})

    def handler(request):
        assert request.url.host == "93.184.216.34"
        assert request.headers["host"] == "example.com"
        assert request.extensions.get("sni_hostname") == "example.com"
        return httpx.Response(200, text="hello")

    async with _client(handler) as client:
        response = await safe_get(client, "http://example.com/")
    assert response.status_code == 200
    assert str(response.url) == "http://example.com/"


async def test_valid_public_https_website(monkeypatch):
    _patch_dns(monkeypatch, {"example.com": ["93.184.216.34"]})

    def handler(request):
        return httpx.Response(200, text="hello")

    async with _client(handler) as client:
        response = await safe_get(client, "https://example.com/contact")
    assert response.status_code == 200
    assert str(response.url) == "https://example.com/contact"


@pytest.mark.parametrize("ip", [
    "127.0.0.1",        # loopback
    "10.1.2.3",          # private 10.x
    "172.16.5.5",        # private 172.16-31.x
    "172.31.255.255",    # private 172.16-31.x (upper bound)
    "192.168.1.1",       # private 192.168.x
    "169.254.169.254",   # link-local / cloud metadata
])
async def test_hostname_resolving_to_private_ip_is_blocked(monkeypatch, ip):
    _patch_dns(monkeypatch, {"evil.test": [ip]})

    def handler(request):
        raise AssertionError("should never reach the network")

    async with _client(handler) as client:
        with pytest.raises(SSRFBlocked):
            await safe_get(client, "http://evil.test/")


async def test_ipv6_loopback_is_blocked(monkeypatch):
    _patch_dns(monkeypatch, {"evil.test": ["::1"]})

    def handler(request):
        raise AssertionError("should never reach the network")

    async with _client(handler) as client:
        with pytest.raises(SSRFBlocked):
            await safe_get(client, "http://evil.test/")


@pytest.mark.parametrize("ip", ["fe80::1", "fd00::1", "fc00::dead:beef"])
async def test_ipv6_link_local_and_private_are_blocked(monkeypatch, ip):
    _patch_dns(monkeypatch, {"evil.test": [ip]})

    def handler(request):
        raise AssertionError("should never reach the network")

    async with _client(handler) as client:
        with pytest.raises(SSRFBlocked):
            await safe_get(client, "http://evil.test/")


async def test_hostname_resolving_to_mixed_public_and_private_ips_is_blocked(monkeypatch):
    _patch_dns(monkeypatch, {"evil.test": ["8.8.8.8", "10.0.0.1"]})

    def handler(request):
        raise AssertionError("should never reach the network")

    async with _client(handler) as client:
        with pytest.raises(SSRFBlocked):
            await safe_get(client, "http://evil.test/")


async def test_dns_resolution_failure_raises_ssrf_blocked(monkeypatch):
    _patch_dns(monkeypatch, {})

    def handler(request):
        raise AssertionError("should never reach the network")

    async with _client(handler) as client:
        with pytest.raises(SSRFBlocked):
            await safe_get(client, "http://does-not-resolve.test/")


@pytest.mark.parametrize("url", ["ftp://example.com/", "file:///etc/passwd", "gopher://example.com/"])
async def test_invalid_url_schemes_are_rejected(monkeypatch, url):
    def handler(request):
        raise AssertionError("should never reach the network")

    async with _client(handler) as client:
        with pytest.raises(SSRFBlocked):
            await safe_get(client, url)


async def test_urls_with_embedded_credentials_are_rejected(monkeypatch):
    def handler(request):
        raise AssertionError("should never reach the network")

    async with _client(handler) as client:
        with pytest.raises(SSRFBlocked):
            await safe_get(client, "http://user:pass@example.com/")


async def test_localhost_hostname_is_rejected_without_dns_lookup(monkeypatch):
    def fail_loop():
        raise AssertionError("should not need DNS for a literal localhost hostname")

    monkeypatch.setattr(ssrf_guard.asyncio, "get_running_loop", fail_loop)

    def handler(request):
        raise AssertionError("should never reach the network")

    async with _client(handler) as client:
        with pytest.raises(SSRFBlocked):
            await safe_get(client, "http://localhost/")


async def test_public_url_redirecting_to_localhost_is_blocked(monkeypatch):
    _patch_dns(monkeypatch, {"public.test": ["8.8.8.8"]})

    def handler(request):
        if request.url.host == "8.8.8.8":
            return httpx.Response(302, headers={"location": "http://localhost/secret"})
        raise AssertionError("should never reach the redirect target")

    async with _client(handler) as client:
        with pytest.raises(SSRFBlocked):
            await safe_get(client, "http://public.test/")


async def test_public_url_redirecting_to_private_ip_is_blocked(monkeypatch):
    _patch_dns(monkeypatch, {"public.test": ["8.8.8.8"], "internal.test": ["10.0.0.5"]})

    def handler(request):
        if request.url.host == "8.8.8.8":
            return httpx.Response(302, headers={"location": "http://internal.test/admin"})
        raise AssertionError("should never reach the redirect target")

    async with _client(handler) as client:
        with pytest.raises(SSRFBlocked):
            await safe_get(client, "http://public.test/")


async def test_dns_rebinding_connects_to_the_ip_validated_at_resolution_time(monkeypatch):
    """Simulates rebinding: by the time a second lookup *would* happen, DNS
    now answers with a private IP. Because the validated IP is pinned into
    the very request that gets sent, the connection still only ever goes
    to the address that was checked - it never gets a chance to "rebind"."""
    calls = {"n": 0}

    class RebindingLoop:
        async def getaddrinfo(self, host, port, type=None):
            calls["n"] += 1
            ip = "8.8.8.8" if calls["n"] == 1 else "10.0.0.9"
            return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (ip, port))]

    monkeypatch.setattr(ssrf_guard.asyncio, "get_running_loop", lambda: RebindingLoop())

    def handler(request):
        assert request.url.host == "8.8.8.8"
        return httpx.Response(200, text="ok")

    async with _client(handler) as client:
        response = await safe_get(client, "http://rebinder.test/")
    assert response.status_code == 200
    assert calls["n"] == 1  # resolved exactly once, and that address is what got connected to
