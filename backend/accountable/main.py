"""The FastAPI app: routers, error responses, and on start: run the migrations, then load the
sample data if the database is new.

uvicorn makes it with the factory: `uvicorn accountable.main:create_app --factory`. The
settings decide which routes exist, so they're read when the app is made, not on import.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from accountable import db, migrate, seed, web
from accountable.activities.router import router as activities_router
from accountable.auth.router import router as auth_router
from accountable.auth.router import stand_in_router
from accountable.auth.tokens import PERSON, checker_for
from accountable.contacts.router import router as contacts_router
from accountable.dashboard.router import router as dashboard_router
from accountable.deals.router import router as deals_router
from accountable.errors import Conflict, Invalid, NotFound
from accountable.organizations.router import router as organizations_router
from accountable.search.router import router as search_router
from accountable.settings import Settings, load_settings

# Every one of these answers only to a signed-in person (R7).
FEATURE_ROUTERS = (
    organizations_router,
    contacts_router,
    deals_router,
    activities_router,
    dashboard_router,
    search_router,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    engine = db.engine_for(app.state.settings)
    try:
        # One transaction, so a first start that fails partway leaves nothing behind.
        with migrate.upgraded(engine) as (conn, is_new):
            if is_new:
                seed.load_sample_data(conn)
        app.state.engine = engine
        yield
    finally:
        engine.dispose()


def create_app(settings: Settings | None = None) -> FastAPI:
    """The app for the settings given, or those in the environment."""
    settings = settings or load_settings()
    app = FastAPI(title="Accountable", lifespan=lifespan)
    app.state.settings = settings
    app.state.token_checker = checker_for(settings)
    _add_error_responses(app)

    @app.get("/api/health")
    def health() -> dict:
        return {"status": "ok"}

    app.include_router(auth_router)
    if settings.is_local:
        app.include_router(stand_in_router)
    for router in FEATURE_ROUTERS:
        app.include_router(router, dependencies=[PERSON])
    if not settings.is_local:
        # Last, since its path matches everything. In local mode Vite serves the frontend.
        web.serve_frontend(app)
    return app


def _add_error_responses(app: FastAPI) -> None:
    @app.exception_handler(NotFound)
    async def not_found(_request: Request, error: NotFound):
        return JSONResponse(status_code=404, content={"detail": str(error)})

    @app.exception_handler(Invalid)
    async def invalid(_request: Request, error: Invalid):
        return JSONResponse(
            status_code=422,
            content={
                "detail": [
                    {"loc": ["body", error.field], "msg": error.message, "type": "value_error"}
                ]
            },
        )

    @app.exception_handler(Conflict)
    async def conflict(_request: Request, error: Conflict):
        return JSONResponse(status_code=409, content={"detail": error.message})
