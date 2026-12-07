// Source: references/plugin/sql.md, references/reference/javascript/sql.md (SQLite / Postgres "$1" placeholders; MySQL uses "?")
import Database from '@tauri-apps/plugin-sql';

const db = await Database.load('sqlite:test.db');

const result = await db.execute(
  'INSERT into todos (id, title, status) VALUES ($1, $2, $3)',
  [todos.id, todos.title, todos.status]
);

const rows = await db.select(
   "SELECT * from todos WHERE id = $1", [ id ]
);

const success = await db.close()
