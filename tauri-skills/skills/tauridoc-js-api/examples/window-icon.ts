// Load an image and set it as the window icon (needs tauri feature "image-png") - from references/reference/javascript/api/namespaceimage.md
import { Image } from '@tauri-apps/api/image';
import { getCurrentWindow } from '@tauri-apps/api/window';

const icon = await Image.fromPath('icons/icon.png');
await getCurrentWindow().setIcon(icon);
await icon.close();
