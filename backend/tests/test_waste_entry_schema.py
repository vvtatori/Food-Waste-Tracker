from datetime import date

import pytest
from pydantic import ValidationError

from app.schemas import WasteEntryCreate


SAMPLE_ENTRY = {
    "food_name": "Bread",
    "category": "Bakery",
    "quantity": 2,
    "estimated_value_cents": 120,
    "reason": "Stale",
    "discarded_on": "2026-11-29",
}


def test_accepts_valid_waste_entry():
    entry = WasteEntryCreate(**SAMPLE_ENTRY)

    assert entry.estimated_value_cents == 120
    assert entry.discarded_on == date(2026, 11, 29)


@pytest.mark.parametrize(
    ("field", "invalid_value"),
    [("estimated_value_cents", -1), ("quantity", 0), ("food_name", "  ")],
)
def test_rejects_invalid_waste_entry(field, invalid_value):
    data = {**SAMPLE_ENTRY, field: invalid_value}

    with pytest.raises(ValidationError) as error:
        WasteEntryCreate(**data)

    assert error.value.errors()[0]["loc"] == (field,)
    