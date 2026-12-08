import { useEffect, useState } from "react";
import TitleBar from "../../components/TitleBar";
import { PRODUCT_NAME } from "../../app/product";

type Props = {
  path: string;
  onCancel: () => void;
  onChooseAnother: () => void;
};

const HINT_DELAY_MS = 1500;

// A first read in a protected folder (Documents, Desktop, Downloads) can wait for a macOS access question.
export default function OpeningView({ path, onCancel, onChooseAnother }: Props) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), HINT_DELAY_MS);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="flex h-full flex-col">
      <TitleBar title={PRODUCT_NAME} />
      <main className="flex flex-1 flex-col items-center justify-center pb-16 text-center">
        <div className="text-mute">Opening repository…</div>
        <div className="mt-1 max-w-[520px] truncate font-medium" title={path}>
          {path}
        </div>
        {slow ? (
          <>
            <p role="status" className="mt-4 max-w-[400px] text-[12.5px] text-mute">
              macOS may ask for access to this folder. If it asks, choose Allow: {PRODUCT_NAME} only
              reads the repository.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="h-7 rounded-md border border-line bg-win px-3 hover:bg-[#f6f6f7]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onChooseAnother}
                className="h-7 rounded-md border border-line bg-win px-3 hover:bg-[#f6f6f7]"
              >
                Choose another folder…
              </button>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
