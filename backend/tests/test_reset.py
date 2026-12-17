from accountable import db, seed, tables
from accountable.settings import MODE_VARIABLE, SUPABASE, SUPABASE_SETTINGS
from conftest import NOW
from sqlalchemy import func, insert, select


def test_reset_while_another_connection_holds_the_file(db_file, engine, client, make):
    seed.reset_and_seed(engine)
    added = make.org(name="Added before the reset")
    assert client.get(f"/api/organizations/{added['id']}").status_code == 200

    # Another engine, as `npm run seed` uses, while the app's engine and an open connection hold the file.
    holder = engine.connect()
    holder.execute(select(func.count()).select_from(tables.organizations)).scalar()
    other = db.make_engine(db_file)
    counts = seed.reset_and_seed(other)
    other.dispose()
    holder.close()

    assert counts == {"organizations": 20, "contacts": 60, "deals": 80, "activities": 250}
    assert client.get(f"/api/organizations/{added['id']}").status_code == 404
    names = [
        o["name"]
        for o in client.get("/api/organizations", params={"page_size": 100}).json()["items"]
    ]
    assert "Added before the reset" not in names
    assert len(names) == 20


def test_the_reset_empties_users_and_adds_the_sample_data_person_back(engine):
    with engine.begin() as conn:
        conn.execute(
            insert(tables.users).values(
                id="someone", name="Someone", created_at=NOW, updated_at=NOW
            )
        )
    seed.reset_and_seed(engine)
    with engine.connect() as conn:
        people = conn.execute(select(tables.users.c.id, tables.users.c.name)).all()
    assert people == [(seed.SAMPLE_DATA_PERSON_ID, seed.SAMPLE_DATA_PERSON_NAME)]


def test_the_seed_resets_only_the_local_file_whatever_the_supabase_settings(
    db_file, monkeypatch, capsys
):
    for name in SUPABASE_SETTINGS:
        monkeypatch.setenv(name, "made-up")
    monkeypatch.setenv(MODE_VARIABLE, SUPABASE)
    seed.main()
    assert "20 organizations" in capsys.readouterr().out
    engine = db.make_engine(db_file)
    with engine.connect() as conn:
        count = conn.execute(select(func.count()).select_from(tables.organizations)).scalar()
    engine.dispose()
    assert count == 20
