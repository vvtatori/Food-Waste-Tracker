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

function CostBars({
  rows,
  emptyText,
}: {
  rows: [string, number][];
  emptyText: string;
}) {
  const maxCost = Math.max(1, ...rows.map(([, amount]) => amount));

  if (rows.length === 0) return <p className="muted">{emptyText}</p>;

  return (
    <ul className="costBars">
      {rows.map(([label, amount]) => (
        <li key={label}>
          <div className="barCaption">
            <span>{label}</span>
            <strong>{euros(amount)}</strong>
          </div>
          <div className="barTrack" aria-hidden="true">
            <span style={{ width: `${(amount / maxCost) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function periodLabel(value: string, period: "week" | "month") {
  const isoDate = period === "month" ? `${value}-01` : value;
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IE", {
    timeZone: "UTC",
    month: "short",
    year: "numeric",
    ...(period === "week" ? { day: "numeric" } : {}),
  });
}

export default function Dashboard({
  apiUrl,
  version,
}: {
  apiUrl: string;
  version: number;
}) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState(false);
  const [period, setPeriod] = useState<"week" | "month">("week");
  const [retry, setRetry] = useState(0);

  // Fetch new totals without resetting the Week/Month control after each save.
  useEffect(() => {
    const controller = new AbortController();

    async function loadSummary() {
      try {
        const response = await fetch(`${apiUrl}/analytics/summary`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Could not load analytics.");
        const result: Summary = await response.json();
        if (!controller.signal.aborted) {
          setSummary(result);
          setError(false);
        }
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }

    void loadSummary();
    return () => controller.abort();
  }, [apiUrl, version, retry]);

  if (error) {
    return (
      <div className="panel">
        <p className="errorMessage" role="alert">
          Could not load waste totals.
        </p>
        <button type="button" onClick={() => setRetry((value) => value + 1)}>
          Retry dashboard
        </button>
      </div>
    );
  }
  if (!summary)
    return (
      <p className="panel" role="status">
        Loading waste totals…
      </p>
    );

  const categories = Object.entries(summary.by_category).sort(
    (a, b) => b[1] - a[1],
  );
  const periods: [string, number][] = Object.entries(
    period === "week" ? summary.by_week : summary.by_month,
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([date, amount]) => [periodLabel(date, period), amount]);

  return (
    <div className="dashboard" aria-label="Waste dashboard">
      <dl className="metricGrid" aria-live="polite">
        <div className="metricCard">
          <dt>Estimated loss</dt>
          <dd data-testid="total-cost">{euros(summary.total_cost_cents)}</dd>
          <dd className="muted">Across all saved entries</dd>
        </div>
        <div className="metricCard metricCardMint">
          <dt>Items discarded</dt>
          <dd data-testid="total-items">{summary.total_items}</dd>
          <dd className="muted">Across all saved entries</dd>
        </div>
      </dl>

      <div className="insightGrid">
        <section className="panel" aria-labelledby="category-title">
          <h2 id="category-title">Loss by category</h2>
          <CostBars
            rows={categories}
            emptyText="Category costs will appear after your first entry."
          />
        </section>

        <section className="panel" aria-labelledby="trend-title">
          <div className="chartHeader">
            <h2 id="trend-title">Waste cost over time</h2>
            <div className="switch" aria-label="Time period" role="group">
              <button
                type="button"
                aria-pressed={period === "week"}
                onClick={() => setPeriod("week")}
              >
                Week
              </button>
              <button
                type="button"
                aria-pressed={period === "month"}
                onClick={() => setPeriod("month")}
              >
                Month
              </button>
            </div>
          </div>
          <p className="muted">
            {period === "week"
              ? "Up to six recorded weeks, starting Monday."
              : "Up to six recorded months."}
          </p>
          <CostBars rows={periods} emptyText="No costs to chart yet." />
        </section>

        <section className="panel topFoods" aria-labelledby="top-foods-title">
          <h2 id="top-foods-title">Most wasted foods</h2>
          {summary.top_foods.length === 0 ? (
            <p className="muted">No waste recorded yet.</p>
          ) : (
            <ol>
              {summary.top_foods.slice(0, 5).map((food) => (
                <li key={food.food_name}>
                  <span>{food.food_name}</span>
                  <strong>
                    {food.quantity} {food.quantity === 1 ? "item" : "items"}
                  </strong>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
