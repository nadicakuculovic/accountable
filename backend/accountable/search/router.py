from fastapi import APIRouter
from sqlalchemy import Connection

from accountable.db import TRANSACTION
from accountable.search import service
from accountable.search.schemas import SearchResults

router = APIRouter(prefix="/api/search", tags=["search"])


@router.get("", response_model=SearchResults)
def search(q: str = "", conn: Connection = TRANSACTION):
    return service.search(conn, q)
