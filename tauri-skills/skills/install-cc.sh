#!/bin/sh
# Usage: ./install-cc.sh [PROJECT_DIR]
# Symlinks every skill folder next to this script into PROJECT_DIR/.claude/skills, one link per skill.
# PROJECT_DIR defaults to the git root of the current directory (or the current directory).
set -e

src="$(cd "$(dirname "$0")" && pwd -P)"

if [ -n "$1" ]; then
  project="$(cd "$1" && pwd -P)"
else
  project="$(git rev-parse --show-toplevel 2>/dev/null || pwd -P)"
fi

skills_dir="$project/.claude/skills"

# older setup linked the whole skills dir; switch to a real dir
if [ -L "$skills_dir" ]; then
  if [ "$(cd "$skills_dir" && pwd -P)" = "$src" ]; then
    echo "Unlinking $skills_dir -> $(readlink "$skills_dir")"
    rm "$skills_dir"
  else
    echo "Error: $skills_dir is a symlink to $(readlink "$skills_dir"); remove it manually first" >&2
    exit 1
  fi
fi

mkdir -p "$skills_dir"

installed=0 skipped=0 failed=0
for dir in "$src"/*/; do
  dir="${dir%/}"
  [ -L "$dir" ] && continue
  [ -f "$dir/SKILL.md" ] || continue
  name="$(basename "$dir")"
  dest="$skills_dir/$name"

  if [ -L "$dest" ]; then
    if [ "$(readlink "$dest")" = "$dir" ]; then
      skipped=$((skipped + 1))
      continue
    fi
    echo "Replacing $dest -> $(readlink "$dest")"
    rm "$dest"
  elif [ -e "$dest" ]; then
    echo "Error: $dest exists and is not a symlink; skipping" >&2
    failed=$((failed + 1))
    continue
  fi

  ln -s "$dir" "$dest"
  echo "Installed $name"
  installed=$((installed + 1))
done

echo "installed: $installed, already installed: $skipped, failed: $failed -> $skills_dir"
[ "$failed" -eq 0 ]
