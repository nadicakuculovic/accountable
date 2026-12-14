"""Pydantic field types shared by the schemas, with errors in plain words.

The factories return a validator, used as `Annotated[str, required_text(...)]`,
so the type checker sees the field's real type."""

from datetime import UTC, datetime
from typing import Annotated, Any, LiteralString

from email_validator import EmailNotValidError, validate_email
from pydantic import AfterValidator, BeforeValidator, PlainSerializer
from pydantic_core import PydanticCustomError


def _error(message: LiteralString, **context: str) -> PydanticCustomError:
    """The message is a template: pydantic fills its {placeholders} from the context."""
    return PydanticCustomError("value_error", message, context or None)


def _too_long(max_length: int) -> PydanticCustomError:
    return _error("Use {max_length} characters or fewer", max_length=f"{max_length:,}")


def required_text(max_length: int, empty_message: LiteralString) -> BeforeValidator:
    """Trimmed, and never empty."""

    def check(value: Any) -> str:
        if value is None:
            raise _error(empty_message)
        if not isinstance(value, str):
            raise _error("Enter text")
        value = value.strip()
        if not value:
            raise _error(empty_message)
        if len(value) > max_length:
            raise _too_long(max_length)
        return value

    return BeforeValidator(check)


def optional_text(max_length: int) -> BeforeValidator:
    """Trimmed. An empty value is stored as empty (None), not as a blank string."""

    def check(value: Any) -> str | None:
        if value is None:
            return None
        if not isinstance(value, str):
            raise _error("Enter text")
        value = value.strip()
        if not value:
            return None
        if len(value) > max_length:
            raise _too_long(max_length)
        return value

    return BeforeValidator(check)


def _check_email(value: Any) -> str | None:
    if value is None:
        return None
    if not isinstance(value, str):
        raise _error("Enter a valid email address")
    value = value.strip()
    if not value:
        return None
    if len(value) > 320:
        raise _error("Use 320 characters or fewer")
    try:
        validate_email(value, check_deliverability=False, test_environment=True)
    except EmailNotValidError:
        raise _error("Enter a valid email address") from None
    return value


OptionalEmail = Annotated[str | None, BeforeValidator(_check_email)]


def whole_number(low: int, high: int, message: LiteralString) -> BeforeValidator:
    def check(value: Any) -> int:
        if isinstance(value, bool):
            raise _error(message)
        if isinstance(value, float) and value.is_integer():
            value = int(value)
        if not isinstance(value, int) or not low <= value <= high:
            raise _error(message)
        return value

    return BeforeValidator(check)


def _to_utc_naive(value: datetime) -> datetime:
    """Times are stored in UTC without tzinfo. A time without a zone is read as UTC."""
    if value.tzinfo is not None:
        value = value.astimezone(UTC).replace(tzinfo=None)
    return value


def _as_utc(value: datetime) -> datetime:
    return value if value.tzinfo is not None else value.replace(tzinfo=UTC)


# For input: any ISO time, stored as naive UTC.
UtcTimeIn = Annotated[datetime, AfterValidator(_to_utc_naive)]
# For output: a stored naive UTC time, sent with its Z.
UtcTimeOut = Annotated[
    datetime,
    PlainSerializer(
        lambda value: _as_utc(value).isoformat().replace("+00:00", "Z"), return_type=str
    ),
]

Name = Annotated[str, required_text(200, "Enter a name")]
