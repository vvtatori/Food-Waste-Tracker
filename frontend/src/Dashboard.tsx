import { useEffect, useState } from "react";

type Summary = {
  total_cost_cents: number;
  total_items: number;
  by_category: Record<string, number>;
  by_week: Record<string, number>;
  by_month: Record<string, number>;
  top_foods: { food_name: string; quantity: number }[];
};

function euros(cents: number) {
  return `€${(cents / 100).toFixed(2)}`;
}

export default function Dashboard({ apiUrl }: { apiUrl: string }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch(`${apiUrl}/analytics/summary`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load analytics.");
        const result: Summary = await response.json();
        setSummary(result);
      })
      .catch(() => setError(true));
  }, [apiUrl]);

  if (error) return <p role="alert">Could not load waste totals.</p>;
  if (!summary) return <p>Loading waste totals…</p>;

  const breakdowns: [string, Record<string, number>][] = [
    ["Cost by category", summary.by_category],
    ["Cost by week (starting Monday)", summary.by_week],
    ["Cost by month", summary.by_month],
  ];

  return (
    <section aria-label="Waste dashboard">
      <h2>Waste dashboard</h2>
      <p>
        Total cost:{" "}
        <strong data-testid="total-cost">
          {euros(summary.total_cost_cents)}
        </strong>
      </p>
      <p>
        Total items:{" "}
        <strong data-testid="total-items">{summary.total_items}</strong>
      </p>
      {summary.total_items === 0 && <p>No waste recorded yet.</p>}
      {breakdowns.map(([label, values]) => (
        <section key={label}>
          <h3>{label}</h3>
          <ul>
            {Object.entries(values).map(([name, cents]) => (
              <li key={name}>
                {name}: {euros(cents)}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <h3>Most wasted foods</h3>
      <ul>
        {summary.top_foods.map((food) => (
          <li key={food.food_name}>
            {food.food_name}: {food.quantity}
          </li>
        ))}
      </ul>
    </section>
  );
}
