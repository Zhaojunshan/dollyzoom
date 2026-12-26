#!/usr/bin/env python3
"""Read-only real-time MT5 snapshot pusher for the Cloudflare Worker signal API.

Attaches ONLY to an already-open, already-logged-in MetaTrader 5 terminal.
Never places orders, never modifies positions, and never accepts login/password/server flags.

Environment variables (for live pushing; never commit secrets):
  DOLLYZOOM_INGEST_URL     e.g. https://api.dollyzoom.top/api/ingest/snapshot
  DOLLYZOOM_INGEST_SECRET  matching Cloudflare Worker secret INGEST_SECRET

Example (dry-run preview):
  python scripts/mt5_realtime_pusher.py \
    --i-understand-this-reads-the-open-terminal \
    --account-label "Demo 60171469" \
    --starting-balance 10000 \
    --starting-balance-time 2026-11-19T00:00:00Z \
    --include-active-signals \
    --dry-run

Example (continuous 60-second background loop):
  python scripts/mt5_realtime_pusher.py \
    --i-understand-this-reads-the-open-terminal \
    --account-label "Demo 60171469" \
    --starting-balance 10000 \
    --starting-balance-time 2026-11-19T00:00:00Z \
    --include-active-signals \
    --interval 60
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from mt5_closed_export import (  # noqa: E402
    CONSENT,
    aggregate_deals,
    assert_public_safe,
    deal_from_terminal,
    iso_from_unix,
    overview_from_info,
    refuse_secrets,
    round_money,
)

MAX_EQUITY_POINTS = 4000


def opaque_signal_id(account_label: str, raw_identifier: int | str) -> str:
    """Create a deterministic, non-reversible opaque signal ID (never leaks raw MT5 ticket)."""
    digest = hashlib.sha256(f"{account_label}:{raw_identifier}".encode("utf-8")).hexdigest()[:16]
    return f"sig-{digest}"


def sanitize_active_entry(row: dict, account_label: str) -> dict | None:
    """Convert one raw open position tuple/dict into a sanitized activeSignal object."""
    symbol = str(row.get("symbol") or "").strip().upper()
    side = row.get("side")
    open_time = row.get("openTime")
    if not symbol or side not in ("buy", "sell") or not isinstance(open_time, str):
        return None
    try:
        open_price = float(row["openPrice"])
    except (KeyError, TypeError, ValueError):
        return None
    if not (open_price > 0):
        return None
    sl_raw = row.get("sl")
    tp_raw = row.get("tp")
    sl = None if sl_raw in (None, 0, 0.0) else round_money(float(sl_raw))
    tp = None if tp_raw in (None, 0, 0.0) else round_money(float(tp_raw))
    raw_id = row.get("rawId", f"{symbol}:{side}:{open_time}:{open_price}")
    return {
        "id": opaque_signal_id(account_label, raw_id),
        "symbol": symbol,
        "side": side,
        "openTime": open_time,
        "openPrice": round_money(open_price),
        "sl": sl,
        "tp": tp,
    }


def load_equity_cache(cache_path: Path) -> list[dict]:
    if not cache_path.is_file():
        return []
    try:
        data = json.loads(cache_path.read_text(encoding="utf-8"))
        if isinstance(data, list):
            return [
                item
                for item in data
                if isinstance(item, dict)
                and isinstance(item.get("time"), str)
                and isinstance(item.get("equity"), (int, float))
            ][-MAX_EQUITY_POINTS:]
    except (OSError, ValueError):
        return []
    return []


def append_equity_cache(
    cache_path: Path,
    existing: list[dict],
    *,
    now_iso: str,
    equity: float,
    balance: float | None,
    min_gap_seconds: int = 300,
) -> list[dict]:
    points = list(existing)
    should_append = True
    if points:
        last = points[-1]
        try:
            last_dt = datetime.fromisoformat(last["time"].replace("Z", "+00:00"))
            now_dt = datetime.fromisoformat(now_iso.replace("Z", "+00:00"))
            gap = (now_dt - last_dt).total_seconds()
            same_vals = abs(float(last["equity"]) - float(equity)) < 0.01 and (
                balance is None or (last.get("balance") is not None and abs(float(last["balance"]) - float(balance)) < 0.01)
            )
            if gap < min_gap_seconds and same_vals:
                should_append = False
        except ValueError:
            pass
    if should_append:
        points.append(
            {
                "time": now_iso,
                "equity": round_money(equity),
                "balance": None if balance is None else round_money(balance),
            }
        )
        points = points[-MAX_EQUITY_POINTS:]
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        cache_path.write_text(json.dumps(points, indent=2) + "\n", encoding="utf-8")
    return points


def build_snapshot_payload(
    *,
    deals: list[dict],
    overview: dict,
    account_label: str,
    now_iso: str,
    equity_snapshots: list[dict],
    active_entries: list[dict] | None = None,
    starting_balance: float | None = None,
    starting_balance_time: str | None = None,
    timezone_name: str = "UTC",
) -> dict:
    aggregated = aggregate_deals(deals)
    active_signals = []
    if active_entries:
        for entry in active_entries:
            sanitized = sanitize_active_entry(entry, account_label)
            if sanitized is not None:
                active_signals.append(sanitized)

    payload = {
        "schemaVersion": "1",
        "source": "manual-static-export",
        "asOf": now_iso,
        "timezone": timezone_name,
        "currency": overview["currency"],
        "account": {
            "class": overview["class"],
            "verified": False,
            "label": account_label,
        },
        "freshness": {
            "kind": "static-snapshot",
            "note": "Read-only automated MT5 snapshot synced to delayed public API.",
        },
        "startingBalance": starting_balance,
        "startingBalanceTime": starting_balance_time,
        "overview": {
            "balance": round_money(overview["balance"]),
            "equity": round_money(overview["equity"]),
            "balanceAsOf": overview["capturedAt"],
            "equityAsOf": overview["capturedAt"],
        },
        "equitySnapshots": equity_snapshots,
        "equitySnapshotsNote": "Equity points are recorded periodically from the read-only MT5 terminal.",
        "cashflows": aggregated["cashflows"],
        "closedTrades": aggregated["closedTrades"],
        "activeSignals": active_signals,
        "warnings": aggregated["warnings"],
        "limits": [
            "closed-positions-only",
            "inout-excluded",
            "server-enforced-60m-delay",
        ],
    }
    return assert_public_safe(payload)


def read_mt5_terminal(include_active_signals: bool, now_iso: str) -> tuple[list[dict], dict, list[dict]]:
    import MetaTrader5 as mt5

    if not mt5.initialize():
        raise SystemExit(
            f"Could not attach to an already-open MT5 terminal ({mt5.last_error()}). No credentials were sent."
        )
    try:
        raw_deals = mt5.history_deals_get(datetime(2000, 1, 1), datetime.now())
        if raw_deals is None:
            raise SystemExit(f"Could not read deal history ({mt5.last_error()}).")
        deals = [deal_from_terminal(d) for d in raw_deals]

        info = mt5.account_info()
        if info is None:
            raise SystemExit(f"Could not read account info ({mt5.last_error()}).")
        overview = overview_from_info(info, now_iso)

        active_entries: list[dict] = []
        if include_active_signals:
            raw_open = mt5.positions_get()
            if raw_open:
                for item in raw_open:
                    side = "buy" if int(item.type) == 0 else "sell" if int(item.type) == 1 else None
                    if not side:
                        continue
                    active_entries.append(
                        {
                            "rawId": int(item.identifier),
                            "symbol": str(item.symbol or ""),
                            "side": side,
                            "openTime": iso_from_unix(int(item.time)),
                            "openPrice": float(item.price_open),
                            "sl": float(item.sl),
                            "tp": float(item.tp),
                        }
                    )
        return deals, overview, active_entries
    finally:
        mt5.shutdown()


def post_snapshot(ingest_url: str, ingest_secret: str, payload: dict, timeout: int = 15) -> dict:
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        ingest_url,
        data=body,
        method="POST",
        headers={
            "Content-Type": "application/json; charset=utf-8",
            "Authorization": f"Bearer {ingest_secret}",
            "User-Agent": "dollyzoom-mt5-pusher/1.0",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def payload_digest(payload: dict) -> str:
    stable = {
        "closedTrades": payload.get("closedTrades"),
        "activeSignals": payload.get("activeSignals"),
        "equitySnapshots": payload.get("equitySnapshots"),
        "cashflows": payload.get("cashflows"),
    }
    return hashlib.sha256(json.dumps(stable, sort_keys=True).encode("utf-8")).hexdigest()


def run_cycle(args: argparse.Namespace, last_hash: str | None) -> tuple[str, bool]:
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    deals, overview, active_entries = read_mt5_terminal(args.include_active_signals, now_iso)
    cache_path = Path(args.equity_cache)
    existing = load_equity_cache(cache_path)
    snapshots = append_equity_cache(
        cache_path,
        existing,
        now_iso=now_iso,
        equity=overview["equity"],
        balance=overview["balance"],
        min_gap_seconds=args.equity_gap_seconds,
    )
    payload = build_snapshot_payload(
        deals=deals,
        overview=overview,
        account_label=args.account_label,
        now_iso=now_iso,
        equity_snapshots=snapshots,
        active_entries=active_entries,
        starting_balance=args.starting_balance,
        starting_balance_time=args.starting_balance_time,
        timezone_name=args.timezone,
    )

    current_hash = payload_digest(payload)
    if args.dry_run:
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return current_hash, True

    if last_hash is not None and current_hash == last_hash:
        print(f"[{now_iso}] No trade/equity delta; skipping push.", file=sys.stderr)
        return current_hash, False

    ingest_url = os.environ.get("DOLLYZOOM_INGEST_URL", "").strip()
    ingest_secret = os.environ.get("DOLLYZOOM_INGEST_SECRET", "").strip()
    if not ingest_url or not ingest_secret:
        raise SystemExit(
            "Missing DOLLYZOOM_INGEST_URL or DOLLYZOOM_INGEST_SECRET environment variable. "
            "Use --dry-run to inspect output locally without pushing."
        )

    result = post_snapshot(ingest_url, ingest_secret, payload)
    print(f"[{now_iso}] Pushed {args.account_label}: {json.dumps(result)}", file=sys.stderr)
    return current_hash, True


def main(argv: list[str] | None = None) -> int:
    refuse_secrets(list(sys.argv if argv is None else argv))
    parser = argparse.ArgumentParser(
        description="Read-only MT5 snapshot pusher for dollyzoom Cloudflare Worker API."
    )
    parser.add_argument(CONSENT, action="store_true", dest="consent")
    parser.add_argument("--account-label", required=True, help="Display label, e.g. 'Demo 60171469'")
    parser.add_argument("--starting-balance", type=float, default=None)
    parser.add_argument("--starting-balance-time", default=None)
    parser.add_argument("--timezone", default="UTC")
    parser.add_argument(
        "--include-active-signals",
        action="store_true",
        help="Include sanitized active open signals (server still withholds <60m from public feed).",
    )
    parser.add_argument(
        "--equity-cache",
        default="equity-history.local.json",
        help="Local rolling equity snapshot cache file (*.local.json is gitignored).",
    )
    parser.add_argument("--equity-gap-seconds", type=int, default=300)
    parser.add_argument("--interval", type=int, default=0, help="Loop interval in seconds (0 = run once).")
    parser.add_argument("--dry-run", action="store_true", help="Print sanitized JSON to stdout instead of pushing.")
    args = parser.parse_args(argv)

    if not args.consent:
        raise SystemExit(
            f"Refusing to attach to MT5 without {CONSENT}. This script is strictly read-only."
        )
    if (args.starting_balance is None) != (args.starting_balance_time is None):
        raise SystemExit("Pass both --starting-balance and --starting-balance-time, or neither.")

    last_hash: str | None = None
    while True:
        try:
            last_hash, _ = run_cycle(args, last_hash)
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="ignore")[:300]
            print(f"HTTP error {exc.code}: {detail}", file=sys.stderr)
            if args.interval <= 0:
                return 1
        except Exception as exc:  # noqa: BLE001
            print(f"Push cycle error: {exc}", file=sys.stderr)
            if args.interval <= 0:
                return 1
        if args.interval <= 0 or args.dry_run:
            return 0
        time.sleep(max(10, args.interval))


if __name__ == "__main__":
    raise SystemExit(main())
