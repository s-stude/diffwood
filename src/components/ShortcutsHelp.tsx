import Modal from "./Modal";
import { SHORTCUT_GROUPS } from "./shortcutList";

export default function ShortcutsHelp({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Keyboard Shortcuts" onClose={onClose}>
      <div className="px-4 pt-1 pb-3">
        {SHORTCUT_GROUPS.map((g) => (
          <section key={g.title} className="mt-3">
            <h3 className="mb-1 text-[11px] font-semibold text-mute">{g.title}</h3>
            <dl className="grid grid-cols-[150px_1fr] gap-x-4 gap-y-1 text-[12.5px]">
              {g.rows.map((r) => (
                <div key={r.keys + r.label} className="contents">
                  <dt className="font-mono text-[12px] whitespace-nowrap">{r.keys}</dt>
                  <dd>{r.label}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  );
}
