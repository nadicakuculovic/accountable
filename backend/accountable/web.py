"""Serves the built frontend from `frontend/dist`, in Supabase mode (deployment.md,
"Serving the built frontend"). In local mode Vite serves it.

A path under /api goes to the API, and an unknown one is a 404 in JSON. A file in
`frontend/dist` is served as it is. Any other path gets `index.html`, so the app's own
addresses, such as /deals/12, work on refresh.
"""

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse

# backend/accountable/web.py, so the repo root is two folders up.
DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
API_PREFIX = "api"
# Vite puts the files with a hash in their names here, so a changed file gets a new name.
HASHED_FOLDER = "assets"
CACHE_FOR_A_YEAR = "public, max-age=31536000, immutable"
NEVER_CACHE = "no-cache"


def serve_frontend(app: FastAPI, dist: Path | None = None) -> None:
    """Add it after every API route: its path matches everything."""
    root = (dist or DIST).resolve()

    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str) -> FileResponse:
        if path == API_PREFIX or path.startswith(f"{API_PREFIX}/"):
            raise HTTPException(status_code=404, detail="Not Found")
        built = _built_file(root, path)
        if built is None:
            return FileResponse(root / "index.html", headers={"Cache-Control": NEVER_CACHE})
        return FileResponse(built, headers={"Cache-Control": _cache_control(path)})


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
