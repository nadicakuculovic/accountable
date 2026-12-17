"""The local copy's backend: `uv run python -m accountable.local [--port 8001]`.

It sets local mode itself, since setting a variable inside an npm script doesn't work the
same way on Windows. Local mode uses the SQLite file and the stand-in sign-in, and never
touches Supabase.
"""

import argparse
import os

import uvicorn

from accountable.settings import LOCAL, MODE_VARIABLE

HOST = "127.0.0.1"
DEFAULT_PORT = 8000


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Runs the local copy's backend.")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    port = parser.parse_args(argv).port
    os.environ[MODE_VARIABLE] = LOCAL
    uvicorn.run("accountable.main:create_app", factory=True, host=HOST, port=port)


if __name__ == "__main__":
    main()
