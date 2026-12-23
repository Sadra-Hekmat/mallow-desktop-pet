import { randomUUID } from "node:crypto";
import {
  closeSync,
  constants,
  copyFileSync,
  fstatSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  readSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";
import {
  decodeReminderInput,
  MAX_REMINDERS,
  scheduledOccurrence,
  type Reminder,
  type ReminderAction,
  type ReminderOccurrence,
} from "../core/content/reminders";

const MAX_BYTES = 512 * 1024;
const actions = ["done", "dismiss", "snooze5", "snooze10"];
const statuses = ["scheduled", "shown", "snoozed", "completed"];

function decode(value: unknown): Reminder[] | null {
  if (
    !value ||
    typeof value !== "object" ||
    !("version" in value) ||
    value.version !== 1 ||
    !("reminders" in value) ||
    !Array.isArray(value.reminders) ||
    value.reminders.length > MAX_REMINDERS
  )
    return null;
  const ids = new Set<string>();
  const result: Reminder[] = [];
  for (const item of value.reminders) {
    const input = decodeReminderInput(item);
    if (
      !input ||
      typeof item.id !== "string" ||
      !/^[a-f0-9-]{36}$/.test(item.id) ||
      ids.has(item.id) ||
      typeof item.createdAt !== "string" ||
      !Number.isFinite(Date.parse(item.createdAt)) ||
      !statuses.includes(item.status)
    )
      return null;
    if (
      item.lastOccurrence !== undefined &&
      (typeof item.lastOccurrence !== "string" ||
        !item.lastOccurrence.startsWith(item.id + "/") ||
        !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2})?$/.test(
          item.lastOccurrence.slice(37),
        ))
    )
      return null;
    if (item.lastAction !== undefined && !actions.includes(item.lastAction))
      return null;
    if (
      item.status === "shown" &&
      (!item.lastOccurrence || !Number.isFinite(item.shownAt))
    )
      return null;
    if (
      item.status === "snoozed" &&
      (!item.lastOccurrence || !Number.isFinite(item.snoozeUntil))
    )
      return null;
    ids.add(item.id);
    result.push({
      ...input,
      id: item.id,
      createdAt: item.createdAt,
      status: item.status,
      ...(item.lastOccurrence === undefined
        ? {}
        : { lastOccurrence: item.lastOccurrence }),
      ...(item.lastAction === undefined ? {} : { lastAction: item.lastAction }),
      ...(Number.isFinite(item.snoozeUntil)
        ? { snoozeUntil: item.snoozeUntil }
        : {}),
      ...(Number.isFinite(item.shownAt) ? { shownAt: item.shownAt } : {}),
      ...(item.retried === true ? { retried: true } : {}),
    });
  }
  return result;
}

function read(path: string): Reminder[] | null {
  let fd: number;
  try {
    if (!lstatSync(path).isFile()) return null;
    fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
  } catch {
    return null;
  }
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > MAX_BYTES) return null;
    const bytes = Buffer.alloc(MAX_BYTES + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, bytes.length - offset, null);
      if (!count) break;
      offset += count;
    }
    if (offset > MAX_BYTES) return null;
    return decode(
      JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(
          bytes.subarray(0, offset),
        ),
      ),
    );
  } catch {
    return null;
  } finally {
    closeSync(fd);
  }
}

export class ReminderStore {
  private reminders: Reminder[];

  constructor(
    private readonly path: string,
    private readonly now: () => number = Date.now,
  ) {
    this.reminders = read(path) ?? read(path + ".bak") ?? [];
    // A crash between persistence and presentation must allow one quiet retry.
    const recovered = this.reminders.map((item): Reminder =>
      item.status === "shown"
        ? item.retried
          ? this.finish(item, "dismiss")
          : {
              ...item,
              status: "snoozed",
              snoozeUntil: this.now(),
              retried: true,
            }
        : item,
    );
    if (
      (!read(path) && read(path + ".bak")) ||
      this.reminders.some((item) => item.status === "shown")
    )
      this.commit(recovered);
  }

