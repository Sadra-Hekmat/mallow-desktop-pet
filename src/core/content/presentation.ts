import type { Reminder } from "./reminders.js";
import type { FactSettings } from "./facts.js";

export type ContentSettings = {
  reminders: Reminder[];
  facts: FactSettings;
  categories: string[];
};

export type ContentCard = (
  | {
      kind: "reminder";
      id: string;
      title: string;
      note?: string;
      quiet: boolean;
    }
  | { kind: "fact"; id: string; text: string; source: string }
) & { petName?: string };

export type ContentAction =
  "done" | "dismiss" | "snooze5" | "snooze10" | "close";
export type ContentAnimation =
  | "reminder_hold_sign"
  | "reminder_acknowledged"
  | "reminder_dismissed"
  | "fact_present"
  | "fact_close";

export function reactionFor(
  card: ContentCard,
  action: ContentAction,
): ContentAnimation | null {
  if (card.kind === "fact") return action === "close" ? "fact_close" : null;
  if (action === "done") return "reminder_acknowledged";
  if (action === "dismiss" || action === "snooze5" || action === "snooze10")
    return "reminder_dismissed";
  return null;
}
