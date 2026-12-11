from datetime import date

from pydantic import BaseModel

from accountable.activities.schemas import Activity


class Kpis(BaseModel):
    revenue_won_this_month: int
    revenue_won_last_month: int
    deals_won_this_month: int
    deals_won_last_month: int
    open_value: int
    open_count: int
    expected_revenue: int


class Month(BaseModel):
    month: date  # the first day of the month
    revenue_won: int
    deals_won: int


class FunnelStage(BaseModel):
    stage: str
    value: int
    count: int


class OpenStage(BaseModel):
    stage: str
    value: int
    expected_revenue: int
    count: int


class FollowUps(BaseModel):
    overdue: list[Activity]
    due_soon: list[Activity]


class Dashboard(BaseModel):
    today: date
    kpis: Kpis
    monthly: list[Month]
    funnel: list[FunnelStage]
    open_by_stage: list[OpenStage]
    follow_ups: FollowUps
    recent_activity: list[Activity]
