"""The FastAPI app: routers, error responses, and on start: create tables, seed a new database file."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from accountable import db, seed, tables
from accountable.activities.router import router as activities_router
from accountable.contacts.router import router as contacts_router
from accountable.dashboard.router import router as dashboard_router
from accountable.deals.router import router as deals_router
from accountable.errors import Conflict, Invalid, NotFound
from accountable.organizations.router import router as organizations_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    path = db.db_path()
    is_new = not path.exists() or path.stat().st_size == 0
    engine = db.make_engine(path)
    tables.metadata.create_all(engine)
    if is_new:
        seed.reset_and_seed(engine)
    app.state.engine = engine
    yield
    engine.dispose()


def create_app() -> FastAPI:
    app = FastAPI(title="Accountable", lifespan=lifespan)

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

    @app.get("/api/health")
    def health() -> dict:
        return {"status": "ok"}

    for router in (
        organizations_router,
        contacts_router,
        deals_router,
        activities_router,
        dashboard_router,
    ):
        app.include_router(router)

    return app


app = create_app()
