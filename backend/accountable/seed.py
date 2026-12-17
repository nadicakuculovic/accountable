"""The sample data. Every reset gives the same records, with dates counted from today.

Every name is made up. Emails use the reserved .test domain and phone numbers the
fictional 555-01xx range, so none of them can belong to anyone. "Sample data migration"
added and last changed every record.

`uv run python -m accountable.seed` resets the local file, the one ACCOUNTABLE_DB_PATH
names, and only that: it never reads DATABASE_URL, so it can't touch Supabase.
"""

import random
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import Connection, Engine, delete, insert, select

from accountable import clock, db, migrate, stages, tables

# The same person migration 0002 adds.
SAMPLE_DATA_PERSON_ID = "00000000-0000-0000-0000-000000000000"
SAMPLE_DATA_PERSON_NAME = "Sample data migration"
BY_SAMPLE_DATA = {"created_by": SAMPLE_DATA_PERSON_ID, "updated_by": SAMPLE_DATA_PERSON_ID}

INDUSTRIES = [
    "Software",
    "Manufacturing",
    "Healthcare",
    "Retail",
    "Logistics",
    "Financial services",
    "Education",
    "Hospitality",
]

# name, industry, notes
ORGANIZATIONS = [
    ("Brightfold Analytics", "Software", "Long-time customer. Renewal each January."),
    ("Quillstone Systems", "Software", None),
    ("Northgale Software", "Software", None),
    (
        "Ironvale Fabrication",
        "Manufacturing",
        "Two plants. The second one is still on spreadsheets.",
    ),
    ("Ostrander Tool Works", "Manufacturing", None),
    ("Copperbend Plastics", "Manufacturing", None),
    ("Pinecrest Clinics", "Healthcare", "Eight clinics across the county."),
    ("Lumenwell Health", "Healthcare", None),
    ("Ashcombe Medical Group", "Healthcare", None),
    ("Marlow & Finch Retail", "Retail", None),
    ("Thistledown Outfitters", "Retail", "Busy season runs from October to December."),
    ("Greyhollow Grocers", "Retail", None),
    ("Kestrel Freight", "Logistics", None),
    ("Harrow & Pike Logistics", "Logistics", "Fleet of about 120 vehicles."),
    ("Orchard Lane Credit Union", "Financial services", None),
    ("Bellwether Mutual", "Financial services", None),
    ("Fernhill Academy", "Education", None),
    ("Larkspur College", "Education", "Buying decisions go through the board each term."),
    ("Saltmeadow Hotels", "Hospitality", None),
    ("Juniper Row Inns", "Hospitality", None),
]

PEOPLE = [
    "Maya Chen",
    "Priya Raman",
    "Grace Lindqvist",
    "Elena Duarte",
    "Tom Okafor",
    "Marcus Webb",
    "Daniel Reyes",
    "Hannah Brooks",
    "Samir Haddad",
    "Lucy Whitford",
    "Owen Gallagher",
    "Nadia Petrova",
    "Jonah Ellery",
    "Rosa Delgado",
    "Felix Navarro",
    "Imogen Hartley",
    "Kwame Asante",
    "Ingrid Solberg",
    "Theo Marchetti",
    "Aisha Karimi",
    "Ben Calloway",
    "Clara Visser",
    "Diego Paredes",
    "Freya Lund",
    "Hugo Brennan",
    "Iris Nakamura",
    "Jasper Quinn",
    "Leah Morrow",
    "Mateo Ibarra",
    "Nora Fitzwilliam",
    "Oscar Lindgren",
    "Paloma Ruiz",
    "Rafael Costa",
    "Sana Mirza",
    "Tobias Kern",
    "Uma Varghese",
    "Victor Ames",
    "Wren Holloway",
    "Yusuf Demir",
    "Zara Pemberton",
    "Alma Kowalski",
    "Bruno Ferreira",
    "Celine Moreau",
    "Dev Malhotra",
    "Esme Thornton",
    "Farah Siddiqui",
    "Gideon Price",
    "Hazel Ortega",
    "Ivan Sokolov",
    "June Adeyemi",
    "Kofi Mensah",
    "Lena Hoffmann",
    "Milo Prescott",
    "Noor Haddad",
    "Petra Novak",
    "Quentin Shaw",
    "Ruby Castellanos",
    "Stellan Berg",
    "Tessa Galloway",
    "Vera Lindholm",
]

