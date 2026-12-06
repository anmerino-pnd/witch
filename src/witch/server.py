import asyncio
import os
import sys
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from rich.console import Console
from witch.api.routes import router
from witch.data.storage import DATA_DIR, HISTORY_FILE
from witch.services.twitch import close_http_client

console = Console()


def _silence_windows_proactor_reset() -> None:
    """Prevent benign WinError 10054/10053 tracebacks on Windows ProactorEventLoop.

    When the browser (hls.js) aborts an in-flight video segment request during
    seeking or quality switches, it sends a TCP RST. CPython's
    _ProactorBasePipeTransport._call_connection_lost calls sock.shutdown()
    without catching ConnectionResetError, printing noisy tracebacks and
    skipping socket cleanup.
    """
    if sys.platform != "win32":
        return

    from asyncio import proactor_events

    transport_cls = getattr(proactor_events, "_ProactorBasePipeTransport", None)
    if transport_cls is None or getattr(transport_cls, "_witch_patched", False):
        return

    orig_call_connection_lost = transport_cls._call_connection_lost

    def _safe_call_connection_lost(self, exc):
        try:
            orig_call_connection_lost(self, exc)
        except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError):
            sock = getattr(self, "_sock", None)
            if sock is not None:
                try:
                    sock.close()
                except OSError:
                    pass
                self._sock = None
            server = getattr(self, "_server", None)
            if server is not None:
                server._detach(self)
                self._server = None
            self._called_connection_lost = True

    transport_cls._call_connection_lost = _safe_call_connection_lost
    transport_cls._witch_patched = True


_silence_windows_proactor_reset()


@asynccontextmanager
async def lifespan(app: FastAPI):
    if sys.platform == "win32":
        loop = asyncio.get_running_loop()
        orig_handler = loop.get_exception_handler()

        def _win_exception_handler(loop: asyncio.AbstractEventLoop, context: dict) -> None:
            exc = context.get("exception")
            if isinstance(exc, (ConnectionResetError, ConnectionAbortedError, BrokenPipeError)):
                return
            if orig_handler is not None:
                orig_handler(loop, context)
            else:
                loop.default_exception_handler(context)

        loop.set_exception_handler(_win_exception_handler)

    os.makedirs(DATA_DIR, exist_ok=True)
    if not os.path.exists(HISTORY_FILE):
        with open(HISTORY_FILE, 'w', encoding='utf-8') as f:
            f.write("{}")
    yield
    await close_http_client()


app = FastAPI(title="Witch Server", lifespan=lifespan)


@app.middleware("http")
async def disable_static_html_js_css_cache(request, call_next):
    response = await call_next(request)
    path = request.url.path
    if path in ("/", "/index.html") or path.endswith((".js", ".css", ".html")):
        response.headers["Cache-Control"] = "no-cache"
    return response


# Include the API router
app.include_router(router)

# Mount static files for the frontend
static_dir = os.path.join(os.path.dirname(__file__), 'static')
app.mount("/", StaticFiles(directory=static_dir, html=True), name="static")


def run_server(port=8000):
    import uvicorn
    os.makedirs(DATA_DIR, exist_ok=True)
    if not os.path.exists(HISTORY_FILE):
        with open(HISTORY_FILE, 'w', encoding='utf-8') as f:
            f.write("{}")

    console.rule("[bold purple]Witch Server Starting[/bold purple]")
    console.log(f"[green]Starting server on http://localhost:{port}[/green]")
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")

