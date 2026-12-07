import { X } from "lucide-react";

type Props = { text: string; onDismiss: () => void };

export default function Notice({ text, onDismiss }: Props) {
  return (
    <div
      role="status"
      className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-md border border-line bg-win py-1.5 pr-1.5 pl-3 text-[12.5px] shadow-[0_8px_24px_-8px_rgba(0,0,0,.25)]"
    >
      <span>{text}</span>
      <button
        type="button"
        onClick={onDismiss}
        title="Dismiss"
        className="flex h-5 w-5 items-center justify-center rounded text-mute hover:bg-[#f0f1f3]"
      >
        <X size={12} />
      </button>
    </div>
  );
}
