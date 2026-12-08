import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PRODUCT_NAME } from "./product";

describe("product name", () => {
  it("equals productName and the window title in tauri.conf.json, and the HTML title", () => {
    const conf = JSON.parse(
      readFileSync(resolve(__dirname, "../../src-tauri/tauri.conf.json"), "utf8"),
    );
    expect(conf.productName).toBe(PRODUCT_NAME);
    expect(conf.app.windows[0].title).toBe(PRODUCT_NAME);
    expect(conf.identifier).not.toMatch(/\.app$/);
    const html = readFileSync(resolve(__dirname, "../../index.html"), "utf8");
    expect(html).toContain(`<title>${PRODUCT_NAME}</title>`);
  });
});
