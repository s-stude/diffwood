#!/usr/bin/env python3
"""Refresh helper for docs/ and skills/*/references/.

  python3 tools/refresh.py diff  <new-crawl-dir>   compare a fresh crawl with docs/, list affected skills
  python3 tools/refresh.py apply <new-crawl-dir>   copy the fresh crawl into docs/ (keeps docs/TOC.md)
  python3 tools/refresh.py sync                    copy docs/ pages into skills/<skill>/references/ per verify/manifest.json
"""
import filecmp
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
SKILLS = ROOT / "skills"
MANIFEST = json.loads((ROOT / "verify" / "manifest.json").read_text())
KEEP = {"TOC.md"}
META = {"TOC.md", "_urls.md"}


def pages(base):
    return {str(p.relative_to(base)) for p in base.rglob("*.md") if p.name not in META}


def owner_map():
    return {d: s for s, spec in MANIFEST.items() for d in spec["docs"]}


def diff(new):
    old_pages, new_pages = pages(DOCS), pages(new)
    added = sorted(new_pages - old_pages)
    removed = sorted(old_pages - new_pages)
    changed = sorted(p for p in old_pages & new_pages if not filecmp.cmp(DOCS / p, new / p, shallow=False))
    owners = owner_map()
    print(f"pages: {len(old_pages)} -> {len(new_pages)}  added {len(added)}  removed {len(removed)}  changed {len(changed)}\n")
    for title, items in (("ADDED (assign in verify/manifest.json)", added), ("REMOVED (drop from manifest)", removed), ("CHANGED", changed)):
        if items:
            print(title)
            for p in items:
                print(f"  {p:70} {owners.get(p, '-')}")
            print()
    affected = sorted({owners[p] for p in removed + changed if p in owners})
    print("skills to review:", ", ".join(affected) if affected else "none")
    (ROOT / "verify" / "out").mkdir(exist_ok=True)
    (ROOT / "verify" / "out" / "refresh_diff.json").write_text(json.dumps(
        {"added": added, "removed": removed, "changed": changed, "affected_skills": affected}, indent=1))


def apply(new):
    for p in pages(DOCS) - pages(new):
        (DOCS / p).unlink()
    for p in pages(new):
        dst = DOCS / p
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(new / p, dst)
    if (new / "_urls.md").exists():
        shutil.copy2(new / "_urls.md", DOCS / "_urls.md")
    for d in sorted(DOCS.rglob("*"), reverse=True):
        if d.is_dir() and not any(d.iterdir()):
            d.rmdir()
    print(f"docs/ now has {len(pages(DOCS))} pages (TOC.md untouched)")


def sync():
    copied = 0
    for skill, spec in MANIFEST.items():
        ref = SKILLS / skill / "references"
        wanted = set(spec["docs"])
        for d in wanted:
            src, dst = DOCS / d, ref / d
            if not src.exists():
                print(f"missing in docs/: {d} ({skill})")
                continue
            if not dst.exists() or not filecmp.cmp(src, dst, shallow=False):
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(src, dst)
                copied += 1
                print(f"updated {skill}/references/{d}")
        if ref.exists():
            for p in ref.rglob("*.md"):
                if str(p.relative_to(ref)) not in wanted:
                    p.unlink()
                    print(f"removed {skill}/references/{p.relative_to(ref)}")
    print(f"{copied} reference files updated")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd in ("diff", "apply") and len(sys.argv) == 3:
        {"diff": diff, "apply": apply}[cmd](Path(sys.argv[2]).resolve())
    elif cmd == "sync":
        sync()
    else:
        print(__doc__)
        sys.exit(1)
