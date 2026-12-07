#!/usr/bin/env sh
# Source: references/distribute/windows-installer.md (Build Windows apps on Linux and macOS)
# Produces an NSIS -setup.exe on a macOS host. On Ubuntu replace the brew lines with:
#   sudo apt install nsis
#   sudo apt install lld llvm
set -e
brew install nsis
brew install llvm
# add /opt/homebrew/opt/llvm/bin to $PATH as suggested in the install output
rustup target add x86_64-pc-windows-msvc
cargo install --locked cargo-xwin
cargo tauri build --runner cargo-xwin --target x86_64-pc-windows-msvc
# output: target/x86_64-pc-windows-msvc/release/bundle/nsis/
