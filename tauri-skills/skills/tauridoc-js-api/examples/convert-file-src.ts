// Show a local file in the webview (needs asset-protocol.tauri.conf.json) - from references/reference/javascript/api/namespacecore.md
import { downloadDir, join } from '@tauri-apps/api/path';
import { convertFileSrc } from '@tauri-apps/api/core';
const downloads = await downloadDir();
const filePath = await join(downloads, 'photo.png');
const assetUrl = convertFileSrc(filePath);

const image = document.getElementById('my-image') as HTMLImageElement;
image.src = assetUrl;
