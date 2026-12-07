import type { ReactNode } from "react";

export const TITLE_BAR_HEIGHT = 38;
const TRAFFIC_LIGHTS_WIDTH = 78;

type Props = {
  children?: ReactNode;
  title?: string;
};

// data-tauri-drag-region works only on the element that has it, so every passive child gets it too.
export default function TitleBar({ children, title }: Props) {
  return (
    <div
      data-tauri-drag-region
      className="flex shrink-0 items-center border-b border-[#ececee] bg-bar"
      style={{ height: TITLE_BAR_HEIGHT }}
    >
      <div
        data-tauri-drag-region
        className="h-full shrink-0"
        style={{ width: TRAFFIC_LIGHTS_WIDTH }}
      />
      {title !== undefined ? (
        <div
          data-tauri-drag-region
          className="flex-1 text-center text-[13px] font-semibold text-[#3d4148]"
          style={{ marginRight: TRAFFIC_LIGHTS_WIDTH }}
        >
          {title}
        </div>
      ) : (
        children
      )}
    </div>
  );
}
