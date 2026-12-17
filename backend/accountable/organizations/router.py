from fastapi import APIRouter, Response
from sqlalchemy import Connection

from accountable.auth.service import CHANGER
from accountable.db import TRANSACTION
from accountable.listing import Page
from accountable.organizations import service
from accountable.organizations.schemas import Organization, OrganizationIn, OrganizationUpdate

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


@router.get("", response_model=Page[Organization])
def list_organizations(
    q: str = "",
    sort: str = "name",
    order: str = "asc",
    page: int = 1,
    page_size: int = 25,
    conn: Connection = TRANSACTION,
):
    return service.list_(conn, q=q, sort=sort, order=order, page=page, page_size=page_size)


@router.get("/industries", response_model=list[str])
def list_industries(conn: Connection = TRANSACTION):
    return service.industries(conn)


@router.post("", response_model=Organization, status_code=201)
def create_organization(
    body: OrganizationIn, conn: Connection = TRANSACTION, person_id: str = CHANGER
):
    return service.create(conn, body.model_dump(), person_id=person_id)


@router.get("/{organization_id}", response_model=Organization)
def get_organization(organization_id: int, conn: Connection = TRANSACTION):
    return service.get(conn, organization_id)


@router.patch("/{organization_id}", response_model=Organization)
def update_organization(
    organization_id: int,
    body: OrganizationUpdate,
    conn: Connection = TRANSACTION,
    person_id: str = CHANGER,
):
    return service.update_(
        conn, organization_id, body.model_dump(exclude_unset=True), person_id=person_id
    )


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int, conn: Connection = TRANSACTION):
    service.delete_(conn, organization_id)
    return Response(status_code=204)
