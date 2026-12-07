// Wrapping a Rust resource id in a Resource subclass - from references/reference/javascript/api/namespacecore.md
// Use with `await using db = await DatabaseHandle.open('test.db');` (sync `using` does not work).
import { Resource, invoke } from '@tauri-apps/api/core';

export class DatabaseHandle extends Resource {
  static async open(path: string): Promise<DatabaseHandle> {
    const rid: number = await invoke('open_db', { path });
    return new DatabaseHandle(rid);
  }

  async execute(sql: string): Promise<void> {
    await invoke('execute_sql', { rid: this.rid, sql });
  }
}
