import { useEffect } from "react";
import { homeDir } from "@tauri-apps/api/path";
import WelcomeView from "../views/welcome/WelcomeView";
import AppShell from "./AppShell";
import { appStore, useApp } from "./store";

export default function App() {
  const repository = useApp((s) => s.repository);
  const welcomeError = useApp((s) => s.welcomeError);
  const busy = useApp((s) => s.busy);
  const chooseAndOpen = useApp((s) => s.chooseAndOpen);

  useEffect(() => {
    homeDir()
      .then((home) => appStore.getState().setHome(home))
      .catch(() => appStore.getState().setHome(null));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        if (!appStore.getState().busy) void appStore.getState().chooseAndOpen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (repository) return <AppShell repository={repository} />;
  return (
    <WelcomeView error={welcomeError?.message} busy={busy} onChoose={() => void chooseAndOpen()} />
  );
}