JOB_TITLES = [
    "Operations Director",
    "Head of Finance",
    "IT Manager",
    "Procurement Lead",
    "Chief Operating Officer",
    "Office Manager",
    "Head of Sales",
    "Facilities Manager",
    "Practice Manager",
    "Store Operations Lead",
    "Fleet Manager",
    "Head of Digital",
    "Finance Controller",
    "General Manager",
    "Project Manager",
]

DEAL_NAMES = [
    "Patient portal add-on",
    "Warehouse scanner refresh",
    "Loyalty data audit",
    "Spring catalog analytics",
    "Campus Wi-Fi survey",
    "Guest feedback kiosks",
    "Data warehouse migration",
    "Shop floor sensors",
    "Front desk tablets",
    "Member onboarding app",
    "Tutoring scheduler",
    "Returns portal",
    "Route planning licenses",
    "Clinic intake kiosks",
    "Kitchen display pilot",
    "Point-of-sale upgrade",
    "Quality inspection software",
    "Fleet telematics rollout",
    "ERP integration",
    "Annual analytics renewal",
    "Security assessment",
    "Branch kiosk refresh",
    "Online store relaunch",
    "Payroll connector",
    "Event booking system",
    "Dock scheduling",
    "Learning portal",
    "Badge printers",
    "Inventory robotics study",
    "Staff rostering tool",
    "Customer survey platform",
    "Energy monitoring",
    "Mobile banking refresh",
    "Document scanning",
    "Lab results integration",
    "Gift card program",
    "Shipment tracking portal",
    "Exam scheduling",
    "Room service ordering",
    "Machine uptime dashboard",
    "Supplier portal",
    "Loan origination workflow",
    "Telehealth pilot",
    "Store traffic counters",
    "Cold chain sensors",
    "Alumni giving platform",
    "Housekeeping app",
    "Tool crib tracking",
    "Fraud alerts upgrade",
    "Appointment reminders",
    "Price label printers",
    "Yard management",
    "Library checkout kiosks",
    "Spa booking widget",
    "Predictive maintenance pilot",
    "Member statements redesign",
    "Pharmacy stock alerts",
    "Click and collect lockers",
    "Driver app rollout",
    "Student records cleanup",
    "Conference room displays",
    "CNC scheduling",
    "Branch queue system",
    "Ward tablets",
    "Seasonal staffing tool",
    "Customs paperwork automation",
    "Campus parking permits",
    "Minibar sensors",
    "Plant safety training",
    "Credit card rewards revamp",
    "Billing system migration",
    "Self-checkout pilot",
    "Pallet labeling",
    "Course feedback survey",
    "Wedding booking portal",
    "Assembly line cameras",
    "Mortgage document portal",
    "Referral tracking",
    "Shelf-edge displays",
    "Freight audit service",
]

NOTES = [
    "Renewal budget approved. Legal review next.",
    "The front desk team prefers the larger tablets.",
    "Prefers a phased rollout starting next quarter.",
    "Procurement needs two more quotes before sign-off.",
    "Our sponsor moves teams in January. Need a second contact.",
    "Asked about volume pricing for the second site.",
    "Security review passed with two small follow-ups.",
    "Budget is confirmed for this financial year.",
    "They are comparing us with one other supplier.",
    "Wants the contract to start on the first of the month.",
    "The pilot site had good feedback from the staff.",
    "Decision moved to the next board meeting.",
]

CALLS = [
    "Went through the rollout phases. Wants pricing for 120 vehicles.",
    "Asked for a retail case study before the board meets.",
    "Walked through the demo with the operations lead.",
    "Discussed the timeline. They want to go live before spring.",
    "Short check-in. No blockers on their side.",
    "Went over the support options and response times.",
    "Talked through the data migration plan.",
    "Agreed the scope for the first phase.",
    "Answered questions about training for new staff.",
    "Reviewed the draft contract terms together.",
]

