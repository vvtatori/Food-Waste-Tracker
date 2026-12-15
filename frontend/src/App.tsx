import { useEffect, useState } from "react";
import type { SyntheticEvent } from "react";
import Dashboard from "./Dashboard";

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
  const [editingEntry, setEditingEntry] = useState<WasteEntry | null>(null);
  const [dashboardVersion, setDashboardVersion] = useState(0);

  // Read saved entries from the API when the page loads or refreshes.
  useEffect(() => {
    fetch(entriesUrl)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load entries.");
        const savedEntries: WasteEntry[] = await response.json();
        setEntries(savedEntries);
      })
      .catch(() => {
        setError("Could not load entries. Check that the API is running.");
      })
      .finally(() => setLoading(false));
  }, []);

  async function saveEntry(event: SyntheticEvent<HTMLFormElement>) {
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
      // POST creates an entry. PUT updates the selected entry by ID.
      const response = await fetch(
        editingEntry ? `${entriesUrl}/${editingEntry.id}` : entriesUrl,
        {
          method: editingEntry ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(entry),
        },
      );

      if (response.status === 422) {
        setError(
          "Check that all fields are filled, the cost is positive, and the date is not in the future.",
        );
        return;
      }
      if (response.status === 404) {
        setError(
          "This entry no longer exists. Refresh the list and try again.",
        );
        return;
      }
      if (!response.ok) throw new Error("Could not save entry.");

      const savedEntry: WasteEntry = await response.json();
      if (editingEntry) {
        // Replace the edited row without adding a duplicate to the list.
        setEntries((current) =>
          current.map((item) =>
            item.id === savedEntry.id ? savedEntry : item,
          ),
        );
        setEditingEntry(null);
      } else {
        setEntries((current) => [savedEntry, ...current]);
        form.reset();
      }

      setDashboardVersion((version) => version + 1);
    } catch {
      setError(
        "Could not save the entry. Check that the API is running and try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeEntry(entry: WasteEntry) {
    if (!window.confirm(`Delete ${entry.food_name}?`)) return;

    setSaving(true);
    setError("");
    try {
      const response = await fetch(`${entriesUrl}/${entry.id}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Could not delete entry.");

      // Remove the row from the screen only after the API confirms deletion.
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      setDashboardVersion((version) => version + 1);
      if (editingEntry?.id === entry.id) setEditingEntry(null);
    } catch {
      setError("Could not delete the entry. Refresh and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main>
      <h1>Food Waste Tracker</h1>
      <div className="dashboardPanel">
        <Dashboard key={dashboardVersion} apiUrl={apiUrl} />
      </div>

      <h2>
        {editingEntry ? `Edit ${editingEntry.food_name}` : "Add an entry"}
      </h2>

      {/* Reset the form fields when switching between add and edit. */}
      <form key={editingEntry?.id ?? "new"} onSubmit={saveEntry}>
        <p>
          <label>
            Food name{" "}
            <input
              name="food_name"
              maxLength={100}
              defaultValue={editingEntry?.food_name}
              required
            />
          </label>
        </p>
        <p>
          <label>
            Category{" "}
            <input
              name="category"
              maxLength={50}
              defaultValue={editingEntry?.category}
              required
            />
          </label>
        </p>
        <p>
          <label>
            Quantity{" "}
            <input
              name="quantity"
              type="number"
              min="1"
              step="1"
              defaultValue={editingEntry?.quantity}
              required
            />
          </label>
        </p>
        <p>
          <label>
            Total cost (€){" "}
            <input
              name="cost"
              type="number"
              min="0.01"
              step="0.01"
              defaultValue={
                editingEntry
                  ? (editingEntry.estimated_value_cents / 100).toFixed(2)
                  : ""
              }
              required
            />
          </label>
        </p>
        <p>
          <label>
            Reason{" "}
            <input
              name="reason"
              maxLength={200}
              defaultValue={editingEntry?.reason}
              required
            />
          </label>
        </p>
        <p>
          <label>
            Disposal date{" "}
            <input
              name="discarded_on"
              type="date"
              defaultValue={editingEntry?.discarded_on}
              required
            />
          </label>
        </p>
        <button type="submit" disabled={saving || loading}>
          {saving ? "Saving…" : editingEntry ? "Save changes" : "Save entry"}
        </button>
        {editingEntry && (
          <button
            type="button"
            disabled={saving}
            onClick={() => setEditingEntry(null)}
          >
            Cancel edit
          </button>
        )}
      </form>

      {error && <p role="alert">{error}</p>}

      <h2>Saved entries</h2>
      {loading && <p>Loading entries…</p>}
      {!loading && !error && entries.length === 0 && <p>No entries yet.</p>}

      <ul className="entryList" aria-label="Saved waste entries">
        {" "}
        {entries.map((entry) => (
          <li key={entry.id}>
            {entry.food_name} ({entry.category}) · {entry.quantity}{" "}
            {entry.quantity === 1 ? "item" : "items"} · €
            {(entry.estimated_value_cents / 100).toFixed(2)}
            {" · "}
            {entry.discarded_on} · {entry.reason}{" "}
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setError("");
                setEditingEntry(entry);
              }}
            >
              Edit
            </button>{" "}
            <button
              type="button"
              disabled={saving}
              onClick={() => void removeEntry(entry)}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
