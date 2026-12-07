// Source: references/plugin/file-system.md (Watching changes). Requires the `watch` Cargo feature.
import { watch, watchImmediate, BaseDirectory } from '@tauri-apps/plugin-fs';

await watch(
  'app.log',
  (event) => {
    console.log('app.log event', event);
  },
  {
    baseDir: BaseDirectory.AppLog,
    delayMs: 500,
  }
);

await watchImmediate(
  'logs',
  (event) => {
    console.log('logs directory event', event);
  },
  {
    baseDir: BaseDirectory.AppLog,
    recursive: true,
  }
);
