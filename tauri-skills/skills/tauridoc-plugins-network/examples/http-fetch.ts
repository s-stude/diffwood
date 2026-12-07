// Source: references/plugin/http-client.md, references/reference/javascript/http.md
import { fetch } from '@tauri-apps/plugin-http';

const response = await fetch('http://test.tauri.app/data.json', {
  method: 'GET',
});
console.log(response.status); // e.g. 200
console.log(response.statusText); // e.g. "OK"
const jsonData = await response.json();
