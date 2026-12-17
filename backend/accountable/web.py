"""Serves the built frontend from `frontend/dist`, in Supabase mode (deployment.md,
"Serving the built frontend"). In local mode Vite serves it.

A path under /api goes to the API, and an unknown one is a 404 in JSON. A file in
`frontend/dist` is served as it is. Any other path gets `index.html`, so the app's own
addresses, such as /deals/12, work on refresh.
"""

from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.routing import APIRoute
from starlette.routing import Match
from starlette.types import Scope

# backend/accountable/web.py, so the repo root is two folders up.
DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
API_PREFIX = "api"
# Vite puts the files with a hash in their names here, so a changed file gets a new name.
HASHED_FOLDER = "assets"
CACHE_FOR_A_YEAR = "public, max-age=31536000, immutable"
NEVER_CACHE = "no-cache"


def serve_frontend(app: FastAPI, dist: Path | None = None) -> None:
    """Add it after every API route: its path matches everything outside /api."""
    root = (dist or DIST).resolve()

    def frontend(path: str) -> FileResponse:
        built = _built_file(root, path)
        if built is None:
            return FileResponse(root / "index.html", headers={"Cache-Control": NEVER_CACHE})
        return FileResponse(built, headers={"Cache-Control": _cache_control(path)})

    app.router.add_api_route(
        "/{path:path}",
        frontend,
        methods=["GET"],
        include_in_schema=False,
        route_class_override=_OutsideTheApi,
    )


class _OutsideTheApi(APIRoute):
    """Never matches a path under /api, so an unknown one finds no route and gets the
    router's JSON 404 whatever its method, as in local mode. Were it matched here, a
    POST would get 405, since this route only takes GET."""

    def matches(self, scope: Scope) -> tuple[Match, Scope]:
        match, child_scope = super().matches(scope)
        if _is_api(child_scope.get("path_params", {}).get("path", "")):
            return Match.NONE, {}
        return match, child_scope


def _is_api(path: str) -> bool:
    return path == API_PREFIX or path.startswith(f"{API_PREFIX}/")


def _built_file(root: Path, path: str) -> Path | None:
    """The file at `path` in the build, never one outside it."""
    candidate = (root / path).resolve()
    if candidate.is_relative_to(root) and candidate.is_file():
        return candidate
    return None


def _cache_control(path: str) -> str:
    if path.startswith(f"{HASHED_FOLDER}/"):
        return CACHE_FOR_A_YEAR
    return NEVER_CACHE
