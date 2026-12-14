from accountable import db, seed, tables
from sqlalchemy import func, select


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
