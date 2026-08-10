import re

from django.core.exceptions import ValidationError

# Deliberately permissive: restaurants hire people with international numbers,
# and normalising formats is not worth rejecting a valid contact over. This
# checks the shape is plausible, not that the number is reachable.
_ALLOWED_CHARACTERS = re.compile(r"^\+?[0-9\s().-]+$")
_MIN_DIGITS = 7
_MAX_DIGITS = 15


def validate_phone_number(value: str) -> None:
    digits = re.sub(r"\D", "", value)

    if not _ALLOWED_CHARACTERS.match(value) or not _MIN_DIGITS <= len(digits) <= _MAX_DIGITS:
        raise ValidationError(
            "Enter a valid phone number, for example (306) 555-0142.",
            code="invalid_phone_number",
        )
