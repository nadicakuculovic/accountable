from fastapi import APIRouter, Response
from sqlalchemy import Connection

from accountable.auth.service import CHANGER
from accountable.contacts import service
from accountable.contacts.schemas import Contact, ContactDetail, ContactIn, ContactUpdate
from accountable.db import TRANSACTION
from accountable.listing import Page

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


@router.get("", response_model=Page[Contact])
def list_contacts(
    q: str = "",
    sort: str = "name",
    order: str = "asc",
    page: int = 1,
    page_size: int = 25,
    status: str | None = None,
    organization_id: int | None = None,
    conn: Connection = TRANSACTION,
):
    return service.list_(
        conn,
        q=q,
        sort=sort,
        order=order,
        page=page,
        page_size=page_size,
        status=status,
        organization_id=organization_id,
    )


@router.post("", response_model=ContactDetail, status_code=201)
def create_contact(body: ContactIn, conn: Connection = TRANSACTION, person_id: str = CHANGER):
    return service.create(conn, body.model_dump(), person_id=person_id)


@router.get("/{contact_id}", response_model=ContactDetail)
def get_contact(contact_id: int, conn: Connection = TRANSACTION):
    return service.get_detail(conn, contact_id)


@router.patch("/{contact_id}", response_model=ContactDetail)
def update_contact(
    contact_id: int, body: ContactUpdate, conn: Connection = TRANSACTION, person_id: str = CHANGER
):
    return service.update_(
        conn, contact_id, body.model_dump(exclude_unset=True), person_id=person_id
    )


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Connection = TRANSACTION):
    service.delete_(conn, contact_id)
    return Response(status_code=204)
