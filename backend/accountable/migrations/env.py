"""Alembic's environment.

Online, it runs the migrations on the connection that `migrate.py` puts in
`config.attributes["connection"]`, inside the transaction `migrate.py` owns. Offline, it
renders them as SQL for the dialect in `sqlalchemy.url`, without connecting.
"""

from accountable.tables import metadata
from alembic import context


def run_online() -> None:
    context.configure(connection=context.config.attributes["connection"], target_metadata=metadata)
    with context.begin_transaction():
        context.run_migrations()


def run_offline() -> None:
    context.configure(
        url=context.config.get_main_option("sqlalchemy.url"),
        target_metadata=metadata,
        literal_binds=True,
    )
    with context.begin_transaction():
        context.run_migrations()


if context.is_offline_mode():
    run_offline()
else:
    run_online()
