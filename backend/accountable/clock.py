"""The app's clock. Tests replace both functions, so call them as clock.today() and clock.now()."""

from datetime import UTC, date, datetime


def today() -> date:
    """The computer's local date."""
    return date.today()


def now() -> datetime:
    """The current time in UTC, without tzinfo, as it's stored."""
    return datetime.now(UTC).replace(tzinfo=None)
