// Source: references/plugin/file-system.md (Files section)
import {
  writeTextFile,
  readTextFile,
  readTextFileLines,
  open,
  mkdir,
  exists,
  BaseDirectory,
} from '@tauri-apps/plugin-fs';

const contents = JSON.stringify({ notifications: true });
await writeTextFile('config.json', contents, {
  baseDir: BaseDirectory.AppConfig,
});

const configToml = await readTextFile('config.toml', {
  baseDir: BaseDirectory.AppConfig,
});

const lines = await readTextFileLines('app.logs', {
  baseDir: BaseDirectory.AppLog,
});
for await (const line of lines) {
  console.log(line);
}

const file = await open('foo/bar.txt', {
  write: true,
  create: true,
  baseDir: BaseDirectory.AppData,
});
await file.write(new TextEncoder().encode('world'));
await file.close();

await mkdir('images', {
  baseDir: BaseDirectory.AppLocalData,
});

const tokenExists = await exists('token', {
  baseDir: BaseDirectory.AppLocalData,
});
