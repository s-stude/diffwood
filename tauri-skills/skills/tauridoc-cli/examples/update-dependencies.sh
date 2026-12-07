#!/bin/sh
# Source: develop/updating-dependencies.md
# Check and update the npm side (use yarn/pnpm equivalents from the reference if needed)
npm outdated @tauri-apps/cli
npm install @tauri-apps/cli@latest @tauri-apps/api@latest

# After editing tauri / tauri-build versions in src-tauri/Cargo.toml:
cd src-tauri
cargo update
