import asyncio
import copy
import time
from collections import OrderedDict
from typing import Awaitable, Callable


class AsyncTTLCache:
    """In-memory, async-safe TTL cache with single-flight de-duplication.

    - Entries expire after `ttl_seconds` and are evicted; the cache never
      holds more than `max_size` entries (oldest evicted first).
    - Concurrent misses for the same key share one upstream call instead of
      each firing their own (single-flight via a per-key future).
    - Values are deep-copied going in and out so callers can't mutate a
      cached entry through a returned dict/list.
    """

    def __init__(self, name: str, ttl_seconds: float, max_size: int = 1000):
        self.name = name
        self.ttl_seconds = ttl_seconds
        self.max_size = max_size
        self._entries: "OrderedDict[str, tuple[float, object]]" = OrderedDict()
        self._inflight: dict[str, asyncio.Future] = {}

    def _fresh(self, key: str):
        entry = self._entries.get(key)
        if entry is None:
            return None, False
        expires_at, value = entry
        if expires_at < time.monotonic():
            del self._entries[key]
            return None, False
        self._entries.move_to_end(key)
        return value, True

    def _store(self, key: str, value: object) -> None:
        if key not in self._entries and len(self._entries) >= self.max_size:
            self._entries.popitem(last=False)
        self._entries[key] = (time.monotonic() + self.ttl_seconds, copy.deepcopy(value))
        self._entries.move_to_end(key)

    async def get_or_set(
        self,
        key: str,
        factory: Callable[[], Awaitable[object]],
        should_cache: Callable[[object], bool] = lambda _: True,
    ) -> object:
        value, found = self._fresh(key)
        if found:
            print(f"[cache:{self.name}] hit {key}")
            return copy.deepcopy(value)

        in_flight = self._inflight.get(key)
        if in_flight is not None:
            print(f"[cache:{self.name}] joining in-flight request for {key}")
            return copy.deepcopy(await in_flight)

        fut: asyncio.Future = asyncio.get_running_loop().create_future()
        self._inflight[key] = fut
        try:
            value, found = self._fresh(key)
            if found:
                fut.set_result(value)
                return copy.deepcopy(value)

            print(f"[cache:{self.name}] miss {key}")
            value = await factory()
        except BaseException as exc:
            fut.set_exception(exc)
            raise
        finally:
            self._inflight.pop(key, None)

        fut.set_result(value)
        if should_cache(value):
            self._store(key, value)
        return copy.deepcopy(value)
