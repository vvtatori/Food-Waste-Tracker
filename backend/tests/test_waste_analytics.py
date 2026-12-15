from datetime import date

from waste_analytics import summariseWaste


def test_calculates_totals_and_breakdowns():
    entries = [
        {"food_name": "Bread", 
         "category": "Bakery", 
         "quantity": 2,
         "estimated_value_cents": 120, 
         "discarded_on": date(2026, 11, 29)
        },
        {"food_name": "Apples", 
         "category": "Produce", 
         "quantity": 1,
         "estimated_value_cents": 230, 
         "discarded_on": date(2026, 11, 30)
        },
        {"food_name": "bread", 
         "category": "bakery", 
         "quantity": 3,
         "estimated_value_cents": 150, 
         "discarded_on": date(2026, 12, 1)
        },
    ]

    result = summariseWaste(entries)

    assert result["total_cost_cents"] == 500
    assert result["total_items"] == 6
    assert result["by_category"] == {"bakery": 270, "produce": 230}
    assert result["by_week"] == {"2026-11-23": 120, "2026-11-30": 380}
    assert result["by_month"] == {"2026-11": 350, "2026-12": 150}
    assert result["top_foods"] == [
        {"food_name": "bread", "quantity": 5},
        {"food_name": "apples", "quantity": 1},
    ]


def test_empty_entries_return_zero_totals():
    assert summariseWaste([]) == {
        "total_cost_cents": 0,
        "total_items": 0,
        "by_category": {},
        "by_week": {},
        "by_month": {},
        "top_foods": [],
    }
