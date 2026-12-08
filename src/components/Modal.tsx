import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

type Props = { title: string; onClose: () => void; children: ReactNode; wide?: boolean };

const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

// The frame of the panels over the app (docs/plans/completed/m6-desktop.md, Design → Modal frame): focus on
// the close button, Tab and ⇧Tab stay inside, focus goes back on close; the backdrop takes the
// pointer and a click on it closes; the app root is inert while the panel is open. Esc is handled
// here and stops at the panel, so it never reaches the page key handlers.
export default function Modal({ title, onClose, children, wide = false }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.getElementById("root");
    const wasInert = root?.inert ?? false;
    if (root) root.inert = true;
    closeButton.current?.focus();
    return () => {
      if (root) root.inert = wasInert;
      if (before && before.isConnected) before.focus();
      else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    };
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !panel.current) return;
    const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.shiftKey && (at <= 0 || at === -1)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (at === items.length - 1 || at === -1)) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[rgba(17,24,39,.28)]"
      data-testid="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={onKeyDown}
        className={`flex max-h-[80vh] flex-col rounded-lg border border-line bg-win shadow-[0_16px_48px_-12px_rgba(0,0,0,.35)] ${
          wide ? "w-[680px]" : "w-[440px]"
        } max-w-[calc(100vw-48px)]`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line px-4 py-2.5">
          <h2 className="text-[13px] font-semibold">{title}</h2>
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            title="Close"
            aria-label="Close"
            className="flex h-6 w-6 items-center justify-center rounded text-mute hover:bg-[#f0f1f3] focus-visible:ring-2 focus-visible:ring-[#2f6fdb66]"
          >
            <X size={14} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
