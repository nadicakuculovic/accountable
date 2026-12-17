from fastapi import APIRouter, Response
from sqlalchemy import Connection

from accountable.activities import service
from accountable.activities.schemas import Activity, ActivityIn, ActivityUpdate
from accountable.auth.service import CHANGER
from accountable.db import TRANSACTION
from accountable.listing import Page

router = APIRouter(prefix="/api/activities", tags=["activities"])


@router.get("", response_model=Page[Activity])
def list_activities(
    contact_id: int | None = None,
    deal_id: int | None = None,
    page: int = 1,
    conn: Connection = TRANSACTION,
):
    return service.timeline(conn, contact_id=contact_id, deal_id=deal_id, page=page)


@router.post("", response_model=Activity, status_code=201)
def log_activity(body: ActivityIn, conn: Connection = TRANSACTION, person_id: str = CHANGER):
    return service.log(conn, body.model_dump(), person_id=person_id)


@router.patch("/{activity_id}", response_model=Activity)
def update_activity(
    activity_id: int,
    body: ActivityUpdate,
    conn: Connection = TRANSACTION,
    person_id: str = CHANGER,
):
    return service.update_(
        conn, activity_id, body.model_dump(exclude_unset=True), person_id=person_id
    )


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Connection = TRANSACTION):
    service.delete_(conn, activity_id)
    return Response(status_code=204)