  private commit(next: Reminder[]): void {
    mkdirSync(dirname(this.path), { recursive: true });
    for (const path of [this.path, this.path + ".bak"]) {
      if (read(path)) continue;
      try {
        if (!lstatSync(path).isFile()) continue;
        copyFileSync(
          path,
          path + ".invalid-" + randomUUID(),
          constants.COPYFILE_EXCL,
        );
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
    // Advance the backup before the primary to keep deleted records out of recovery.
    for (const path of [this.path + ".bak", this.path]) {
      const temp = path + ".tmp-" + randomUUID();
      try {
        const fd = openSync(temp, "wx", 0o600);
        try {
          writeFileSync(
            fd,
            JSON.stringify({ version: 1, reminders: next }) + "\n",
          );
          fsyncSync(fd);
        } finally {
          closeSync(fd);
        }
        renameSync(temp, path);
      } finally {
        rmSync(temp, { force: true });
      }
    }
    this.reminders = next;
  }

  list(): Reminder[] {
    return this.reminders.map((item) => ({ ...item }));
  }

  add(value: unknown): Reminder {
    const input = decodeReminderInput(value);
    if (!input || this.reminders.length >= MAX_REMINDERS)
      throw new TypeError("Invalid reminder");
    const item: Reminder = {
      ...input,
      id: randomUUID(),
      createdAt: new Date(this.now()).toISOString(),
      status: "scheduled",
    };
    this.commit([...this.reminders, item]);
    return { ...item };
  }

  edit(id: string, value: unknown): Reminder {
    const input = decodeReminderInput(value);
    const previous = this.reminders.find((item) => item.id === id);
    if (!input || !previous) throw new TypeError("Invalid reminder");
    // Text-only edits keep the occurrence lifecycle intact. A new schedule
    // receives a fresh identity, so an old card cannot act on it.
    const item: Reminder =
      previous.repeat === input.repeat && previous.dueAt === input.dueAt
        ? { ...previous, ...input, note: input.note }
        : {
            ...input,
            id: randomUUID(),
            createdAt: new Date(this.now()).toISOString(),
            status: "scheduled",
          };
    this.commit(
      this.reminders.map((entry) => (entry.id === id ? item : entry)),
    );
    return { ...item };
  }

  remove(id: string): boolean {
    const next = this.reminders.filter((item) => item.id !== id);
    if (next.length === this.reminders.length) return false;
    this.commit(next);
    return true;
  }

  private occurrences() {
    const now = this.now();
    return this.reminders
      .flatMap((reminder) => {
        const occurrence = scheduledOccurrence(reminder, now);
        return occurrence && Number.isFinite(occurrence.dueAt)
          ? [{ reminder, occurrence }]
          : [];
      })
      .sort((a, b) => a.occurrence.dueAt - b.occurrence.dueAt);
  }

  nextDue(): number | null {
    return this.occurrences()[0]?.occurrence.dueAt ?? null;
  }

  private finish(item: Reminder, action: ReminderAction): Reminder {
    return {
      ...item,
      status: item.repeat === "daily" ? "scheduled" : "completed",
      lastAction: action,
      snoozeUntil: undefined,
      shownAt: undefined,
      retried: undefined,
    };
  }

  takeDue(quiet = false): ReminderOccurrence | null {
    if (this.reminders.some((item) => item.status === "shown")) return null;
    const now = this.now();
    const due = this.occurrences().filter(
      ({ occurrence }) => occurrence.dueAt <= now,
    );
    const first = due[0];
    if (!first) return null;
    const { reminder, occurrence } = first;
    const selected: Reminder = {
      ...reminder,
      status: "shown",
      lastOccurrence: occurrence.id,
      shownAt: now,
      snoozeUntil: undefined,
    };
    const missed = quiet
      ? new Map(
          due.slice(1).map((entry) => [entry.reminder.id, entry.occurrence.id]),
        )
      : new Map<string, string>();
    this.commit(
      this.reminders.map((item) => {
        if (item.id === selected.id) return selected;
        const missedId = missed.get(item.id);
        return missedId
          ? this.finish({ ...item, lastOccurrence: missedId }, "dismiss")
          : item;
      }),
    );
    return {
      ...occurrence,
      reminderId: reminder.id,
      title: reminder.title,
      note: reminder.note,
      quiet: quiet || reminder.retried === true,
    };
  }

  act(occurrenceId: string, action: ReminderAction): boolean {
    if (!actions.includes(action)) return false;
    const item = this.reminders.find(
      (entry) =>
        entry.status === "shown" && entry.lastOccurrence === occurrenceId,
    );
    if (!item) return false;
    const next: Reminder =
      action === "snooze5" || action === "snooze10"
        ? {
            ...item,
            status: "snoozed",
            lastAction: action,
            shownAt: undefined,
            snoozeUntil: this.now() + (action === "snooze5" ? 5 : 10) * 60_000,
          }
        : this.finish(item, action);
    this.commit(
      this.reminders.map((entry) => (entry.id === item.id ? next : entry)),
    );
    return true;
  }
}
