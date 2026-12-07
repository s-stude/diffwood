// Source: references/plugin/store.md
import { load } from '@tauri-apps/plugin-store';

// note that the options will be ignored if a `Store` with that path has already been created
const store = await load('store.json', { autoSave: false });

await store.set('some-key', { value: 5 });

const val = await store.get<{ value: number }>('some-key');
console.log(val); // { value: 5 }

await store.save();
