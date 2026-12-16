"""Rate limits kept in Postgres, because serverless instances don't share memory."""

import hashlib
import hmac
import ipaddress
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import psycopg

PER_VISITOR_HOURLY = 5
PER_DAY = 45  # Groq's 200K daily tokens at roughly 4K a roast, with some headroom


class LimitReached(Exception):
    def __init__(self, scope: str):
        super().__init__(scope)
        self.scope = scope


@dataclass(frozen=True)
class Turn:
    counters: tuple[tuple[str, datetime], ...]


def visitor_key(ip: str, secret: str) -> str:
    if not secret:
        raise RuntimeError("IP_HASH_SECRET is not set")
    try:
        address = ipaddress.ip_address(ip)
        if address.version == 6:  # one household usually owns a whole /64
            ip = str(ipaddress.ip_network(f"{ip}/64", strict=False))
    except ValueError:
        pass
    return hmac.new(secret.encode(), ip.encode(), hashlib.sha256).hexdigest()[:32]


def take(
    db: psycopg.Connection,
    visitor: str,
    per_visitor: int = PER_VISITOR_HOURLY,
    per_day: int = PER_DAY,
) -> Turn:
    """Use one turn, or raise LimitReached. Both counters move together or not at all."""
    now = datetime.now(UTC)
    hour = now.replace(minute=0, second=0, microsecond=0)
    counters = (
        ("visitor", f"visitor:{visitor}", hour, per_visitor),
        ("site", "site", hour.replace(hour=0), per_day),
    )
    with db.transaction():
        db.execute("delete from usage where window_start < %s", [now - timedelta(days=1)])
        for scope, key, window, limit in counters:
            # The check and the increment are one statement, so parallel requests can't slip past.
            row = db.execute(
                """
                insert into usage (key, window_start, count) values (%s, %s, 1)
                on conflict (key, window_start) do update set count = usage.count + 1
                where usage.count < %s
                returning count
                """,
                [key, window, limit],
            ).fetchone()
            if row is None:
                raise LimitReached(scope)
    return Turn(tuple((key, window) for _, key, window, _ in counters))


def refund(db: psycopg.Connection, turn: Turn) -> None:
    for key, window in turn.counters:
        db.execute(
            "update usage set count = greatest(count - 1, 0) where key = %s and window_start = %s",
            [key, window],
        )
