import { sidebarWidthFor } from "../app/preferences";
import { appStore } from "../app/store";
import ResizeHandle from "../views/history/ResizeHandle";

// The handle on the sidebar's right edge: moves change the width in memory, pointer up saves it.
export default function SidebarHandle({
  width,
  reserved = 0,
}: {
  width: number;
  reserved?: number;
}) {
  return (
    <ResizeHandle
      side="right"
      label="Resize sidebar"
      width={width}
      clamp={(w) => sidebarWidthFor(w, window.innerWidth, reserved)}
      onResize={(sidebarWidth) =>
        appStore.getState().previewPreferences((p) => ({ ...p, sidebarWidth }))
      }
      onEnd={(sidebarWidth) =>
        void appStore.getState().setPreferences((p) => ({ ...p, sidebarWidth }))
      }
    />
  );
}
