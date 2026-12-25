import tempfile
import unittest
from pathlib import Path

from scripts.mt5_closed_export import contains_forbidden
from scripts.mt5_realtime_pusher import (
    append_equity_cache,
    build_snapshot_payload,
    load_equity_cache,
    opaque_signal_id,
    payload_digest,
    sanitize_active_entry,
)


class RealtimePusherTests(unittest.TestCase):
    def test_opaque_signal_id_hides_raw_ticket(self):
        sig_id = opaque_signal_id("Demo 60171469", 987654321)
        self.assertTrue(sig_id.startswith("sig-"))
        self.assertNotIn("987654321", sig_id)
        self.assertEqual(sig_id, opaque_signal_id("Demo 60171469", 987654321))

    def test_sanitize_active_entry_and_snapshot_are_public_safe(self):
        entry = sanitize_active_entry(
            {
                "rawId": 555123,
                "symbol": "xauusd",
                "side": "buy",
                "openTime": "2026-12-25T10:00:00Z",
                "openPrice": 3628.5,
                "sl": 3615.0,
                "tp": 0.0,
            },
            "Demo 60171469",
        )
        self.assertIsNotNone(entry)
        self.assertEqual(entry["symbol"], "XAUUSD")
        self.assertEqual(entry["sl"], 3615.0)
        self.assertIsNone(entry["tp"])
        self.assertNotIn("555123", entry["id"])

        payload = build_snapshot_payload(
            deals=[],
            overview={
                "balance": 10000.0,
                "equity": 10050.0,
                "currency": "USD",
                "class": "demo",
                "verified": False,
                "capturedAt": "2026-12-25T11:00:00Z",
            },
            account_label="Demo 60171469",
            now_iso="2026-12-25T11:00:00Z",
            equity_snapshots=[{"time": "2026-12-25T11:00:00Z", "equity": 10050.0, "balance": 10000.0}],
            active_entries=[
                {
                    "rawId": 555123,
                    "symbol": "XAUUSD",
                    "side": "buy",
                    "openTime": "2026-12-25T10:00:00Z",
                    "openPrice": 3628.5,
                    "sl": 3615.0,
                    "tp": 3660.0,
                }
            ],
            starting_balance=10000.0,
            starting_balance_time="2026-12-24T00:00:00Z",
        )
        self.assertFalse(contains_forbidden(payload))
        self.assertEqual(payload["account"]["verified"], False)
        self.assertEqual(len(payload["activeSignals"]), 1)
        self.assertTrue(len(payload_digest(payload)) == 64)

    def test_equity_cache_appends_and_deduplicates_close_points(self):
        with tempfile.TemporaryDirectory() as tmp:
            cache = Path(tmp) / "equity-history.local.json"
            pts = append_equity_cache(
                cache,
                [],
                now_iso="2026-12-25T10:00:00Z",
                equity=10000.0,
                balance=10000.0,
                min_gap_seconds=300,
            )
            self.assertEqual(len(pts), 1)
            # Same value 60s later -> deduplicated
            pts2 = append_equity_cache(
                cache,
                pts,
                now_iso="2026-12-25T10:01:00Z",
                equity=10000.0,
                balance=10000.0,
                min_gap_seconds=300,
            )
            self.assertEqual(len(pts2), 1)
            # Changed equity 60s later -> recorded
            pts3 = append_equity_cache(
                cache,
                pts2,
                now_iso="2026-12-25T10:01:00Z",
                equity=10042.5,
                balance=10000.0,
                min_gap_seconds=300,
            )
            self.assertEqual(len(pts3), 2)
            self.assertEqual(len(load_equity_cache(cache)), 2)


if __name__ == "__main__":
    unittest.main()
