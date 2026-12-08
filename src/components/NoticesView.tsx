import { useEffect, useState } from "react";
import { thirdPartyNotices, toAppError } from "../services/git";
import Modal from "./Modal";

type Props = { onClose: () => void; load?: () => Promise<string> };

// Help → Third-Party Notices: the text bundled in the app (works offline).
export default function NoticesView({ onClose, load = thirdPartyNotices }: Props) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    load().then(
      (t) => live && setText(t),
      (err) => live && setError(toAppError(err, "The notices could not be read.").message),
    );
    return () => {
      live = false;
    };
  }, [load]);
  return (
    <Modal title="Third-Party Notices" onClose={onClose} wide>
      {error ? (
        <div role="alert" className="px-4 py-3 text-delfg">
          {error}
        </div>
      ) : text === null ? (
        <div className="px-4 py-3 text-mute">Loading…</div>
      ) : (
        <pre
          tabIndex={0}
          className="px-4 py-3 font-mono text-[11.5px] leading-[16px] break-words whitespace-pre-wrap select-text"
        >
          {text}
        </pre>
      )}
    </Modal>
  );
}
