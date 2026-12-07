// Source: plugin/deep-linking.md
import { getCurrent, onOpenUrl } from '@tauri-apps/plugin-deep-link';

const startUrls = await getCurrent();
if (startUrls) {
  // App was likely started via a deep link
  // Note that getCurrent's return value will also get updated every time onOpenUrl gets triggered.
}

await onOpenUrl((urls) => {
  console.log('deep link:', urls);
});
