import unittest
from witch.utils.parsers import (
    extract_url_type,
    is_safe_proxy_url,
    parse_timestamp,
    rewrite_m3u8,
)


class TestURLValidation(unittest.TestCase):
    def test_vod_urls(self):
        self.assertEqual(extract_url_type("https://www.twitch.tv/videos/2858768912"), ("vod", "2858768912", 0))
        self.assertEqual(extract_url_type("http://twitch.tv/videos/12345?t=1h2m3s"), ("vod", "12345", 3723))
        self.assertEqual(extract_url_type("https://www.twitch.tv/ibai/video/987654321"), ("vod", "987654321", 0))

    def test_live_urls(self):
        self.assertEqual(extract_url_type("https://www.twitch.tv/ibai"), ("live", "ibai", 0))
        self.assertEqual(extract_url_type("https://www.twitch.tv/Caedrel?t=1h30m"), ("live", "caedrel", 5400.0))
        self.assertEqual(extract_url_type("https://m.twitch.tv/auronplay/"), ("live", "auronplay", 0))
        self.assertEqual(extract_url_type("https://www.twitch.tv/ibai/videos"), ("live", "ibai", 0))
        self.assertEqual(extract_url_type("https://www.twitch.tv/directory"), (None, None, 0))
        self.assertEqual(extract_url_type("https://www.twitch.tv/friends"), (None, None, 0))
        self.assertEqual(extract_url_type("https://clips.twitch.tv/SomeClipSlug"), (None, None, 0))

    def test_youtube_urls(self):
        self.assertEqual(extract_url_type("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), ("youtube", "dQw4w9WgXcQ", 0))
        self.assertEqual(extract_url_type("https://youtu.be/dQw4w9WgXcQ"), ("youtube", "dQw4w9WgXcQ", 0))
        self.assertEqual(extract_url_type("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=120s"), ("youtube", "dQw4w9WgXcQ", 120))
        self.assertEqual(extract_url_type("https://youtu.be/dQw4w9WgXcQ?t=120"), ("youtube", "dQw4w9WgXcQ", 120))
        self.assertEqual(extract_url_type("https://www.youtube.com/embed/dQw4w9WgXcQ?start=45"), ("youtube", "dQw4w9WgXcQ", 45))
        self.assertEqual(extract_url_type("https://www.youtube.com/shorts/dQw4w9WgXcQ"), ("youtube", "dQw4w9WgXcQ", 0))
        self.assertEqual(extract_url_type("https://www.youtube.com/live/dQw4w9WgXcQ?t=90"), ("youtube", "dQw4w9WgXcQ", 90))

    def test_invalid_urls(self):
        self.assertEqual(extract_url_type("https://example.com/video"), (None, None, 0))
        self.assertEqual(extract_url_type("ftp://twitch.tv/videos/123"), (None, None, 0))
        self.assertEqual(extract_url_type("not-a-url"), (None, None, 0))

    def test_parse_timestamp(self):
        self.assertEqual(parse_timestamp("36s"), 36)
        self.assertEqual(parse_timestamp("1m30s"), 90)
        self.assertEqual(parse_timestamp("1h2m3s"), 3723)
        self.assertEqual(parse_timestamp("120"), 120)
        self.assertEqual(parse_timestamp("01:02:03"), 3723)
        self.assertEqual(parse_timestamp("05:30"), 330)

    def test_ssrf_protection(self):
        self.assertTrue(is_safe_proxy_url("https://usher.ttvnw.net/api/channel/hls/ibai.m3u8"))
        self.assertTrue(is_safe_proxy_url("https://d2nvs31859zcd8.cloudfront.net/chunked/index-dvr.m3u8"))
        self.assertFalse(is_safe_proxy_url("https://evil.example.com/malicious.m3u8"))
        self.assertFalse(is_safe_proxy_url("http://localhost:8000/api/history"))
        self.assertFalse(is_safe_proxy_url("http://127.0.0.1:8000/"))
        self.assertFalse(is_safe_proxy_url("http://169.254.169.254/latest/meta-data/"))
        self.assertFalse(is_safe_proxy_url("http://192.168.1.10/admin"))
        self.assertFalse(is_safe_proxy_url("http://10.0.0.1/internal"))
        self.assertFalse(is_safe_proxy_url("http://172.16.0.5/secret"))
        self.assertFalse(is_safe_proxy_url("file:///etc/passwd"))

    def test_rewrite_m3u8(self):
        sample = (
            '#EXTM3U\n'
            '#EXT-X-MAP:URI="init.mp4"\n'
            '#EXTINF:2.000,\n'
            'chunk0.ts\n'
        )
        rewritten = rewrite_m3u8(sample, "https://cdn.example.com/live/index.m3u8")
        self.assertIn('URI="/proxy?url=https%3A%2F%2Fcdn.example.com%2Flive%2Finit.mp4"', rewritten)
        self.assertIn('/proxy?url=https%3A%2F%2Fcdn.example.com%2Flive%2Fchunk0.ts', rewritten)

    def test_windows_proactor_reset_cleanup(self):
        import sys
        if sys.platform != "win32":
            return
        from asyncio import proactor_events
        import witch.server  # noqa: F401 - ensures patch is installed

        class DummyProtocol:
            def __init__(self):
                self.lost_called = False
            def connection_lost(self, exc):
                self.lost_called = True

        class DummySocket:
            def __init__(self):
                self.closed = False
            def fileno(self):
                return 42
            def shutdown(self, how):
                raise ConnectionResetError(10054, "Connection reset by peer")
            def close(self):
                self.closed = True

        class DummyServer:
            def __init__(self):
                self.detached = False
            def _detach(self, transport):
                self.detached = True

        dummy_transport = object.__new__(proactor_events._ProactorBasePipeTransport)
        dummy_transport._called_connection_lost = False
        dummy_transport._protocol = DummyProtocol()
        dummy_sock = DummySocket()
        dummy_srv = DummyServer()
        dummy_transport._sock = dummy_sock
        dummy_transport._server = dummy_srv

        dummy_transport._call_connection_lost(None)

        self.assertTrue(dummy_transport._protocol.lost_called)
        self.assertTrue(dummy_sock.closed)
        self.assertIsNone(dummy_transport._sock)
        self.assertTrue(dummy_srv.detached)
        self.assertTrue(dummy_transport._called_connection_lost)

    def test_live_vod_checkpoint_preservation(self):
        import asyncio
        import os
        import tempfile
        from unittest.mock import patch
        import witch.data.storage as storage
        from witch.api.routes import HistoryUpdate, update_history

        with tempfile.TemporaryDirectory() as tmpdir:
            hist_path = os.path.join(tmpdir, "history.json")
            chan_path = os.path.join(tmpdir, "channels.json")
            with (
                patch.object(storage, "DATA_DIR", tmpdir),
                patch.object(storage, "HISTORY_FILE", hist_path),
                patch.object(storage, "CHANNELS_FILE", chan_path),
            ):
                # Session 1: User watches live broadcast VOD up to 01:30:00 (5400s)
                res1 = asyncio.run(
                    update_history(
                        "999001",
                        HistoryUpdate(
                            timestamp=5400.0,
                            title="WORLDS LIVE",
                            type="twitch",
                            duration=5420.0,
                            channel="ibai",
                            channel_login="ibai",
                            is_live_vod=True,
                        ),
                    )
                )
                self.assertEqual(res1["entry"]["timestamp"], 5400.0)
                self.assertNotIn("checkpoint", res1["entry"])

                # Session 2: User re-enters live broadcast hours later at 04:00:00 (14400s)
                res2 = asyncio.run(
                    update_history(
                        "999001",
                        HistoryUpdate(
                            timestamp=14400.0,
                            title="WORLDS LIVE",
                            type="twitch",
                            duration=14420.0,
                            channel="ibai",
                            channel_login="ibai",
                            is_live_vod=True,
                        ),
                    )
                )
                self.assertEqual(res2["entry"]["timestamp"], 14400.0)
                self.assertEqual(res2["entry"]["checkpoint"], 5400.0)

                # Session 2b: Stream grows another hour (18020s) and user jumps to new live edge;
                # original 5400s checkpoint is preserved rather than overwritten with previous live edge (14400s).
                res2b = asyncio.run(
                    update_history(
                        "999001",
                        HistoryUpdate(
                            timestamp=18000.0,
                            duration=18020.0,
                            is_live_vod=True,
                        ),
                    )
                )
                self.assertEqual(res2b["entry"]["timestamp"], 18000.0)
                self.assertEqual(res2b["entry"]["checkpoint"], 5400.0)

                # Session 3: User jumps back to checkpoint to resume from 01:30:00
                res3 = asyncio.run(
                    update_history(
                        "999001",
                        HistoryUpdate(
                            timestamp=5410.0,
                            is_live_vod=True,
                        ),
                    )
                )
                self.assertEqual(res3["entry"]["timestamp"], 5410.0)
                self.assertNotIn("checkpoint", res3["entry"])
                # Duration never shrinks when rewinding an active DVR VOD
                self.assertEqual(res3["entry"]["duration"], 18020.0)

    def test_corrupt_history_backup_and_concurrent_mutation(self):
        import os
        import tempfile
        import threading
        from unittest.mock import patch
        import witch.data.storage as storage

        with tempfile.TemporaryDirectory() as tmpdir:
            hist_path = os.path.join(tmpdir, "history.json")
            with (
                patch.object(storage, "DATA_DIR", tmpdir),
                patch.object(storage, "HISTORY_FILE", hist_path),
            ):
                # Corrupt JSON is backed up before reset instead of silently vanishing without trace
                with open(hist_path, "w", encoding="utf-8") as f:
                    f.write("{corrupt-json")
                loaded = storage.load_history()
                self.assertEqual(loaded, {})
                self.assertTrue(os.path.exists(f"{hist_path}.corrupt.bak"))

                # Concurrent mutations across threads never lose entries or collide on .tmp
                def worker(idx: int):
                    storage.mutate_history(
                        lambda h: h.__setitem__(f"vod_{idx}", {"timestamp": float(idx), "last_watched": float(idx)})
                    )

                threads = [threading.Thread(target=worker, args=(i,)) for i in range(15)]
                for t in threads:
                    t.start()
                for t in threads:
                    t.join()

                final = storage.load_history()
                self.assertEqual(len(final), 15)


if __name__ == '__main__':
    unittest.main()

