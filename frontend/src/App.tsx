import { useEffect, useState } from "react";
import type { FormEvent } from "react";

type WasteEntry = {
  id: number;
  food_name: string;
  category: string;
  quantity: number;
  estimated_value_cents: number;
  reason: string;
  discarded_on: string;
};

const apiUrl = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";
const entriesUrl = `${apiUrl}/entries`;

export default function App() {
  const [entries, setEntries] = useState<WasteEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Fetch the saved rows when the page loads or refreshes.
  useEffect(() => {
    fetch(entriesUrl)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load entries.");
        const savedEntries: WasteEntry[] = await response.json();
        setEntries(savedEntries);
      })
      .catch(() =>
        setError("Could not load entries. Check that the API is running."),
      )
      .finally(() => setLoading(false));
  }, []);

  async function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);

    // The form accepts euros, but the API stores the total in cents.
    const entry = {
      food_name: String(values.get("food_name")).trim(),
      category: String(values.get("category")).trim(),
      quantity: Number(values.get("quantity")),
      estimated_value_cents: Math.round(Number(values.get("cost")) * 100),
      reason: String(values.get("reason")).trim(),
      discarded_on: String(values.get("discarded_on")),
    };

    setSaving(true);
    setError("");
    try {
      const response = await fetch(entriesUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry),
      });
      if (response.status === 422) {
        setError(
          "Check that all fields are filled, the cost is positive, and the date is not in the future.",
        );
        return;
      }
      if (!response.ok) throw new Error("Could not save entry.");

      // Show the saved entry, including the ID returned by PostgreSQL.
      const savedEntry: WasteEntry = await response.json();
      setEntries((current) => [savedEntry, ...current]);
      form.reset();
    } catch {
      setError(
        "Could not save the entry. Check that the API is running and try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main>
      <h1>Food Waste Tracker</h1>
      <form onSubmit={saveEntry}>
        <p>
          <label>
            Food name <input name="food_name" maxLength={100} required />
          </label>
        </p>
        <p>
          <label>
            Category <input name="category" maxLength={50} required />
          </label>
        </p>
        <p>
          <label>
            Quantity{" "}
            <input name="quantity" type="number" min="1" step="1" required />
          </label>
        </p>
        <p>
          <label>
            Total cost (€){" "}
            <input name="cost" type="number" min="0.01" step="0.01" required />
          </label>
        </p>
        <p>
          <label>
            Reason <input name="reason" maxLength={200} required />
          </label>
        </p>
        <p>
          <label>
            Disposal date <input name="discarded_on" type="date" required />
          </label>
        </p>
        <button disabled={saving || loading}>
          {saving ? "Saving…" : "Save entry"}
        </button>
      </form>

      {error && <p role="alert">{error}</p>}
      <h2>Saved entries</h2>
      {loading && <p>Loading entries…</p>}
      {!loading && !error && entries.length === 0 && <p>No entries yet.</p>}
      <ul>
        {entries.map((entry) => (
          <li key={entry.id}>
            {entry.food_name} ({entry.category}) · {entry.quantity} items · €
            {(entry.estimated_value_cents / 100).toFixed(2)}
            {" · "}
            {entry.discarded_on} · {entry.reason}
          </li>
        ))}
      </ul>
    </main>
  );
}
