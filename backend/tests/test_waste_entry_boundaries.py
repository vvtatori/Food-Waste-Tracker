from datetime import date, timedelta

import pytest
from pydantic import ValidationError

from app.schemas import WasteEntryCreate

def makeEntry():
    return {
        "food_name": "Bread",
        "category": "Bakery",
        "quantity": 2,
        "estimated_value_cents": 1,
        "reason": "Stale",
        "discarded_on": date.today(),
    }

def test_rejects_zero_cost():
    entry = makeEntry()
    entry["estimated_value_cents"] = 0
    with pytest.raises(ValidationError, match="estimated_value_cents"):
        WasteEntryCreate(**entry)

def test_rejects_future_disposal_date():
    entry = makeEntry()
    entry["discarded_on"] = date.today() + timedelta(days=1)
    with pytest.raises(ValidationError, match="discarded_on"):
        WasteEntryCreate(**entry)

def test_accepts_one_cent_and_today():
    entry = WasteEntryCreate(**makeEntry())
    assert entry.estimated_value_cents == 1
    assert entry.discarded_on == date.today()
