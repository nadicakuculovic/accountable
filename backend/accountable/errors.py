"""Errors the services raise. main.py turns them into HTTP responses, so services never import FastAPI."""


class NotFound(Exception):
    """404: the record doesn't exist."""

    def __init__(self, what: str = "Record"):
        super().__init__(f"{what} not found")
        self.what = what


class Invalid(Exception):
    """422: one field is wrong. Sent in FastAPI's own shape so the form shows it under the field."""

    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field
        self.message = message


class Conflict(Exception):
    """409: the change isn't allowed, such as editing a stage-change entry."""

    def __init__(self, message: str):
        super().__init__(message)
        self.message = message
