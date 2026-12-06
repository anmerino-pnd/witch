import re
import time
import urllib.parse
from typing import Optional

import httpx
from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel
from rich.console import Console

from witch.data.storage import (
    load_channels,
    load_history,
    mutate_channels,
    mutate_history,
    save_history,
    upsert_channel,
)
from witch.services.twitch import (
    get_channels_status,
    get_http_client,
    get_playback_token,
)
from witch.utils.parsers import extract_url_type, is_safe_proxy_url, rewrite_m3u8

router = APIRouter()
console = Console()
_RAW_LOGIN_RE = re.compile(r"^[a-zA-Z0-9_]{3,25}$")


class ResolveRequest(BaseModel):
    url: str


class HistoryUpdate(BaseModel):
    timestamp: float
    title: Optional[str] = None
    type: Optional[str] = None
    duration: Optional[float] = None
    channel: Optional[str] = None
    channel_login: Optional[str] = None
    avatar: Optional[str] = None
    game: Optional[str] = None
    is_live_vod: Optional[bool] = None
    clear_checkpoint: Optional[bool] = None


class ChannelAddRequest(BaseModel):
    channel: str


class ChannelPatchRequest(BaseModel):
    pinned: Optional[bool] = None


def _parse_channel_input(raw: str) -> Optional[str]:
    val = (raw or "").strip()
    if not val:
        return None
    if _RAW_LOGIN_RE.match(val):
        return val.lower()
    candidate = val if val.startswith(("http://", "https://")) else f"https://{val}"
    u_type, id_val, _ = extract_url_type(candidate)
    if u_type == "live" and id_val:
        return id_val.lower()
    return None


@router.post("/api/resolve")
async def resolve_url(req: ResolveRequest):
    console.log(f"[cyan]Resolving URL:[/cyan] {req.url}")
    url_type, id_val, start_time = extract_url_type(req.url)

    if not url_type or not id_val:
        console.log("[red]Invalid URL provided.[/red]")
        return JSONResponse(
            status_code=400,
            content={"error": "URL inválida o plataforma no soportada. Usa un enlace de Twitch o YouTube."},
        )

    if url_type == "youtube":
        console.log(f"[green]Successfully resolved youtube {id_val}[/green]")
        return {
            "type": url_type,
            "id_val": id_val,
            "start_time": start_time,
        }

    archive_id = None
    meta = {}

    if url_type == "live":
        id_val = id_val.lower()
        token, sig, title, meta = await get_playback_token(
            id_val, is_live=True, return_meta=True
        )
        if not meta.get("is_live"):
            # Fetch channel profile + latest VOD so we can still save profile & offer latest VOD
            ch_map = await get_channels_status([id_val])
            ch_info = ch_map.get(id_val)
            if ch_info:
                upsert_channel(
                    login=id_val,
                    display_name=ch_info.get("display_name"),
                    avatar=ch_info.get("avatar"),
                    touch_visited=True,
                )
            display = (ch_info or {}).get("display_name") or meta.get("channel") or id_val
            latest_vod = (ch_info or {}).get("latest_vod")
            return JSONResponse(
                status_code=404,
                content={
                    "error": f"{display} no está en directo en este momento.",
                    "offline": True,
                    "channel": display,
                    "channel_login": id_val,
                    "latest_vod": latest_vod,
                },
            )
        archive_id = meta.get("archive_id")
        upsert_channel(
            login=meta.get("login") or id_val,
            display_name=meta.get("channel") or id_val,
            avatar=meta.get("avatar"),
            touch_visited=True,
        )
    else:
        token, sig, title, meta = await get_playback_token(
            id_val, is_live=False, return_meta=True
        )
        if meta.get("login"):
            upsert_channel(
                login=meta["login"],
                display_name=meta.get("channel") or meta["login"],
                avatar=meta.get("avatar"),
                touch_visited=True,
            )

    if not token or not sig:
        console.log(f"[red]Failed to get playback token for {url_type} {id_val}[/red]")
        return JSONResponse(
            status_code=404,
            content={
                "error": "No se pudo abrir este stream o VOD de Twitch (puede ser exclusivo para suscriptores o no estar disponible)."
            },
        )

    if url_type == "live":
        usher_url = (
            f"https://usher.ttvnw.net/api/channel/hls/{id_val}.m3u8"
            f"?player=twitchweb&token={urllib.parse.quote(token)}&sig={sig}"
            f"&allow_source=true&allow_audio_only=false&fast_bread=true"
        )
    else:
        usher_url = (
            f"https://usher.ttvnw.net/vod/{id_val}"
            f"?nauth={urllib.parse.quote(token)}&nauthsig={sig}"
            f"&allow_source=true&allow_audio_only=false&player=twitchweb"
        )

    console.log(f"[green]Successfully resolved {url_type} {id_val}[/green]")

    response_data = {
        "type": url_type,
        "m3u8_url": f"/proxy?url={urllib.parse.quote(usher_url, safe='')}",
        "raw_url": usher_url,
        "id_val": id_val,
        "start_time": start_time,
        "title": title,
        "meta": meta,
    }

    if url_type == "live" and archive_id:
        response_data["archive_id"] = str(archive_id)
        dvr_token, dvr_sig, _ = await get_playback_token(str(archive_id), is_live=False)
        if dvr_token and dvr_sig:
            dvr_usher_url = (
                f"https://usher.ttvnw.net/vod/{archive_id}"
                f"?nauth={urllib.parse.quote(dvr_token)}&nauthsig={dvr_sig}"
                f"&allow_source=true&allow_audio_only=false&player=twitchweb"
            )
            response_data["dvr_m3u8_url"] = (
                f"/proxy?url={urllib.parse.quote(dvr_usher_url, safe='')}"
            )

        # Attach any existing saved progress for this live stream's archive VOD
        history = load_history()
        saved_entry = history.get(str(archive_id))
        if isinstance(saved_entry, dict) and saved_entry.get("timestamp", 0) > 0:
            response_data["saved_progress"] = {
                "timestamp": saved_entry.get("timestamp", 0),
                "checkpoint": saved_entry.get("checkpoint"),
                "last_watched": saved_entry.get("last_watched", 0),
            }

    return response_data


