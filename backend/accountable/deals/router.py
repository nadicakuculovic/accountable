from fastapi import APIRouter, Response
from sqlalchemy import Connection

from accountable.auth.service import CHANGER
from accountable.db import TRANSACTION
from accountable.deals import board, service
from accountable.deals.schemas import (
    Deal,
    DealChanged,
    DealDetail,
    DealIn,
    DealUpdate,
    Move,
    Pipeline,
)
from accountable.listing import Page

router = APIRouter(tags=["deals"])


@router.get("/api/deals", response_model=Page[Deal])
def list_deals(
    q: str = "",
    sort: str = "name",
    order: str = "asc",
    page: int = 1,
    page_size: int = 25,
    organization_id: int | None = None,
    contact_id: int | None = None,
    conn: Connection = TRANSACTION,
):
    return service.list_(
        conn,
        q=q,
        sort=sort,
        order=order,
        page=page,
        page_size=page_size,
        organization_id=organization_id,
        contact_id=contact_id,
    )


@router.post("/api/deals", response_model=DealChanged, status_code=201)
def create_deal(body: DealIn, conn: Connection = TRANSACTION, person_id: str = CHANGER):
    return service.create(conn, body.model_dump(), person_id=person_id)


@router.get("/api/deals/{deal_id}", response_model=DealDetail)
def get_deal(deal_id: int, conn: Connection = TRANSACTION):
    return service.get(conn, deal_id)


@router.patch("/api/deals/{deal_id}", response_model=DealChanged)
def update_deal(
    deal_id: int, body: DealUpdate, conn: Connection = TRANSACTION, person_id: str = CHANGER
):
    return service.update_(conn, deal_id, body.model_dump(exclude_unset=True), person_id=person_id)


@router.delete("/api/deals/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Connection = TRANSACTION):
    service.delete_(conn, deal_id)
    return Response(status_code=204)


@router.post("/api/deals/{deal_id}/move", response_model=DealChanged)
def move_deal(deal_id: int, body: Move, conn: Connection = TRANSACTION, person_id: str = CHANGER):
    return board.move(conn, deal_id, body.stage, body.before_deal_id, person_id=person_id)


@router.get("/api/pipeline", response_model=Pipeline)
def get_pipeline(conn: Connection = TRANSACTION):
    return board.pipeline(conn)
