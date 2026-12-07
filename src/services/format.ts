const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "Dec 7" in the current year, "Dec 7, 2019" before (local time).
export function shortDate(seconds: number, now: Date = new Date()): string {
  const d = new Date(seconds * 1000);
  const day = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  return d.getFullYear() === now.getFullYear() ? day : `${day}, ${d.getFullYear()}`;
}

// Full local date and time, for the title of a date cell.
export function fullDate(seconds: number): string {
  const d = new Date(seconds * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

// The message after its first paragraph (the subject is the list row's `%s`).
export function messageBody(message: string): string {
  const at = message.indexOf("\n\n");
  return at < 0 ? "" : message.slice(at + 2).replace(/^\n+/, "");
}