@router.post("/api/history/{vod_id}")
async def update_history(vod_id: str, req: HistoryUpdate):
    def _apply(history: dict) -> dict:
        entry = history.pop(vod_id, {})
        if isinstance(entry, (int, float)):
            entry = {"timestamp": float(entry)}

        prev_ts = float(entry.get("timestamp") or 0.0)
        prev_dur = float(entry.get("duration") or 0.0)
        effective_dur = max(prev_dur, float(req.duration or 0.0))

        # Preserve an earlier unfinished stopping point ("checkpoint") when a user re-enters
        # an active live stream hours later at the live edge, so their prior spot isn't lost.
        if req.clear_checkpoint:
            entry.pop("checkpoint", None)
        elif (
            req.is_live_vod
            and prev_ts >= 60.0
            and (req.timestamp - prev_ts) > 300.0
            and (effective_dur <= 0 or prev_ts < effective_dur * 0.96)
            and (not entry.get("checkpoint") or (prev_dur > 0 and prev_ts < prev_dur * 0.96))
        ):
            entry["checkpoint"] = prev_ts
        elif entry.get("checkpoint") and abs(req.timestamp - float(entry["checkpoint"])) < 90.0:
            # User resumed near their checkpoint; no need to show duplicate checkpoint
            entry.pop("checkpoint", None)

        entry["timestamp"] = max(0.0, float(req.timestamp))
        entry["last_watched"] = time.time()
        if req.title:
            entry["title"] = req.title
        if req.type:
            entry["type"] = req.type
        if req.duration and req.duration > 0:
            # Never shrink known duration of an active/growing DVR VOD
            entry["duration"] = max(float(req.duration), float(entry.get("duration") or 0.0))
        if req.channel:
            entry["channel"] = req.channel
        if req.channel_login:
            entry["channel_login"] = req.channel_login.lower()
        if req.avatar:
            entry["avatar"] = req.avatar
        if req.game:
            entry["game"] = req.game
        if req.is_live_vod is not None:
            entry["is_live_vod"] = bool(req.is_live_vod)

        history[vod_id] = entry
        return entry

    saved_entry = mutate_history(_apply)
    return {"success": True, "entry": saved_entry}


@router.get("/api/history")
async def fetch_all_history():
    history = load_history()
    for k, v in history.items():
        if isinstance(v, (int, float)):
            history[k] = {
                "timestamp": float(v),
                "title": "Unknown",
                "type": "vod",
                "last_watched": 0,
            }
        elif "last_watched" not in history[k]:
            history[k]["last_watched"] = 0
    return history