EMAILS = [
    "Sent the answers to the security questionnaire.",
    "Sent the inspection software proposal.",
    "Shared the updated price sheet.",
    "Sent the draft order form for review.",
    "Sent the meeting notes and next steps.",
    "Sent two customer references, as asked.",
    "Shared the implementation timeline.",
    "Sent the revised quote with the volume discount.",
    "Introduced our support lead by email.",
    "Sent the product sheet for the finance team.",
]

FOLLOW_UPS = [
    "Send the revised quote",
    "Follow up on the security questionnaire",
    "Confirm the pilot start date",
    "Chase the signed order form",
    "Call about renewal terms",
    "Send the retail case study",
    "Demo for the finance team",
    "Check in after the site visit",
    "Book the kickoff meeting",
    "Ask for the procurement contact",
    "Send the training plan",
    "Confirm numbers for the second site",
    "Share the reference customer list",
    "Agree the go-live date",
    "Check the legal review is moving",
    "Send the summary of the call",
]

ACTIVITY_TOTAL = 250
# Follow-ups by when they're due: overdue, due soon (today to 6 days on), later, and done.
DUE_SOON_OFFSETS = [0, 0, 1, 2, 3, 4, 5, 6]
OVERDUE_OFFSETS = [1, 2, 3, 5, 6, 9, 12, 15]
LATER_OFFSETS = [8, 10, 13, 16, 20, 24, 29, 35, 41, 47]
DONE_OFFSETS = [2, 4, 8, 13, 19, 26]

# Days before today for each closed deal's close date.
WON_RECENT = [2, 7, 10, 17, 24]
WON_OLDER = [33, 41, 52, 60, 68, 79, 95, 110, 124, 140, 158, 173, 190, 215, 238, 262, 285, 300, 318]
LOST_RECENT = [4, 22]
LOST_OLDER = [45, 70, 98, 131, 167, 204, 236, 271, 305]
# Open deals by stage; the 5 late ones are spread across the stages.
OPEN_COUNTS = {"new": 12, "qualified": 11, "proposal": 9, "negotiation": 8}
LATE = {"new": 1, "qualified": 1, "proposal": 1, "negotiation": 2}
NO_CLOSE_DATE = {"new": 3, "qualified": 2}


@dataclass
class PlannedDeal:
    stage: str
    path: list[str]
    close_date: date | None
    created: datetime
    contact: dict
    value: int
    probability: int
    name: str = ""
    id: int = 0
    furthest: str = "new"
    steps: list[tuple[str, str, datetime]] = field(default_factory=list)


