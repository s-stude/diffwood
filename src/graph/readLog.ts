/// <reference types="node" />
// Test helper for the benchmark: the commits of a real repository, as the app would get them.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Commit } from "../services/types";

// As `isolated_env` in src-tauri/src/git/runner.rs: no inherited GIT_* variable may select
// another repository, and no read may write.
export function isolatedEnv(parent: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(parent)) {
    if (!k.startsWith("GIT_") && k !== "LANG" && k !== "LANGUAGE" && k !== "LC_ALL") env[k] = v;
  }
  return {
    ...env,
    GIT_OPTIONAL_LOCKS: "0",
    GIT_NO_LAZY_FETCH: "1",
    GIT_TERMINAL_PROMPT: "0",
    LC_ALL: "C",
  };
}

export function readLog(dir: string, parentEnv: NodeJS.ProcessEnv = process.env): Commit[] {
  const env = isolatedEnv(parentEnv);
  const git = (args: string[]) =>
    execFileSync("git", ["-C", dir, ...args], { maxBuffer: 1 << 30, env }).toString("utf8");
  const out = git([
    "log",
    "-z",
    "--topo-order",
    "--format=tformat:%H%x00%P%x00%aN%x00%at%x00%s",
    "HEAD",
    "--",
  ]);
  const f = out.split("\0");
  // Relative to `dir`, or absolute from a linked worktree; only the final newline is Git's.
  const file = resolve(dir, git(["rev-parse", "--git-path", "shallow"]).replace(/\n$/, ""));
  const shallow = new Set(
    existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean) : [],
  );
  const commits: Commit[] = [];
  for (let i = 0; i + 5 <= f.length; i += 5) {
    const parents = f[i + 1] ? f[i + 1].split(" ") : [];
    const c: Commit = {
      oid: f[i],
      parents,
      author: f[i + 2],
      time: Number(f[i + 3]),
      subject: f[i + 4],
    };
    if (parents.length === 0 && shallow.has(c.oid)) c.boundary = true;
    commits.push(c);
  }
  return commits;
}
