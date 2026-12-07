// Frontend side of command-complete.rs - from references/develop/calling-rust.md
import { invoke } from '@tauri-apps/api/core';

invoke('my_custom_command', {
  number: 42,
})
  .then((res) =>
    console.log(`Message: ${res.message}, Other Val: ${res.other_val}`)
  )
  .catch((e) => console.error(e));
