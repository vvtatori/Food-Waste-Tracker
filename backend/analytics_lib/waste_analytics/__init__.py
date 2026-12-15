from datetime import timedelta

def summariseWaste(entries):
    totalCostCents = 0
    totalItems = 0
    byCategory = {}
    byWeek = {}
    byMonth = {}
    foodCounts = {}

    for entry in entries:
        cost = entry["estimated_value_cents"]
        quantity = entry["quantity"]
        discardedOn = entry["discarded_on"]
        category = entry["category"].strip().casefold()
        food = entry["food_name"].strip().casefold()

        # Cost is the total for this entry, not the price of one item.
        totalCostCents += cost
        totalItems += quantity

        # Group each date under the Monday of its week and its calendar month.
        week = (discardedOn - timedelta(days=discardedOn.weekday())).isoformat()
        month = discardedOn.strftime("%Y-%m")
        byCategory[category] = byCategory.get(category, 0) + cost
        byWeek[week] = byWeek.get(week, 0) + cost
        byMonth[month] = byMonth.get(month, 0) + cost
        foodCounts[food] = foodCounts.get(food, 0) + quantity

    # Rank foods by quantity; break ties alphabetically.
    rankedFoods = sorted(foodCounts, key=lambda food: (-foodCounts[food], food))
    return {
        "total_cost_cents": totalCostCents,
        "total_items": totalItems,
        "by_category": dict(sorted(byCategory.items())),
        "by_week": dict(sorted(byWeek.items())),
        "by_month": dict(sorted(byMonth.items())),
        "top_foods": [{"food_name": food, "quantity": foodCounts[food]} for food in rankedFoods],
    }
