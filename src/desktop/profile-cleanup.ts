import { lstatSync, readdirSync, unlinkSync } from "node:fs";
import { join } from "node:path";

const ownedSave =
  /^(settings|placement|play-settings|needs|reminders|facts-state)\.json(?:\.bak)?(?:\.tmp(?:-[a-f0-9-]{36})?|\.invalid-[a-f0-9-]{36})?$/;

/** Installer integration: removes app-owned saves after a confirmed remove choice. */
export function applyProfileCleanup(
  root: string,
  choice: "keep" | "remove",
): void {
  if (choice === "keep") return;
  if (choice !== "remove") throw new TypeError("Invalid cleanup choice");
  try {
    if (!lstatSync(root).isDirectory()) return;
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      if (entry.isFile() && ownedSave.test(entry.name))
        unlinkSync(join(root, entry.name));
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}
