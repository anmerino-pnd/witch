import asyncio
import json
import re
import httpx
from rich.console import Console

console = Console()
CLIENT_ID = "kimne78kx3ncx6brgo4mv6wki5h1ko"
GQL_URL = "https://gql.twitch.tv/gql"
_LOGIN_RE = re.compile(r"^[a-z0-9_]{3,25}$")

_http_client: httpx.AsyncClient | None = None
_http_client_loop: asyncio.AbstractEventLoop | None = None


def get_http_client() -> httpx.AsyncClient:
    global _http_client, _http_client_loop
    current_loop = asyncio.get_running_loop()
    if (
        _http_client is None
        or _http_client.is_closed
        or _http_client_loop is not current_loop
    ):
        _http_client = httpx.AsyncClient(
            timeout=httpx.Timeout(15.0, connect=5.0),
            limits=httpx.Limits(max_keepalive_connections=25, max_connections=60),
            follow_redirects=True,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"},
        )
        _http_client_loop = current_loop
    return _http_client


async def close_http_client() -> None:
    global _http_client
    if _http_client is not None and not _http_client.is_closed:
        await _http_client.aclose()
        _http_client = None


async def check_live_status(channel: str):
    clean_login = (channel or "").strip().lower()
    if not _LOGIN_RE.match(clean_login):
        return "offline", None

    headers = {
        "Client-ID": CLIENT_ID,
        "Content-Type": "application/json",
    }
    payload = {
        "query": f'query{{user(login:{json.dumps(clean_login)}){{stream{{id archiveVideo{{id lengthSeconds}}}}}}}}'
    }
    client = get_http_client()
    try:
        response = await client.post(GQL_URL, json=payload, headers=headers)
        response.raise_for_status()
        data = response.json()
        if data.get("errors") and not data.get("data"):
            console.log(f"[red]Twitch GQL error in check_live_status: {data['errors']}[/red]")
            return "error", None
        user_data = (data.get("data") or {}).get("user")
        if user_data and user_data.get("stream"):
            stream = user_data["stream"]
            archive_id = (stream.get("archiveVideo") or {}).get("id")
            return "live", archive_id
        return "offline", None
    except Exception as e:
        console.log(f"[red]Error checking live status: {e}[/red]")
        return "error", None


async def get_channels_status(logins: list[str], strict: bool = False) -> dict[str, dict] | None:
    clean_logins = []
    seen = set()
    for raw in logins:
        norm = (raw or "").strip().lower()
        if _LOGIN_RE.match(norm) and norm not in seen:
            seen.add(norm)
            clean_logins.append(norm)

    if not clean_logins:
        return {}

    headers = {
        "Client-ID": CLIENT_ID,
        "Content-Type": "application/json",
    }
    client = get_http_client()
    results: dict[str, dict] = {}

    try:
        for idx in range(0, len(clean_logins), 35):
            batch = clean_logins[idx : idx + 35]
            query = f"""query {{
              users(logins: {json.dumps(batch)}) {{
                login
                displayName
                profileImageURL(width: 70)
                stream {{
                  id
                  title
                  viewersCount
                  createdAt
                  game {{
                    name
                  }}
                  archiveVideo {{
                    id
                    lengthSeconds
                  }}
                }}
                videos(first: 1, type: ARCHIVE) {{
                  edges {{
                    node {{
                      id
                      title
                      lengthSeconds
                      createdAt
                    }}
                  }}
                }}
              }}
            }}"""
            response = await client.post(GQL_URL, json={"query": query}, headers=headers)
            response.raise_for_status()
            body = response.json()
            if body.get("errors") and not (body.get("data") or {}).get("users"):
                console.log(f"[red]Twitch GQL error in get_channels_status: {body['errors']}[/red]")
                if strict:
                    return None
                continue

            users = ((body.get("data") or {}).get("users")) or []
            for u in users:
                if not u or not u.get("login"):
                    continue
                login = u["login"].lower()
                stream = u.get("stream")
                archive = (stream.get("archiveVideo") or {}) if stream else {}
                edges = ((u.get("videos") or {}).get("edges")) or []
                latest_node = (edges[0].get("node") if edges and isinstance(edges[0], dict) else None)

                results[login] = {
                    "login": login,
                    "display_name": u.get("displayName") or login,
                    "avatar": u.get("profileImageURL"),
                    "is_live": bool(stream),
                    "stream": {
                        "id": stream.get("id"),
                        "title": stream.get("title"),
                        "viewers": stream.get("viewersCount"),
                        "started_at": stream.get("createdAt"),
                        "game": (stream.get("game") or {}).get("name"),
                        "archive_id": archive.get("id"),
                        "archive_length": archive.get("lengthSeconds"),
                    } if stream else None,
                    "latest_vod": {
                        "id": latest_node.get("id"),
                        "title": latest_node.get("title"),
                        "duration": latest_node.get("lengthSeconds"),
                        "created_at": latest_node.get("createdAt"),
                    } if latest_node and latest_node.get("id") else None,
                }
        return results
    except Exception as e:
        console.log(f"[red]Error fetching channels status: {e}[/red]")
        return None if strict else {}


