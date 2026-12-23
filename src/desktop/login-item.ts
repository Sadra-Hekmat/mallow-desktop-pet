import type { App } from "electron";

export const LOGIN_ARGUMENTS = ["--mallow-login"];
type LoginAdapter = Pick<App, "getLoginItemSettings" | "setLoginItemSettings">;

export function readLoginPreference(adapter: LoginAdapter): boolean {
  const item = adapter.getLoginItemSettings({ args: LOGIN_ARGUMENTS });
  return item.openAtLogin && item.executableWillLaunchAtLogin;
}

export function changeLoginPreference<T>(
  adapter: LoginAdapter,
  enabled: boolean,
  persist: () => T,
): T {
  const previous = readLoginPreference(adapter);
  try {
    adapter.setLoginItemSettings({
      openAtLogin: enabled,
      enabled,
      args: LOGIN_ARGUMENTS,
    });
    if (readLoginPreference(adapter) !== enabled)
      throw new Error("Could not change launch at login");
    return persist();
  } catch (error) {
    try {
      if (readLoginPreference(adapter) !== previous)
        adapter.setLoginItemSettings({
          openAtLogin: previous,
          enabled: previous,
          args: LOGIN_ARGUMENTS,
        });
    } catch {
      /* Preserve the original error for the settings UI. */
    }
    throw error;
  }
}
