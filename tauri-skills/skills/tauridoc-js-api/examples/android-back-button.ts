// Handle the Android back button - from references/reference/javascript/api/namespaceapp.md
import { onBackButtonPress } from '@tauri-apps/api/app';
import { exit } from '@tauri-apps/api/app';

const listener = await onBackButtonPress(({ canGoBack }) => {
  if (canGoBack) {
    window.history.back();
  } else {
    void exit(0);
  }
});

// stop handling the back button
await listener.unregister();