@router.get("/api/history/{vod_id}")
async def fetch_history(vod_id: str):
    history = load_history()
    entry = history.get(vod_id, {})
    if isinstance(entry, (int, float)):
        return {"timestamp": float(entry)}
    return {
        "timestamp": entry.get("timestamp", 0),
        "checkpoint": entry.get("checkpoint"),
        "title": entry.get("title"),
        "duration": entry.get("duration"),
        "channel": entry.get("channel"),
        "channel_login": entry.get("channel_login"),
    }


@router.delete("/api/history/{vod_id}")
async def delete_history_item(vod_id: str):
    mutate_history(lambda h: h.pop(vod_id, None))
    return {"success": True}


@router.delete("/api/history")
async def clear_history():
    save_history({})
    console.log("[yellow]Watch history cleared[/yellow]")
    return {"success": True}


@router.get("/api/channels")
async def list_channels():
    channels = load_channels()
    if not channels:
        return {"channels": []}

    live_map = await get_channels_status(list(channels.keys()), strict=True)
    if live_map is None:
        fallback = [
            {
                "login": login,
                "display_name": saved.get("display_name") or login,
                "avatar": saved.get("avatar"),
                "pinned": bool(saved.get("pinned", False)),
                "last_visited": saved.get("last_visited", 0),
                "is_live": False,
                "stream": None,
                "latest_vod": None,
            }
            for login, saved in channels.items()
            if isinstance(saved, dict)
        ]
        fallback.sort(
            key=lambda c: (1 if c["pinned"] else 0, c.get("last_visited") or 0),
            reverse=True,
        )
        return {"channels": fallback, "degraded": True}

    vod_sync_updates: list[tuple[str, float, bool, str | None]] = []
    channel_meta_updates: dict[str, tuple[str | None, str | None]] = {}
    enriched = []

    for login, saved in channels.items():
        if not isinstance(saved, dict):
            continue
        live_info = live_map.get(login, {})
        new_disp = live_info.get("display_name")
        new_avatar = live_info.get("avatar")
        if (new_disp and saved.get("display_name") != new_disp) or (
            new_avatar and saved.get("avatar") != new_avatar
        ):
            channel_meta_updates[login] = (new_disp, new_avatar)

        stream_data = live_info.get("stream") or {}
        latest_vod = live_info.get("latest_vod") or {}
        for vod_id_cand, dur_cand, still_live in (
            (stream_data.get("archive_id"), stream_data.get("archive_length"), True),
            (
                latest_vod.get("id"),
                latest_vod.get("duration"),
                bool(
                    stream_data.get("archive_id")
                    and str(stream_data.get("archive_id")) == str(latest_vod.get("id"))
                ),
            ),
        ):
            if vod_id_cand and dur_cand:
                vod_sync_updates.append(
                    (str(vod_id_cand), float(dur_cand), still_live, new_avatar or saved.get("avatar"))
                )

        enriched.append({
            "login": login,
            "display_name": new_disp or saved.get("display_name") or login,
            "avatar": new_avatar or saved.get("avatar"),
            "pinned": bool(saved.get("pinned", False)),
            "last_visited": saved.get("last_visited", 0),
            "is_live": bool(live_info.get("is_live", False)),
            "stream": live_info.get("stream"),
            "latest_vod": live_info.get("latest_vod"),
        })

    if channel_meta_updates:
        def _sync_channels(curr_channels: dict) -> None:
            for login, (disp, av) in channel_meta_updates.items():
                if login in curr_channels and isinstance(curr_channels[login], dict):
                    if disp:
                        curr_channels[login]["display_name"] = disp
                    if av:
                        curr_channels[login]["avatar"] = av

        mutate_channels(_sync_channels)

    if vod_sync_updates:
        def _sync_history(curr_history: dict) -> None:
            for vod_key, dur_val, still_live, av_url in vod_sync_updates:
                h_entry = curr_history.get(vod_key)
                if isinstance(h_entry, dict):
                    if dur_val > float(h_entry.get("duration") or 0):
                        h_entry["duration"] = dur_val
                    if not still_live and h_entry.get("is_live_vod"):
                        h_entry["is_live_vod"] = False
                    if av_url and not h_entry.get("avatar"):
                        h_entry["avatar"] = av_url

        mutate_history(_sync_history)

    enriched.sort(
        key=lambda c: (
            1 if c["is_live"] else 0,
            1 if c["pinned"] else 0,
            c.get("last_visited") or 0,
        ),
        reverse=True,
    )
    return {"channels": enriched}


