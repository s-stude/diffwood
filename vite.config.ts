/// <reference types="vitest/config" />
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const host = process.env.TAURI_DEV_HOST;

// The module ids of the build output (main bundle and workers), for the third-party notices
// (scripts/third-party-notices.mjs): written to dist/.modules.json when the main build ends.
const outputModules = new Set<string>();
function collectModules(): Plugin {
  return {
    name: "gitview-output-modules",
    apply: "build",
    generateBundle(_options, bundle) {
      for (const item of Object.values(bundle)) {
        if (item.type !== "chunk") continue;
        for (const id of item.moduleIds ?? Object.keys(item.modules ?? {})) outputModules.add(id);
      }
    },
  };
}
function writeModules(): Plugin {
  let outDir = "dist";
  return {
    name: "gitview-output-modules-file",
    apply: "build",
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
    },
    writeBundle() {
      const ids = [...outputModules].map((id) => id.replace(/\0/g, "")).sort();
      writeFileSync(join(outDir, ".modules.json"), JSON.stringify(ids, null, 1) + "\n");
    },
  };
}

export default defineConfig(() => ({
  plugins: [react(), tailwindcss(), collectModules(), writeModules()],
  worker: { plugins: () => [collectModules()] },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
  },
  build: {
    target: "safari16.4",
    // No data: URLs: the strict CSP (`font-src 'self'`) blocks inlined font subsets.
    assetsInlineLimit: 0,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.mjs"],
  },
}));
