import { describe, expect, it } from "vitest";
import { fullDate, shortDate, messageBody } from "./format";

const at = (y: number, m: number, d: number, h = 12, min = 0, s = 0) =>
  new Date(y, m - 1, d, h, min, s).getTime() / 1000;

describe("shortDate", () => {
  const now = new Date(2026, 11, 7, 18, 0);

  it("shows month and day in the current year", () => {
    expect(shortDate(at(2026, 12, 7), now)).toBe("Dec 7");
    expect(shortDate(at(2026, 1, 1, 0, 0, 0), now)).toBe("Jan 1");
  });

  it("adds the year before the current year", () => {
    expect(shortDate(at(2019, 3, 15), now)).toBe("Mar 15, 2019");
    expect(shortDate(at(2025, 12, 31, 23, 59, 59), now)).toBe("Dec 31, 2025");
  });
});

describe("fullDate", () => {
  it("is the local date and time", () => {
    expect(fullDate(at(2026, 2, 3, 4, 5, 6))).toBe("2026-02-03 04:05:06");
  });
});

describe("messageBody (batch 2 review)", () => {
  it("is the text after the first paragraph, as Git splits %s and %b", () => {
    expect(messageBody("Subject")).toBe("");
    expect(messageBody("Subject\n\nBody\n\nMore")).toBe("Body\n\nMore");
    expect(messageBody("Two line\nsubject\n\nBody")).toBe("Body");
  });

  it("keeps the body after a CRLF or a whitespace-only separator line", () => {
    expect(messageBody("Subject\r\n\r\nBody must stay visible.\r\n")).toBe(
      "Body must stay visible.",
    );
    expect(messageBody("Subject\n \nBody must stay visible.\n")).toBe("Body must stay visible.");
    expect(messageBody("\n\nSubject\n\t\nBody")).toBe("Body");
  });

  it("does not take a line with U+FEFF as blank (Git's whitespace is ASCII)", () => {
    expect(messageBody("Subject\n\ufeff\nBody")).toBe("");
  });
});
