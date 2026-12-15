from datetime import date

from pydantic import BaseModel, ConfigDict, Field, field_validator


class WasteEntryCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    food_name: str = Field(min_length=1, max_length=100)
    category: str = Field(min_length=1, max_length=50)
    quantity: int = Field(strict=True, gt=0)
    estimated_value_cents: int = Field(strict=True, gt=0)
    reason: str = Field(min_length=1, max_length=200)
    discarded_on: date

    @field_validator("discarded_on")
    @classmethod
    def checkDiscardedOn(cls, discardedOn: date) -> date:
        # Allow today's date but reject future disposal dates.
        if discardedOn > date.today():
            raise ValueError("Disposal date cannot be in the future")
        return discardedOn

    