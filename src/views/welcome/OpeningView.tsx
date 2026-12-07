import { useEffect, useState } from "react";
import TitleBar from "../../components/TitleBar";

type Props = { path: string };

const HINT_DELAY_MS = 1500;

// The first read of a protected folder (Documents, Desktop, Downloads) waits for the macOS access question.
export default function OpeningView({ path }: Props) {
  const [showHint, setShowHint] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShowHint(true), HINT_DELAY_MS);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="flex h-full flex-col">
      <TitleBar title="GitView" />
      <main className="flex flex-1 flex-col items-center justify-center pb-16 text-center">
        <div className="text-mute">Opening</div>
        <div className="mt-1 max-w-[520px] truncate font-medium" title={path}>
          {path}
        </div>
        {showHint ? (
          <p role="status" className="mt-4 max-w-[380px] text-[12.5px] text-mute">
            If macOS asks for access to this folder, choose Allow. GitView only reads the
            repository.
          </p>
        ) : null}
      </main>
    </div>
  );
}
