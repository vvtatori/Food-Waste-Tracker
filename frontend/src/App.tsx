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

type Field =
  | "food_name"
  | "category"
  | "quantity"
  | "cost"
  | "reason"
  | "discarded_on";

const apiUrl = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";
const entriesUrl = `${apiUrl}/entries`;

function localDate() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function FieldError({ name, message }: { name: Field; message?: string }) {
  return message ? (
    <span id={`${name}-error`} className="fieldError">
      {message}
    </span>
  ) : null;
}

export default function App() {
  const [entries, setEntries] = useState<WasteEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingEntry, setEditingEntry] = useState<WasteEntry | null>(null);
  const [dashboardVersion, setDashboardVersion] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [notice, setNotice] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<Field, string>>
  >({});
  const [category, setCategory] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  useEffect(() => {
    const controller = new AbortController();

    async function loadEntries() {
      try {
        const response = await fetch(entriesUrl, { signal: controller.signal });
        if (!response.ok) throw new Error("Could not load entries.");
        const savedEntries: WasteEntry[] = await response.json();
        if (!controller.signal.aborted) setEntries(savedEntries);
      } catch {
        if (!controller.signal.aborted) {
          setLoadError(
            "Could not load entries. Refresh the page to try again.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadEntries();
    return () => controller.abort();
  }, []);

  const categories = [
    ...new Set([
      ...entries.map((entry) => entry.category),
      ...(category ? [category] : []),
    ]),
  ].sort((a, b) => a.localeCompare(b));
  const invalidRange = Boolean(fromDate && toDate && fromDate > toDate);

  // The filters change the list, not the dashboard's all-entry totals.
  const visibleEntries = invalidRange
    ? []
    : entries
        .filter(
          (entry) =>
            (!category || entry.category === category) &&
            (!fromDate || entry.discarded_on >= fromDate) &&
            (!toDate || entry.discarded_on <= toDate),
        )
        .sort((a, b) => {
          const byDate = b.discarded_on.localeCompare(a.discarded_on);
          if (sortBy === "oldest") return -byDate || a.id - b.id;
          if (sortBy === "category") {
            return (
              a.category.localeCompare(b.category) || byDate || b.id - a.id
            );
          }
          return byDate || b.id - a.id;
        });

  function clearFilters() {
    setCategory("");
    setFromDate("");
    setToDate("");
    setSortBy("newest");
  }

  function startEditing(entry: WasteEntry) {
    setEditingEntry(entry);
    setFieldErrors({});
    setSaveError("");
    setNotice("");
    requestAnimationFrame(() => document.getElementById("food-name")?.focus());
  }

  function cancelEdit() {
    setEditingEntry(null);
    setFieldErrors({});
    setSaveError("");
  }

  async function saveEntry(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const getValue = (name: Field) => String(values.get(name) ?? "").trim();
    const entry = {
      food_name: getValue("food_name"),
      category: getValue("category"),
      quantity: Number(getValue("quantity")),
      estimated_value_cents: Math.round(Number(getValue("cost")) * 100),
      reason: getValue("reason"),
      discarded_on: getValue("discarded_on"),
    };

    const errors: Partial<Record<Field, string>> = {};
    if (!entry.food_name) errors.food_name = "Enter the food name.";
    if (!entry.category) errors.category = "Enter a category.";
    if (!Number.isSafeInteger(entry.quantity) || entry.quantity < 1) {
      errors.quantity = "Enter a whole number of at least 1.";
    }
    const cost = Number(getValue("cost"));
    if (
      !Number.isFinite(cost) ||
      cost < 0.01 ||
      !/^\d+(?:\.\d{1,2})?$/.test(getValue("cost"))
    ) {
      errors.cost =
        "Enter a cost of at least €0.01, with up to two decimal places.";
    }
    if (!entry.reason) errors.reason = "Enter why the food was discarded.";
    if (!entry.discarded_on || entry.discarded_on > localDate()) {
      errors.discarded_on = "Choose today or a date in the past.";
    }

    setNotice("");
    setSaveError("");
    setDeleteError("");
    setFieldErrors(errors);
    const firstError = Object.keys(errors)[0];
    if (firstError) {
      const field = form.elements.namedItem(firstError);
      if (field instanceof HTMLElement) field.focus();
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(
        editingEntry ? `${entriesUrl}/${editingEntry.id}` : entriesUrl,
        {
          method: editingEntry ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(entry),
        },
      );
      if (response.status === 422) {
        setSaveError(
          "The server rejected this entry. Check the fields and try again.",
        );
        return;
      }
      if (response.status === 404) {
        setSaveError(
          "This entry no longer exists. Refresh the page and try again.",
        );
        return;
      }
      if (!response.ok) throw new Error("Could not save entry.");

      const savedEntry: WasteEntry = await response.json();
      if (editingEntry) {
        setEntries((current) =>
          current.map((item) =>
            item.id === savedEntry.id ? savedEntry : item,
          ),
        );
        setEditingEntry(null);
        setNotice("Changes saved.");
      } else {
        setEntries((current) => [savedEntry, ...current]);
        form.reset();
        setNotice("Waste entry saved.");
      }
      setDashboardVersion((version) => version + 1);
    } catch {
      setSaveError("Could not save the entry. Try again in a moment.");
    } finally {
      setSaving(false);
    }
  }

  async function removeEntry(entry: WasteEntry) {
    if (!window.confirm(`Delete ${entry.food_name}?`)) return;

    setSaving(true);
    setDeleteError("");
    setNotice("");
    try {
      const response = await fetch(`${entriesUrl}/${entry.id}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Could not delete entry.");
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      if (editingEntry?.id === entry.id) cancelEdit();
      setDashboardVersion((version) => version + 1);
      setNotice("Waste entry deleted.");
    } catch {
      setDeleteError("Could not delete the entry. Refresh and try again.");
    } finally {
      setSaving(false);
    }
  }

  const fieldProps = (name: Field) => ({
    "aria-invalid": Boolean(fieldErrors[name]),
    "aria-describedby": fieldErrors[name] ? `${name}-error` : undefined,
  });

  return (
    <div className="appShell">
      <a className="skipLink" href="#main-content">
        Skip to content
      </a>
      <aside className="sidebar">
        <a className="brand" href="#overview">
          Food Waste Tracker
        </a>
        <nav className="navLinks" aria-label="Main navigation">
          <a href="#overview">Overview</a>
          <a href="#record">Record waste</a>
          <a href="#entries">Saved entries</a>
        </nav>
      </aside>

      <main id="main-content" tabIndex={-1}>
        <section id="overview" aria-labelledby="page-title">
          <header className="pageHeader">
            <div>
              <h1 id="page-title">See what food waste costs</h1>
              <p className="muted">
                Track what you throw away and what it costs.
              </p>
            </div>
            <a className="primaryButton" href="#record">
              + Record waste
            </a>
          </header>
          <Dashboard apiUrl={apiUrl} version={dashboardVersion} />
        </section>

        <section id="record" className="panel" aria-labelledby="form-title">
          <h2 id="form-title">
            {editingEntry ? `Edit ${editingEntry.food_name}` : "Record waste"}
          </h2>
          <p className="muted">
            Enter the total cost of the food discarded, not the cost per item.
          </p>

          <form key={editingEntry?.id ?? "new"} onSubmit={saveEntry} noValidate>
            <div className="formGrid">
              <div className="field">
                <label htmlFor="food-name">Food name</label>
                <input
                  id="food-name"
                  name="food_name"
                  maxLength={100}
                  defaultValue={editingEntry?.food_name}
                  required
                  {...fieldProps("food_name")}
                />
                <FieldError name="food_name" message={fieldErrors.food_name} />
              </div>
              <div className="field">
                <label htmlFor="food-category">Category</label>
                <input
                  id="food-category"
                  name="category"
                  maxLength={50}
                  defaultValue={editingEntry?.category}
                  required
                  {...fieldProps("category")}
                />
                <FieldError name="category" message={fieldErrors.category} />
              </div>
              <div className="field">
                <label htmlFor="quantity">Quantity</label>
                <input
                  id="quantity"
                  name="quantity"
                  type="number"
                  min="1"
                  step="1"
                  defaultValue={editingEntry?.quantity}
                  required
                  {...fieldProps("quantity")}
                />
                <FieldError name="quantity" message={fieldErrors.quantity} />
              </div>
              <div className="field">
                <label htmlFor="cost">Total cost (€)</label>
                <input
                  id="cost"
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
                  {...fieldProps("cost")}
                />
                <FieldError name="cost" message={fieldErrors.cost} />
              </div>
              <div className="field">
                <label htmlFor="reason">Reason</label>
                <input
                  id="reason"
                  name="reason"
                  maxLength={200}
                  defaultValue={editingEntry?.reason}
                  required
                  {...fieldProps("reason")}
                />
                <FieldError name="reason" message={fieldErrors.reason} />
              </div>
              <div className="field">
                <label htmlFor="disposal-date">Disposal date</label>
                <input
                  id="disposal-date"
                  name="discarded_on"
                  type="date"
                  max={localDate()}
                  defaultValue={editingEntry?.discarded_on}
                  required
                  {...fieldProps("discarded_on")}
                />
                <FieldError
                  name="discarded_on"
                  message={fieldErrors.discarded_on}
                />
              </div>
            </div>
            {saveError && (
              <p className="errorMessage" role="alert">
                {saveError}
              </p>
            )}
            <div className="formActions">
              <button
                className="primaryButton"
                type="submit"
                disabled={saving || loading}
              >
                {saving
                  ? "Saving…"
                  : editingEntry
                    ? "Save changes"
                    : "Save entry"}
              </button>
              {editingEntry && (
                <button type="button" disabled={saving} onClick={cancelEdit}>
                  Cancel edit
                </button>
              )}
            </div>
          </form>
          <p className="successMessage" role="status">
            {notice}
          </p>
        </section>

        <section id="entries" className="panel" aria-labelledby="entries-title">
          <h2 id="entries-title">Saved entries</h2>
          <p className="muted">Filters apply to this list only.</p>
          <div className="filterGrid">
            <div className="field">
              <label htmlFor="filter-group">Food group</label>
              <select
                id="filter-group"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                <option value="">All categories</option>
                {categories.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="filter-from">From date</label>
              <input
                id="filter-from"
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
                aria-invalid={invalidRange}
                aria-describedby={invalidRange ? "date-range-error" : undefined}
              />
            </div>
            <div className="field">
              <label htmlFor="filter-to">To date</label>
              <input
                id="filter-to"
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
                aria-invalid={invalidRange}
                aria-describedby={invalidRange ? "date-range-error" : undefined}
              />
            </div>
            <div className="field">
              <label htmlFor="sort-entries">Sort by</label>
              <select
                id="sort-entries"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
              >
                <option value="newest">Date: newest first</option>
                <option value="oldest">Date: oldest first</option>
                <option value="category">Category: A to Z</option>
              </select>
            </div>
          </div>
          <div className="listSummary">
            <p role="status">
              {loading
                ? "Loading entries…"
                : loadError
                  ? ""
                  : `Showing ${visibleEntries.length} of ${entries.length} entries`}
            </p>
            <button type="button" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
          {loadError && (
            <p className="errorMessage" role="alert">
              {loadError}
            </p>
          )}
          {deleteError && (
            <p className="errorMessage" role="alert">
              {deleteError}
            </p>
          )}
          {invalidRange && (
            <p className="errorMessage" id="date-range-error" role="alert">
              The end date must be on or after the start date.
            </p>
          )}
          {!loading &&
            !loadError &&
            !invalidRange &&
            visibleEntries.length === 0 && (
              <p className="emptyMessage">
                {entries.length === 0
                  ? "No entries yet. Record some waste to get started."
                  : "No entries match these filters."}
              </p>
            )}
          {visibleEntries.length > 0 && (
            <div className="entryHead" aria-hidden="true">
              <span>Food and reason</span>
              <span>Category</span>
              <span>Date</span>
              <span>Estimated loss</span>
              <span>Actions</span>
            </div>
          )}
          <ul
            className="entryList"
            role="list"
            aria-label="Saved waste entries"
          >
            {visibleEntries.map((entry) => (
              <li className="entryRow" key={entry.id}>
                <div>
                  <strong>{entry.food_name}</strong>
                  <span className="entryDetail">
                    {entry.quantity} {entry.quantity === 1 ? "item" : "items"} ·{" "}
                    {entry.reason}
                  </span>
                </div>
                <div>
                  <span className="categoryTag">{entry.category}</span>
                </div>
                <time dateTime={entry.discarded_on}>{entry.discarded_on}</time>
                <strong>
                  €{(entry.estimated_value_cents / 100).toFixed(2)}
                </strong>
                <div className="entryActions">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => startEditing(entry)}
                  >
                    Edit
                  </button>
                  <button
                    className="deleteButton"
                    type="button"
                    disabled={saving}
                    onClick={() => void removeEntry(entry)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
