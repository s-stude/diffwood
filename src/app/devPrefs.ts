import { devExit, devLog, devPrefsMode } from "../services/git";
import { withRepo, type Preferences } from "./preferences";
import { appStore } from "./store";

const summary = (p: Preferences) =>
  JSON.stringify({
    diffMode: p.diffMode,
    sidebarWidth: p.sidebarWidth,
    drawerWidth: p.drawerWidth,
    repositories: p.repositories,
  });

// GITVIEW_PREFS=set|log (dev options): waits for the startup, logs the loaded preferences, with
// `set` changes and saves some of them, then exits the app normally.
export async function runDevPrefs(): Promise<void> {
  const mode = await devPrefsMode();
  if (!mode) return;
  const settled = () => !appStore.getState().starting && !appStore.getState().opening;
  if (!settled()) {
    await new Promise<void>((resolve) => {
      const stop = appStore.subscribe(() => {
        if (!settled()) return;
        stop();
        resolve();
      });
    });
  }
  const s = appStore.getState();
  devLog(
    `prefs: loaded ${summary(s.preferences)}; repository ${s.repository?.root ?? "none"}; notice ${s.notice ?? "none"}`,
  );
  if (mode === "set") {
    const root = s.repository?.root;
    await s.setPreferences((p) => {
      const next: Preferences = { ...p, diffMode: "inline", sidebarWidth: 333, drawerWidth: 444 };
      return root
        ? withRepo(next, root, { branchFolders: ["tags", "heads/m6"], allLanes: true })
        : next;
    });
    devLog(`prefs: saved ${summary(appStore.getState().preferences)}`);
  }
  // The run script brings the window to the front with `open` after 1.5 s; an early exit would let
  // `open` start a second instance without the test environment.
  await new Promise((r) => setTimeout(r, 3000));
  devLog("prefs: exit");
  await devExit();
}
