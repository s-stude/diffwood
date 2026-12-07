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

// The message after its first paragraph (the subject is the list row's `%s`). As Git does, a
// paragraph ends at a blank line, and a line of only whitespace (also "\r") is blank.
export function messageBody(message: string): string {
  const lines = message.split("\n");
  const blank = (l: string) => /^[ \t\r\f\v]*$/.test(l);
  let i = 0;
  while (i < lines.length && blank(lines[i])) i++;
  while (i < lines.length && !blank(lines[i])) i++;
  while (i < lines.length && blank(lines[i])) i++;
  return lines.slice(i).join("\n").trimEnd();
}
