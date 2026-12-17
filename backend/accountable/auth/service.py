"""Saving the people who make changes in users, so the records they change can show their names."""

from fastapi import Depends
from sqlalchemy import Connection
from sqlalchemy.dialects import postgresql, sqlite

from accountable import clock
from accountable.auth.tokens import PERSON, Person
from accountable.db import TRANSACTION
from accountable.tables import users

# Both dialects have insert ... on_conflict_do_update with the same arguments.
_INSERTS = {"sqlite": sqlite.insert, "postgresql": postgresql.insert}
# A display name can be longer than the column, and a change shouldn't fail for it.
NAME_LENGTH = 320


def remember(conn: Connection, person: Person) -> None:
    """Adds the person, or saves their name and email if either has changed. It's one
    statement, so the same new person's first two requests at once can't both insert them."""
    now = clock.now()
    statement = _INSERTS[conn.dialect.name](users).values(
        id=person.id,
        name=person.name[:NAME_LENGTH],
        email=person.email,
        created_at=now,
        updated_at=now,
    )
    new = statement.excluded
    conn.execute(
        statement.on_conflict_do_update(
            index_elements=[users.c.id],
            set_={"name": new.name, "email": new.email, "updated_at": now},
            where=users.c.name.is_distinct_from(new.name)
            | users.c.email.is_distinct_from(new.email),
        )
    )


def _changer_id(person: Person = PERSON, conn: Connection = TRANSACTION) -> str:
    remember(conn, person)
    return person.id


# The id of the person making a change, saved in users within the request's transaction.
CHANGER = Depends(_changer_id)
