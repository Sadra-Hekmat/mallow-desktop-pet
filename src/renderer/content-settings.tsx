import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { ContentSettings } from "../core/content/presentation";
import type { Reminder, ReminderInput } from "../core/content/reminders";

const empty: ReminderInput = { title: "", note: "", repeat: "none", dueAt: "" };

export function ContentSettingsPanel({
  reminderControl,
}: {
  reminderControl: ReactNode;
}) {
  const [settings, setSettings] = useState<ContentSettings | null>(null);
  const [draft, setDraft] = useState<ReminderInput>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const api = window.companion.content;
  async function reload() {
    setSettings(await api.get());
  }
  useEffect(() => {
    void api
      .get()
      .then(setSettings)
      .catch(() => setError("Could not load content settings."));
    const timer = window.setInterval(() => {
      void api
        .get()
        .then(setSettings)
        .catch(() => {});
    }, 5000);
    return () => window.clearInterval(timer);
  }, [api]);
  async function update(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
      await reload();
      return true;
    } catch {
      setError("Could not save your change. Check the fields and try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (
      await update(() => (editing ? api.edit(editing, draft) : api.add(draft)))
    ) {
      setDraft(empty);
      setEditing(null);
    }
  }
  function edit(item: Reminder) {
    setEditing(item.id);
    setDraft({
      title: item.title,
      note: item.note ?? "",
      repeat: item.repeat,
      dueAt: item.dueAt,
    });
  }
  const prefs = settings?.facts;
  return (
    <section
      className="surface-settings content-settings"
      aria-labelledby="content-title"
    >
      <h2 id="content-title">Reminders and fun facts</h2>
      <div className="content-panel">
        <h3>Reminders</h3>
        {reminderControl}
        <form className="reminder-form" onSubmit={(event) => void save(event)}>
          <label>
            Title
            <input
              required
              maxLength={100}
              value={draft.title}
              onChange={(event) =>
                setDraft({ ...draft, title: event.target.value })
              }
            />
          </label>
          <label>
            Note (optional)
            <textarea
              maxLength={500}
              rows={2}
              value={draft.note}
              onChange={(event) =>
                setDraft({ ...draft, note: event.target.value })
              }
            />
          </label>
          <label>
            Repeat
            <select
              value={draft.repeat}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  repeat: event.target.value === "daily" ? "daily" : "none",
                  dueAt: "",
                })
              }
            >
              <option value="none">Once</option>
              <option value="daily">Every day</option>
            </select>
          </label>
          <label>
            {draft.repeat === "daily" ? "Local time" : "Date and local time"}
            <input
              required
              type={draft.repeat === "daily" ? "time" : "datetime-local"}
              value={draft.dueAt}
              onChange={(event) =>
                setDraft({ ...draft, dueAt: event.target.value })
              }
            />
          </label>
          <div className="content-actions">
            <button
              className="quit-button"
              disabled={busy || !settings}
              type="submit"
            >
              {editing ? "Save changes" : "Add reminder"}
            </button>
            {editing && (
              <button
                className="quit-button"
                type="button"
                onClick={() => {
                  setEditing(null);
                  setDraft(empty);
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
        {settings?.reminders.length === 0 && (
          <p className="content-help">No reminders yet.</p>
        )}
        <ul className="reminder-list">
          {settings?.reminders.map((item) => (
            <li key={item.id}>
              <strong>{item.title}</strong>
              <span>
                {item.repeat === "daily"
                  ? `Every day at ${item.dueAt}`
                  : item.dueAt.replace("T", " at ")}{" "}
                · {item.status}
                {item.lastAction ? ` · ${item.lastAction}` : ""}
              </span>
              <div className="content-actions">
                <button
                  className="quit-button"
                  disabled={busy}
                  onClick={() => edit(item)}
                >
                  Edit
                </button>
                <button
                  className="quit-button"
                  disabled={busy}
                  onClick={() => void update(() => api.remove(item.id))}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="content-panel">
        <div className="setting-row fact-control">
          <div className="setting-copy">
            <h3 id="facts-label">Fun facts</h3>
            <p>Short offline facts while you're taking a break.</p>
          </div>
          <button
            role="switch"
            className="switch"
            aria-labelledby="facts-label"
            aria-checked={prefs?.enabled ?? false}
            disabled={busy || !prefs}
            onClick={() =>
              void update(() => api.setFacts({ enabled: !prefs?.enabled }))
            }
          >
            <span className="switch-thumb" />
          </button>
        </div>
        <label>
          Daily fact limit
          <select
            disabled={busy || !prefs}
            value={prefs?.dailyCap ?? 3}
            onChange={(event) =>
              void update(() =>
                api.setFacts({ dailyCap: Number(event.target.value) }),
              )
            }
          >
            {Array.from({ length: 21 }, (_, i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </label>
        <fieldset disabled={busy || !prefs}>
          <legend>Fact categories</legend>
          <label className="category">
            <input
              type="checkbox"
              checked={prefs?.categories.length === 0}
              onChange={() =>
                void update(() => api.setFacts({ categories: [] }))
              }
            />
            All categories
          </label>
          {settings?.categories.map((category) => (
            <label className="category" key={category}>
              <input
                type="checkbox"
                checked={prefs?.categories.includes(category) ?? false}
                onChange={(event) => {
                  const selected = prefs?.categories ?? [];
                  const categories = event.target.checked
                    ? [...selected, category]
                    : selected.filter((item) => item !== category);
                  void update(() => api.setFacts({ categories }));
                }}
              />
              {category}
            </label>
          ))}
        </fieldset>
      </div>
      {error && (
        <p role="alert" className="content-help">
          {error}
        </p>
      )}
    </section>
  );
}