class Builder:
    def __init__(self, conn: Connection, today: date, now: datetime):
        self.conn = conn
        self.today = today
        self.now = now
        self.rng = random.Random(42)

    def at(self, day: date, hour: int, minute: int) -> datetime:
        """A local time on a day, stored as naive UTC, never later than now."""
        stamp = datetime.combine(day, time(hour, minute)).astimezone(UTC).replace(tzinfo=None)
        return min(stamp, (self.now - timedelta(minutes=5)).replace(microsecond=0))

    def business_time(self, day: date) -> datetime:
        return self.at(
            day, self.rng.randint(8, 16), self.rng.choice([0, 5, 10, 15, 20, 30, 40, 45, 50])
        )

    def days_ago(self, days: int) -> date:
        return self.today - timedelta(days=days)

    # Organizations and contacts

    def organizations(self) -> list[dict]:
        orgs = []
        for name, industry, notes in ORGANIZATIONS:
            slug = name.lower().replace("&", "and").replace(" ", "")
            created = self.at(self.days_ago(self.rng.randint(380, 700)), 9, 0)
            row = {
                "name": name,
                "website": f"www.{slug}.test",
                "industry": industry,
                "notes": notes,
                "created_at": created,
                "updated_at": created,
                **BY_SAMPLE_DATA,
            }
            row["id"] = self.conn.execute(
                insert(tables.organizations).values(**row).returning(tables.organizations.c.id)
            ).scalar_one()
            row["slug"] = slug
            orgs.append(row)
        return orgs

    def contacts(self, orgs: list[dict]) -> list[dict]:
        # 56 contacts spread over the organizations, 4 without one.
        org_for = [orgs[i % len(orgs)] for i in range(56)] + [None] * 4
        # A third at each status. The 4 without an organization are two leads and two qualified.
        with_org_statuses = ["customer"] * 20 + ["qualified"] * 18 + ["lead"] * 18
        self.rng.shuffle(with_org_statuses)
        statuses = with_org_statuses + ["lead", "lead", "qualified", "qualified"]
        contacts = []
        for index, (person, org, status) in enumerate(zip(PEOPLE, org_for, statuses, strict=True)):
            first, last = person.lower().split(" ", 1)
            domain = f"{org['slug']}.test" if org else "mail.test"
            created = self.at(self.days_ago(self.rng.randint(330, 600)), 10, 0)
            row = {
                "name": person,
                "email": f"{first}.{last.replace(' ', '')}@{domain}",
                "phone": f"+1 555 01{index:02d}" if index % 7 != 3 else None,
                "job_title": self.rng.choice(JOB_TITLES),
                "organization_id": org["id"] if org else None,
                "status": status,
                "created_at": created,
                "updated_at": created,
                **BY_SAMPLE_DATA,
            }
            row["id"] = self.conn.execute(
                insert(tables.contacts).values(**row).returning(tables.contacts.c.id)
            ).scalar_one()
            contacts.append(row)
        return contacts

    # Deals

    def value(self) -> int:
        return int(round(self.rng.triangular(2_000, 150_000, 22_000), -2))

    def won_path(self) -> list[str]:
        middle = ["qualified", "proposal", "negotiation"]
        if self.rng.random() < 0.3:
            middle.remove(self.rng.choice(middle[:2]))
        return ["new", *middle, "won"]

    def plan_deals(self, contacts: list[dict]) -> list[PlannedDeal]:
        customers = [c for c in contacts if c["status"] == "customer" and c["organization_id"]]
        with_org = [c for c in contacts if c["organization_id"]]
        planned: list[PlannedDeal] = []

        for days in WON_RECENT + WON_OLDER:
            close = self.days_ago(days)
            created = self.business_time(close - timedelta(days=self.rng.randint(25, 110)))
            planned.append(
                PlannedDeal(
                    "won",
                    self.won_path(),
                    close,
                    created,
                    self.rng.choice(customers),
                    self.value(),
                    100,
                )
            )

        for days in LOST_RECENT + LOST_OLDER:
            close = self.days_ago(days)
            created = self.business_time(close - timedelta(days=self.rng.randint(20, 90)))
            reached = stages.OPEN[: self.rng.randint(1, 4)]
            planned.append(
                PlannedDeal(
                    "lost",
                    [*reached, "lost"],
                    close,
                    created,
                    self.rng.choice(with_org),
                    self.value(),
                    0,
                )
            )

        for stage, count in OPEN_COUNTS.items():
            path = list(stages.OPEN[: stages.RANK[stage] + 1])
            for index in range(count):
                late = index < LATE[stage]
                close = (
                    self.days_ago(self.rng.randint(3, 20))
                    if late
                    else self.today + timedelta(days=self.rng.randint(30, 120))
                )
                created = self.business_time(
                    self.days_ago(self.rng.randint(25 if late else 5, 160))
                )
                planned.append(
                    PlannedDeal(
                        stage,
                        path,
                        close,
                        created,
                        self.rng.choice(with_org),
                        self.value(),
                        stages.USUAL_PROBABILITY[stage],
                    )
                )

        for stage, count in NO_CLOSE_DATE.items():
            path = list(stages.OPEN[: stages.RANK[stage] + 1])
            for _ in range(count):
                created = self.business_time(self.days_ago(self.rng.randint(2, 40)))
                planned.append(
                    PlannedDeal(
                        stage,
                        path,
                        None,
                        created,
                        self.rng.choice(with_org),
                        self.value(),
                        stages.USUAL_PROBABILITY[stage],
                    )
                )

        names = DEAL_NAMES[:]
        self.rng.shuffle(names)
        for deal, name in zip(planned, names, strict=True):
            deal.name = name
            # A probability set by hand on a few open deals.
            if deal.stage in stages.OPEN and self.rng.random() < 0.15:
                deal.probability = min(95, deal.probability + 10)
        return planned

    def stage_steps(self, deal: PlannedDeal) -> None:
        """The stage changes along the deal's path, spread from its creation to its close or to now."""
        closed_on = deal.close_date if deal.stage in stages.CLOSED else None
        end = self.at(closed_on, 15, 0) if closed_on is not None else self.now - timedelta(hours=3)
        end = max(end, deal.created + timedelta(hours=1))
        changes = list(zip(deal.path, deal.path[1:]))
        span = end - deal.created
        for index, (from_stage, to_stage) in enumerate(changes, start=1):
            moment = (
                deal.created + span * index / len(changes)
                if deal.stage in stages.CLOSED
                else deal.created + span * index / (len(changes) + 1)
            )
            deal.steps.append((from_stage, to_stage, moment.replace(microsecond=0)))
        for stage in deal.path:
            deal.furthest = stages.furthest(deal.furthest, stage)

    def deals(self, contacts: list[dict]) -> list[PlannedDeal]:
        planned = self.plan_deals(contacts)
        # Board order: soonest close date at the top of each column.
        positions: dict[str, int] = {}
        ordered = sorted(planned, key=lambda d: (d.stage, d.close_date or date.max, d.name))
        for deal in ordered:
            position = positions.get(deal.stage, 0)
            positions[deal.stage] = position + 1
            self.stage_steps(deal)
            updated = deal.steps[-1][2] if deal.steps else deal.created
            deal.id = self.conn.execute(
                insert(tables.deals)
                .values(
                    name=deal.name,
                    organization_id=deal.contact["organization_id"],
                    contact_id=deal.contact["id"],
                    stage=deal.stage,
                    value=deal.value,
                    probability=deal.probability,
                    close_date=deal.close_date,
                    position=position,
                    furthest_stage=deal.furthest,
                    created_at=deal.created,
                    updated_at=updated,
                    **BY_SAMPLE_DATA,
                )
                .returning(tables.deals.c.id)
            ).scalar_one()
        return ordered

    # Activities

    def stage_changes(self, deals: list[PlannedDeal]) -> int:
        rows = [
            {
                "type": "stage_change",
                "description": stages.moved_text(from_stage, to_stage),
                "occurred_at": moment,
                "logged_on": "deal",
                "contact_id": deal.contact["id"],
                "deal_id": deal.id,
                "follow_up_date": None,
                "done": False,
                "from_stage": from_stage,
                "to_stage": to_stage,
                "created_at": moment,
                "updated_at": moment,
                **BY_SAMPLE_DATA,
            }
            for deal in deals
            for from_stage, to_stage, moment in deal.steps
        ]
        self.conn.execute(insert(tables.activities), rows)
        return len(rows)

    def activity_row(
        self,
        deal: PlannedDeal | None,
        contact: dict,
        kind: str,
        description: str,
        occurred: datetime,
        follow_up: date | None = None,
        done: bool = False,
    ) -> dict:
        logged_on_deal = deal is not None and self.rng.random() < 0.6
        tie = deal if (logged_on_deal or self.rng.random() < 0.5) else None
        return {
            "type": kind,
            "description": description,
            "occurred_at": occurred,
            "logged_on": "deal" if logged_on_deal else "contact",
            "contact_id": contact["id"],
            "deal_id": tie.id if tie else None,
            "follow_up_date": follow_up,
            "done": done,
            "from_stage": None,
            "to_stage": None,
            "created_at": occurred,
            "updated_at": occurred,
            **BY_SAMPLE_DATA,
        }

    def other_activities(self, deals: list[PlannedDeal], contacts: list[dict], count: int) -> None:
        open_deals = [d for d in deals if d.stage in stages.OPEN]
        rows = []

        def follow_up(due: date, done: bool = False) -> None:
            occurred_day = min(
                due - timedelta(days=self.rng.randint(1, 9)), self.days_ago(self.rng.randint(0, 8))
            )
            deal = self.rng.choice(
                [d for d in open_deals if d.created.date() < occurred_day] or open_deals
            )
            occurred = max(self.business_time(occurred_day), deal.created + timedelta(hours=2))
            text = FOLLOW_UPS[len(rows) % len(FOLLOW_UPS)]
            rows.append(
                self.activity_row(
                    deal,
                    deal.contact,
                    self.rng.choice(["note", "call", "email"]),
                    text,
                    occurred,
                    due,
                    done,
                )
            )

        for days in OVERDUE_OFFSETS:
            follow_up(self.days_ago(days))
        for days in DUE_SOON_OFFSETS:
            follow_up(self.today + timedelta(days=days))
        for days in LATER_OFFSETS:
            follow_up(self.today + timedelta(days=days))
        for days in DONE_OFFSETS:
            follow_up(self.days_ago(days), done=True)

        pools = {"note": NOTES, "call": CALLS, "email": EMAILS}
        while len(rows) < count:
            kind = self.rng.choice(["note", "call", "call", "email", "email"])
            text = self.rng.choice(pools[kind])
            # Most activity is recent, so the dashboard looks alive.
            days = int(self.rng.triangular(0, 150, 3))
            day = self.days_ago(days)
            candidates = [
                d
                for d in deals
                if d.created.date() <= day
                and (d.close_date is None or d.stage in stages.OPEN or d.close_date >= day)
            ]
            if candidates and self.rng.random() < 0.8:
                deal = self.rng.choice(candidates)
                rows.append(
                    self.activity_row(
                        deal,
                        deal.contact,
                        kind,
                        text,
                        max(self.business_time(day), deal.created + timedelta(hours=2)),
                    )
                )
            else:
                contact = self.rng.choice(contacts)
                rows.append(self.activity_row(None, contact, kind, text, self.business_time(day)))
        self.conn.execute(insert(tables.activities), rows)

    def build(self) -> dict:
        orgs = self.organizations()
        contacts = self.contacts(orgs)
        deals = self.deals(contacts)
        stage_change_count = self.stage_changes(deals)
        self.other_activities(deals, contacts, ACTIVITY_TOTAL - stage_change_count)
        return {
            "organizations": len(orgs),
            "contacts": len(contacts),
            "deals": len(deals),
            "activities": ACTIVITY_TOTAL,
        }


