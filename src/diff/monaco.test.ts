import { describe, expect, it } from "vitest";
import { languageFor } from "./monaco";

const languages = [
  { id: "typescript", extensions: [".ts", ".tsx"] },
  { id: "javascript", extensions: [".js"] },
  { id: "dockerfile", extensions: [".dockerfile"], filenames: ["Dockerfile"] },
  { id: "xml", extensions: [".xml", ".d.xml"] },
];

describe("languageFor", () => {
  it("uses the file name, then the longest extension, else plain text", () => {
    expect(languageFor(languages, "src/app/Main.TSX")).toBe("typescript");
    expect(languageFor(languages, "Dockerfile")).toBe("dockerfile");
    expect(languageFor(languages, "x/a.d.xml")).toBe("xml");
    expect(languageFor(languages, "README")).toBe("plaintext");
    expect(languageFor(languages, "dir.ts/file")).toBe("plaintext");
  });
});
