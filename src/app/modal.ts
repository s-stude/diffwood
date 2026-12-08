import { createStore, useStore } from "zustand";

// The panel over the app (docs/plans/completed/m6-desktop.md, Design → Modal frame). While one is open the
// page key handlers return at once and the menu commands that change a hidden view do nothing.
export type ModalKind = "shortcuts" | "notices";

type ModalState = {
  kind: ModalKind | null;
  open: (kind: ModalKind) => void;
  toggle: (kind: ModalKind) => void;
  close: () => void;
};

export const modalStore = createStore<ModalState>()((set, get) => ({
  kind: null,
  open: (kind) => set({ kind }),
  toggle: (kind) => set({ kind: get().kind === kind ? null : kind }),
  close: () => set({ kind: null }),
}));

export function isModalOpen(): boolean {
  return modalStore.getState().kind !== null;
}

export function useModal(): ModalKind | null {
  return useStore(modalStore, (s) => s.kind);
}
