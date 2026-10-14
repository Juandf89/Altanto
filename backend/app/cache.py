"""Caché clave-valor con vencimiento: Redis en producción, memoria en desarrollo y pruebas.

Redis solo limita solicitudes y evita capturas simultáneas del mismo proyecto (D13-12); no guarda datos."""

from __future__ import annotations

import json
import logging
import threading
import time
from typing import Any

logger = logging.getLogger(__name__)


class MemoryCache:
    def __init__(self, clock=time.time) -> None:
        self._data: dict[str, tuple[float, str]] = {}
        self._lock = threading.Lock()
        self._clock = clock

    def get_json(self, key: str) -> Any | None:
        with self._lock:
            item = self._data.get(key)
            if item is None:
                return None
            expira, valor = item
            if expira <= self._clock():
                del self._data[key]
                return None
            return json.loads(valor)

    def set_json(self, key: str, value: Any, ttl: int) -> None:
        with self._lock:
            self._data[key] = (self._clock() + ttl, json.dumps(value, default=str))

    def claim(self, key: str, ttl: int) -> bool:
        """Toma un candado con vencimiento (SET NX EX). False si otro ya lo tiene."""
        with self._lock:
            ahora = self._clock()
            item = self._data.get(key)
            if item is not None and item[0] > ahora:
                return False
            self._data[key] = (ahora + ttl, "1")
            return True

    def delete(self, key: str) -> None:
        with self._lock:
            self._data.pop(key, None)

    def incr_window(self, key: str, ttl: int) -> int:
        """Incrementa un contador que vence a los `ttl` segundos de su primer uso."""
        with self._lock:
            ahora = self._clock()
            item = self._data.get(key)
            if item is None or item[0] <= ahora:
                self._data[key] = (ahora + ttl, "1")
                return 1
            n = int(item[1]) + 1
            self._data[key] = (item[0], str(n))
            return n

    def ttl(self, key: str) -> int:
        item = self._data.get(key)
        if item is None:
            return 0
        return max(0, int(item[0] - self._clock()))


class RedisCache:
    def __init__(self, url: str) -> None:
        import redis

        self._r = redis.Redis.from_url(url, socket_timeout=2, socket_connect_timeout=2)

    def ping(self) -> bool:
        try:
            return bool(self._r.ping())
        except Exception:  # noqa: BLE001
            return False

    def get_json(self, key: str) -> Any | None:
        raw = self._r.get(key)
        return None if raw is None else json.loads(raw)

    def set_json(self, key: str, value: Any, ttl: int) -> None:
        self._r.set(key, json.dumps(value, default=str), ex=ttl)

    def claim(self, key: str, ttl: int) -> bool:
        return bool(self._r.set(key, "1", ex=ttl, nx=True))

    def delete(self, key: str) -> None:
        self._r.delete(key)

    def incr_window(self, key: str, ttl: int) -> int:
        pipe = self._r.pipeline()
        pipe.incr(key)
        pipe.expire(key, ttl, nx=True)
        n, _ = pipe.execute()
        return int(n)

    def ttl(self, key: str) -> int:
        t = self._r.ttl(key)
        return max(0, int(t))


def build_cache(redis_url: str | None):
    if redis_url:
        return RedisCache(redis_url)
    logger.warning("REDIS_URL no definido: caché y límite de solicitudes en memoria (solo desarrollo).")
    return MemoryCache()
