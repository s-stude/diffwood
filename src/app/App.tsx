import { useEffect, useMemo } from "react";
import { homeDir } from "@tauri-apps/api/path";
import Notice from "../components/Notice";
import NoticesView from "../components/NoticesView";
import ShortcutsHelp from "../components/ShortcutsHelp";
import TitleBar from "../components/TitleBar";
import { devAutoScroll, devLog, devMenuEvent, devRefreshSeconds } from "../services/git";
import { displayPath } from "../services/paths";
import OpeningView from "../views/welcome/OpeningView";
import WelcomeView from "../views/welcome/WelcomeView";
import AppShell from "./AppShell";
import { currentHistory } from "./currentHistory";
import { useCloseTabEvent } from "./closeTabEvent";
import { startKeyLog } from "./keyLog";
import { runDevPrefs } from "./devPrefs";
import { claimHistoryEpoch, currentTabs } from "./historyMount";
import { menuHandlers } from "./menuActions";
import { useMenuEvents } from "./menuEvents";
import { modalStore, useModal } from "./modal";
import { onAppKey } from "./shortcuts";
import { appStore, useApp } from "./store";
import { PRODUCT_NAME } from "./product";

export default function App() {
  const starting = useApp((s) => s.starting);
  const opening = useApp((s) => s.opening);
  const repository = useApp((s) => s.repository);
  const welcomeError = useApp((s) => s.welcomeError);
  const busy = useApp((s) => s.busy);
  const recent = useApp((s) => s.recent);
  const home = useApp((s) => s.home);
  const notice = useApp((s) => s.notice);
  const chooseAndOpen = useApp((s) => s.chooseAndOpen);
  const openPath = useApp((s) => s.openPath);
  const dismissNotice = useApp((s) => s.dismissNotice);

  useEffect(() => {
    homeDir()
      .then((h) => appStore.getState().setHome(h))
      .catch(() => appStore.getState().setHome(null));
    void claimHistoryEpoch();
    void startKeyLog();
    void appStore.getState().startup();
    void runDevPrefs();
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    let stopped = false;
    void devRefreshSeconds().then((n) => {
      if (n > 0 && !stopped)
        timer = setInterval(() => {
          const store = currentHistory.getState().store;
          if (store && !store.getState().loadingRefs) void store.getState().refresh();
        }, n * 1000);
    });
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => onAppKey(e, { tabs: currentTabs });
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useCloseTabEvent(currentTabs);
  const handlers = useMemo(
    () =>
      menuHandlers({
        chooseAndOpen: () => appStore.getState().chooseAndOpen(),
        history: () => currentHistory.getState().store,
      }),
    [],
  );
  useMenuEvents(handlers);
  const modal = useModal();

  // Dev mode `menu:<event>` (GITVIEW_AUTOSCROLL): Rust sends the event of a menu item 2 s after the
  // start, as the menu item does.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    void devAutoScroll().then((m) => {
      if (m?.mode !== "menu") return;
      const state = () => {
        const h = currentHistory.getState().store?.getState();
        return `modal ${modalStore.getState().kind ?? "none"}; history session ${h?.session?.session.seq ?? "none"}`;
      };
      timer = setTimeout(() => {
        devLog(`menu: before ${m.event}: ${state()}`);
        void devMenuEvent(m.event);
        timer = setTimeout(() => devLog(`menu: after ${m.event}: ${state()}`), 1500);
      }, 2000);
    });
    return () => clearTimeout(timer);
  }, []);

  let screen;
  // The workspace waits for the saved settings: its stores start with the saved preferences
  // (an open made during the load shows the startup screen until then).
  if (repository && !starting) screen = <AppShell repository={repository} />;
  else if (opening)
    screen = (
      <OpeningView
        path={displayPath(opening, home)}
        onCancel={() => appStore.getState().cancelOpening()}
        onChooseAnother={() => void chooseAndOpen()}
      />
    );
  else if (starting) screen = <TitleBar title={PRODUCT_NAME} />;
  else
    screen = (
      <WelcomeView
        error={welcomeError?.message}
        busy={busy}
        recent={recent.map((root) => ({ root, label: displayPath(root, home) }))}
        onChoose={() => void chooseAndOpen()}
        onOpenRecent={(root) => void openPath(root)}
      />
    );

  return (
    <>
      {screen}
      {notice ? <Notice text={notice} onDismiss={dismissNotice} /> : null}
      {modal === "shortcuts" ? (
        <ShortcutsHelp onClose={() => modalStore.getState().close()} />
      ) : null}
      {modal === "notices" ? <NoticesView onClose={() => modalStore.getState().close()} /> : null}
    </>
  );
}
