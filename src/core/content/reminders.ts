export type ReminderAction = "done" | "dismiss" | "snooze5" | "snooze10";
export type ReminderInput = {
  title: string;
  note?: string;
  repeat: "none" | "daily";
  dueAt: string;
};

export interface Reminder extends ReminderInput {
  id: string;
  createdAt: string;
  status: "scheduled" | "shown" | "snoozed" | "completed";
  lastOccurrence?: string;
  lastAction?: ReminderAction;
  snoozeUntil?: number;
  shownAt?: number;
  retried?: boolean;
}

export interface ReminderOccurrence {
  id: string;
  reminderId: string;
  title: string;
  note?: string;
  dueAt: number;
  quiet: boolean;
}

export const MAX_REMINDERS = 100;
export const MAX_TITLE = 100;
export const MAX_NOTE = 500;

export function localDay(date: Date): string {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, "0"))
    .join("-");
}

export function localTimestamp(day: string, time: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(
    day + "T" + time,
  );
  if (!match) return NaN;
  const [year, month, date, hour, minute] = match.slice(1).map(Number);
  if (year < 1000 || hour > 23 || minute > 59) return NaN;
  const value = new Date(year, month - 1, date, hour, minute);
  // A daily time in the spring-forward gap advances by the gap. Invalid
  // calendar dates, however, must never silently roll over.
  if (localDay(value) !== day) return NaN;
  return value.getTime();
}

export function decodeReminderInput(value: unknown): ReminderInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { title, note, repeat, dueAt } = value as Record<string, unknown>;
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.length > MAX_TITLE ||
    (note !== undefined &&
      (typeof note !== "string" || note.length > MAX_NOTE)) ||
    typeof dueAt !== "string"
  )
    return null;
  if (repeat === "daily") {
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(dueAt)) return null;
  } else if (repeat === "none") {
    if (
      !Number.isFinite(localTimestamp(dueAt.slice(0, 10), dueAt.slice(11))) ||
      dueAt.length !== 16 ||
      dueAt[10] !== "T"
    )
      return null;
  } else return null;
  return {
    title: title.trim(),
    ...(note === undefined ? {} : { note }),
    repeat,
    dueAt,
  };
}

export function scheduledOccurrence(
  reminder: Reminder,
  now: number,
): { id: string; dueAt: number } | null {
  if (reminder.status === "shown") return null;
  if (
    reminder.status === "snoozed" &&
    reminder.lastOccurrence &&
    reminder.snoozeUntil !== undefined
  ) {
    return { id: reminder.lastOccurrence, dueAt: reminder.snoozeUntil };
  }
  if (reminder.repeat === "none") {
    if (reminder.status === "completed") return null;
    return {
      id: reminder.id + "/" + reminder.dueAt,
      dueAt: localTimestamp(
        reminder.dueAt.slice(0, 10),
        reminder.dueAt.slice(11),
      ),
    };
  }
  const today = new Date(now);
  const created = new Date(reminder.createdAt).getTime();
  const day = localDay(today);
  const todayDue = localTimestamp(day, reminder.dueAt);
  const todayId = reminder.id + "/" + day;
  if (
    (!reminder.lastOccurrence || todayId > reminder.lastOccurrence) &&
    todayDue >= created
  ) {
    // When today's time is still ahead, offer yesterday's latest missed
    // occurrence if it was scheduled after creation.
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const previousDay = localDay(yesterday);
    const previousId = reminder.id + "/" + previousDay;
    const previousDue = localTimestamp(previousDay, reminder.dueAt);
    if (
      todayDue > now &&
      previousDue >= created &&
      (!reminder.lastOccurrence || previousId > reminder.lastOccurrence)
    ) {
      return { id: previousId, dueAt: previousDue };
    }
    return { id: todayId, dueAt: todayDue };
  }
  const next = new Date(today);
  next.setDate(next.getDate() + 1);
  while (
    reminder.lastOccurrence &&
    reminder.id + "/" + localDay(next) <= reminder.lastOccurrence
  ) {
    // Clock or time zone moved backwards. Never replay a handled date.
    const handledDay = reminder.lastOccurrence.slice(reminder.id.length + 1);
    next.setTime(localTimestamp(handledDay, "12:00"));
    next.setDate(next.getDate() + 1);
  }
  const nextDay = localDay(next);
  return {
    id: reminder.id + "/" + nextDay,
    dueAt: localTimestamp(nextDay, reminder.dueAt),
  };
}