def clear(conn: Connection) -> None:
    """Empties every table, `users` included."""
    for table in reversed(tables.metadata.sorted_tables):
        conn.execute(delete(table))


def add_sample_data_person(conn: Connection) -> None:
    """Adds "Sample data migration" to `users`, if it isn't there yet."""
    found = conn.execute(
        select(tables.users.c.id).where(tables.users.c.id == SAMPLE_DATA_PERSON_ID)
    ).first()
    if found is None:
        now = clock.now()
        conn.execute(
            insert(tables.users).values(
                id=SAMPLE_DATA_PERSON_ID,
                name=SAMPLE_DATA_PERSON_NAME,
                created_at=now,
                updated_at=now,
            )
        )


def load_sample_data(conn: Connection) -> dict:
    """Inserts the sample data into a database whose tables are up to date. Gives the counts."""
    add_sample_data_person(conn)
    return Builder(conn, clock.today(), clock.now()).build()


def reset_and_seed(engine: Engine) -> dict:
    """Brings the file up to date with the migrations, empties every table and loads the
    sample data, in one transaction. The file stays in place, so this works while the app
    has it open."""
    with migrate.upgraded(engine) as (conn, _was_new):
        clear(conn)
        return load_sample_data(conn)


def main() -> None:
    # Local mode only: the local file, whatever DATABASE_URL says.
    path = db.db_path()
    engine = db.make_engine(path)
    counts = reset_and_seed(engine)
    engine.dispose()
    print(
        f"Reset {path} to the sample data: {counts['organizations']} organizations, "
        f"{counts['contacts']} contacts, {counts['deals']} deals and {counts['activities']} activities. "
        "Refresh the browser to see it."
    )


if __name__ == "__main__":
    main()