@router.post("/api/channels")
async def add_channel(req: ChannelAddRequest):
    login = _parse_channel_input(req.channel)
    if not login:
        return JSONResponse(
            status_code=400,
            content={"error": "Introduce un nombre de canal o URL de Twitch válida (ej. ibai)."},
        )

    live_map = await get_channels_status([login], strict=True)
    if live_map is None:
        return JSONResponse(
            status_code=502,
            content={"error": "No se pudo consultar Twitch en este momento. Intenta de nuevo en unos segundos."},
        )
    info = live_map.get(login)
    if not info:
        return JSONResponse(
            status_code=404,
            content={"error": f"No se encontró el canal '{login}' en Twitch."},
        )

    saved = upsert_channel(
        login=login,
        display_name=info.get("display_name") or login,
        avatar=info.get("avatar"),
        pinned=True,
        touch_visited=True,
    )
    return {
        "success": True,
        "channel": {
            "login": login,
            "display_name": (saved or {}).get("display_name") or login,
            "avatar": (saved or {}).get("avatar"),
            "pinned": True,
            "last_visited": (saved or {}).get("last_visited", time.time()),
            "is_live": info.get("is_live", False),
            "stream": info.get("stream"),
            "latest_vod": info.get("latest_vod"),
        },
    }


@router.patch("/api/channels/{login}")
async def patch_channel(login: str, req: ChannelPatchRequest):
    norm = (login or "").strip().lower()

    def _patch(channels: dict):
        if norm not in channels:
            return None
        if req.pinned is not None:
            channels[norm]["pinned"] = bool(req.pinned)
        return channels[norm]

    updated = mutate_channels(_patch)
    if updated is None:
        raise HTTPException(status_code=404, detail="Canal no encontrado")
    return {"success": True, "channel": updated}


@router.delete("/api/channels/{login}")
async def remove_channel(login: str):
    norm = (login or "").strip().lower()
    mutate_channels(lambda ch: ch.pop(norm, None))
    return {"success": True}


@router.get("/proxy")
async def proxy_request(url: str, request: Request):
    if not url:
        raise HTTPException(status_code=400, detail="Missing URL parameter")

    if not is_safe_proxy_url(url):
        console.log(f"[red]Blocked SSRF attempt to {url}[/red]")
        raise HTTPException(status_code=403, detail="Forbidden destination")

    parsed = urllib.parse.urlparse(url)
    path_lower = (parsed.path or "").lower()
    is_m3u8 = (
        path_lower.endswith(".m3u8")
        or "index-dvr" in path_lower
        or "usher.ttvnw.net" in (parsed.hostname or "").lower()
    )

    client = get_http_client()
    forward_headers = {}
    range_header = request.headers.get("range")
    if range_header:
        forward_headers["Range"] = range_header

    try:
        if is_m3u8:
            response = await client.get(url)
            if not is_safe_proxy_url(str(response.url)):
                raise HTTPException(status_code=403, detail="Forbidden redirect destination")
            response.raise_for_status()
            rewritten = rewrite_m3u8(response.text, str(response.url))
            return Response(
                content=rewritten,
                media_type="application/vnd.apple.mpegurl",
                headers={"Cache-Control": "no-store, no-cache, must-revalidate"},
            )
        else:
            req = client.build_request("GET", url, headers=forward_headers)
            upstream = await client.send(req, stream=True)
            if not is_safe_proxy_url(str(upstream.url)):
                await upstream.aclose()
                raise HTTPException(status_code=403, detail="Forbidden redirect destination")
            if upstream.status_code >= 400:
                await upstream.aclose()
                raise HTTPException(status_code=upstream.status_code, detail="Upstream error")

            content_type = upstream.headers.get("content-type", "video/MP2T")
            resp_headers = {"Cache-Control": "public, max-age=3600"}
            for hdr in ("content-length", "content-range", "accept-ranges"):
                if hdr in upstream.headers:
                    resp_headers[hdr] = upstream.headers[hdr]

            async def stream_generator():
                try:
                    async for chunk in upstream.aiter_bytes(chunk_size=65536):
                        yield chunk
                except (httpx.ReadError, httpx.RemoteProtocolError, httpx.StreamClosed):
                    pass
                finally:
                    await upstream.aclose()

            return StreamingResponse(
                stream_generator(),
                status_code=upstream.status_code,
                media_type=content_type,
                headers=resp_headers,
            )
    except HTTPException:
        raise
    except httpx.HTTPError as e:
        console.log(f"[red]HTTP error during proxy: {e}[/red]")
        raise HTTPException(status_code=502, detail="Bad Gateway")
    except Exception as e:
        console.log(f"[red]Proxy error: {e}[/red]")
        raise HTTPException(status_code=500, detail=str(e))
