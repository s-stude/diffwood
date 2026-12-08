import { useEffect, useState } from "react";

export const LOADING_DELAY = 150;

// True once `on` has stayed true for `ms`, so a short load shows no "Loading…" flash.
export function useDelayed(on: boolean, ms: number) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setShown(true), ms);
    return () => {
      clearTimeout(t);
      setShown(false);
    };
  }, [on, ms]);
  return on && shown;
}
