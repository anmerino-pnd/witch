import os
import json
import re
import shutil
import threading
import time
from typing import Callable, TypeVar

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))), 'data')
HISTORY_FILE = os.path.join(DATA_DIR, 'history.json')
CHANNELS_FILE = os.path.join(DATA_DIR, 'channels.json')
MAX_HISTORY_ITEMS = 60
MAX_CHANNELS = 35

_VALID_LOGIN_RE = re.compile(r'^[a-z0-9_]{3,25}$')
_STORAGE_LOCK = threading.RLock()
T = TypeVar("T")


def _atomic_write_json(filepath: str, payload: dict) -> None:
    with _STORAGE_LOCK:
        os.makedirs(DATA_DIR, exist_ok=True)
        tmp_file = f"{filepath}.{os.getpid()}.{threading.get_ident()}.{time.time_ns()}.tmp"
        try:
            with open(tmp_file, 'w', encoding='utf-8') as f:
                json.dump(payload, f, indent=4, ensure_ascii=False)
            for attempt in range(4):
                try:
                    os.replace(tmp_file, filepath)
                    break
                except PermissionError:
                    if attempt == 3:
                        raise
                    time.sleep(0.02 * (attempt + 1))
        finally:
            if os.path.exists(tmp_file):
                try:
                    os.remove(tmp_file)
                except OSError:
                    pass


def _read_json_dict(filepath: str) -> dict:
    with _STORAGE_LOCK:
        if not os.path.exists(filepath):
            return {}
        for attempt in range(3):
            try:
                with open(filepath, 'r', encoding='utf-8') as f:
                    raw = f.read()
                if not raw.strip():
                    return {}
                data = json.loads(raw)
                return data if isinstance(data, dict) else {}
            except PermissionError:
                if attempt == 2:
                    raise
                time.sleep(0.015 * (attempt + 1))
            except json.JSONDecodeError:
                try:
                    shutil.copy2(filepath, f"{filepath}.corrupt.bak")
                except OSError:
                    pass
                return {}
        return {}


def load_history() -> dict:
    try:
        return _read_json_dict(HISTORY_FILE)
    except OSError:
        return {}


def save_history(history: dict) -> None:
    with _STORAGE_LOCK:
        if isinstance(history, dict) and len(history) > MAX_HISTORY_ITEMS:
            sorted_items = sorted(
                history.items(),
                key=lambda kv: kv[1].get("last_watched", 0) if isinstance(kv[1], dict) else 0,
                reverse=True,
            )[:MAX_HISTORY_ITEMS]
            history = dict(sorted_items)

        _atomic_write_json(HISTORY_FILE, history)


def mutate_history(mutator: Callable[[dict], T]) -> T:
    """Run an atomic read-modify-write transaction on history.json."""
    with _STORAGE_LOCK:
        history = _read_json_dict(HISTORY_FILE)
        result = mutator(history)
        save_history(history)
        return result


def _seed_channels_from_history() -> dict:
    """Seed initial saved Twitch channels from existing watch history on first run."""
    history = load_history()
    seeded: dict = {}
    for _, entry in history.items():
        if not isinstance(entry, dict):
            continue
        if entry.get("type") not in (None, "twitch", "vod", "live"):
            continue
        raw_ch = (entry.get("channel_login") or entry.get("channel") or "").strip()
        login = raw_ch.lower()
        if not _VALID_LOGIN_RE.match(login):
            continue
        ts = float(entry.get("last_watched") or time.time())
        existing = seeded.get(login)
        if not existing or ts > existing.get("last_visited", 0):
            seeded[login] = {
                "login": login,
                "display_name": raw_ch,
                "avatar": entry.get("avatar"),
                "pinned": True,
                "last_visited": ts,
            }
    return seeded


def load_channels() -> dict:
    with _STORAGE_LOCK:
        if not os.path.exists(CHANNELS_FILE):
            seeded = _seed_channels_from_history()
            if seeded:
                save_channels(seeded)
            return seeded
        try:
            return _read_json_dict(CHANNELS_FILE)
        except OSError:
            return {}


def save_channels(channels: dict) -> None:
    with _STORAGE_LOCK:
        if isinstance(channels, dict) and len(channels) > MAX_CHANNELS:
            sorted_items = sorted(
                channels.items(),
                key=lambda kv: (
                    1 if isinstance(kv[1], dict) and kv[1].get("pinned") else 0,
                    kv[1].get("last_visited", 0) if isinstance(kv[1], dict) else 0,
                ),
                reverse=True,
            )[:MAX_CHANNELS]
            channels = dict(sorted_items)

        _atomic_write_json(CHANNELS_FILE, channels)


def mutate_channels(mutator: Callable[[dict], T]) -> T:
    """Run an atomic read-modify-write transaction on channels.json."""
    with _STORAGE_LOCK:
        channels = load_channels()
        result = mutator(channels)
        save_channels(channels)
        return result


def upsert_channel(
    login: str,
    display_name: str | None = None,
    avatar: str | None = None,
    pinned: bool | None = None,
    touch_visited: bool = True,
) -> dict | None:
    if not login:
        return None
    norm = login.strip().lower()
    if not _VALID_LOGIN_RE.match(norm):
        return None

    def _apply(channels: dict) -> dict:
        entry = channels.get(norm, {"login": norm, "pinned": False, "last_visited": 0.0})
        entry["login"] = norm
        if display_name:
            entry["display_name"] = display_name
        elif not entry.get("display_name"):
            entry["display_name"] = norm
        if avatar:
            entry["avatar"] = avatar
        if pinned is not None:
            entry["pinned"] = bool(pinned)
        if touch_visited:
            entry["last_visited"] = time.time()
        channels[norm] = entry
        return entry

    return mutate_channels(_apply)