async def get_playback_token(id_val: str, is_live: bool, return_meta: bool = False):
    headers = {
        "Client-ID": CLIENT_ID,
        "Content-Type": "application/json",
    }
    clean_login = id_val.strip().lower() if is_live else ""
    payload = {
        "operationName": "PlaybackAccessToken_Template",
        "query": """query PlaybackAccessToken_Template($login: String!, $isLive: Boolean!, $vodID: ID!, $isVod: Boolean!, $playerType: String!) {
          streamPlaybackAccessToken(channelName: $login, params: {platform: "web", playerBackend: "mediaplayer", playerType: $playerType}) @include(if: $isLive) {
            value
            signature
          }
          videoPlaybackAccessToken(id: $vodID, params: {platform: "web", playerBackend: "mediaplayer", playerType: $playerType}) @include(if: $isVod) {
            value
            signature
          }
          video(id: $vodID) @include(if: $isVod) {
            title
            lengthSeconds
            createdAt
            game {
              name
            }
            owner {
              login
              displayName
              profileImageURL(width: 70)
            }
          }
          user(login: $login) @include(if: $isLive) {
            login
            displayName
            profileImageURL(width: 70)
            stream {
              id
              title
              viewersCount
              createdAt
              game {
                name
              }
              archiveVideo {
                id
                lengthSeconds
              }
            }
          }
        }""",
        "variables": {
            "isLive": is_live,
            "login": clean_login,
            "isVod": not is_live,
            "vodID": "" if is_live else str(id_val).strip(),
            "playerType": "embed",
        },
    }

    client = get_http_client()
    try:
        response = await client.post(GQL_URL, json=payload, headers=headers)
        response.raise_for_status()
        body = response.json()
        if body.get("errors") and not body.get("data"):
            console.log(f"[red]Twitch GQL error in get_playback_token: {body['errors']}[/red]")
        data = body.get("data") or {}
        token_data = (
            data.get("streamPlaybackAccessToken")
            if is_live
            else data.get("videoPlaybackAccessToken")
        )
        if not token_data:
            return (None, None, None, {}) if return_meta else (None, None, None)

        title = None
        meta = {}
        if is_live and data.get("user"):
            user = data["user"]
            stream = user.get("stream") or {}
            archive = stream.get("archiveVideo") or {}
            title = stream.get("title")
            meta = {
                "channel": user.get("displayName") or user.get("login") or clean_login,
                "login": (user.get("login") or clean_login).lower(),
                "avatar": user.get("profileImageURL"),
                "game": (stream.get("game") or {}).get("name"),
                "viewers": stream.get("viewersCount"),
                "started_at": stream.get("createdAt"),
                "archive_id": archive.get("id"),
                "archive_length": archive.get("lengthSeconds"),
                "is_live": bool(user.get("stream")),
            }
        elif not is_live and data.get("video"):
            video = data["video"]
            owner = video.get("owner") or {}
            title = video.get("title")
            meta = {
                "channel": owner.get("displayName") or owner.get("login"),
                "login": (owner.get("login") or "").lower() or None,
                "avatar": owner.get("profileImageURL"),
                "game": (video.get("game") or {}).get("name"),
                "duration": video.get("lengthSeconds"),
                "created_at": video.get("createdAt"),
            }

        if return_meta:
            return token_data.get("value"), token_data.get("signature"), title, meta
        return token_data.get("value"), token_data.get("signature"), title
    except Exception as e:
        console.log(f"[red]Error fetching token: {e}[/red]")
        return (None, None, None, {}) if return_meta else (None, None, None)
