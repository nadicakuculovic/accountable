from fastapi import APIRouter
from sqlalchemy import Connection

from accountable.dashboard import service
from accountable.dashboard.schemas import Dashboard
from accountable.db import TRANSACTION

router = APIRouter(tags=["dashboard"])


@router.get("/api/dashboard", response_model=Dashboard)
def get_dashboard(conn: Connection = TRANSACTION):
    return service.dashboard(conn)
