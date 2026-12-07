// Streaming values from Rust with Channel - from references/reference/javascript/api/namespacecore.md
import { Channel, invoke } from '@tauri-apps/api/core';

const onEvent = new Channel<string>();
onEvent.onmessage = (message) => {
  console.log(`got download event ${message}`);
};

await invoke('download', { url: 'https://tauri.app', onEvent });
