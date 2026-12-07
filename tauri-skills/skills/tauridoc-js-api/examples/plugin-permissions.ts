// Mobile plugin permission checks and plugin event listeners (for plugin authors)
// From references/reference/javascript/api/namespacecore.md
import { addPluginListener, requestPermissions, type PermissionState } from '@tauri-apps/api/core';

interface Permissions {
  camera: PermissionState
}

const status = await requestPermissions<Permissions>('barcode-scanner');
if (status.camera !== 'granted') {
  throw new Error('camera permission denied');
}

interface ScanEvent {
  value: string
}

const listener = await addPluginListener<ScanEvent>(
  'barcode-scanner',
  'scan',
  (payload) => console.log('scanned', payload.value)
);

// stop listening when the scanner screen is closed
await listener.unregister();
