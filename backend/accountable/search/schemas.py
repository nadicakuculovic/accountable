from pydantic import BaseModel


class OrganizationMatch(BaseModel):
    id: int
    name: str
    industry: str | None


class ContactMatch(BaseModel):
    id: int
    name: str
    organization_name: str | None


class DealMatch(BaseModel):
    id: int
    name: str
    organization_name: str | None
    stage: str


class Group[T](BaseModel):
    """Up to five matches, and how many there are in all."""

    items: list[T]
    total: int


class SearchResults(BaseModel):
    organizations: Group[OrganizationMatch]
    contacts: Group[ContactMatch]
    deals: Group[DealMatch]
