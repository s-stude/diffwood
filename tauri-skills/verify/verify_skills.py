#!/usr/bin/env -S uv run --script
# /// script
# dependencies = ["pyyaml"]
# ///
"""Verify skills/tauridoc-* against docs/ and verify/manifest.json.

Checks:
  A. coverage   - every doc page is owned by exactly one skill; manifest, skills/ and TOC.md agree
  B. structure  - SKILL.md frontmatter valid (skill-creator quick_validate), name == dir, size limits
  C. references - each owned doc is copied byte-identical into <skill>/references/<doc path>
  D. links      - every relative link in SKILL.md / examples resolves; every reference is linked from SKILL.md
  E. provenance - code in examples/, scripts/, assets/ and SKILL.md code blocks comes from the skill's references
"""
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
SKILLS = ROOT / "skills"
MANIFEST = json.loads((ROOT / "verify" / "manifest.json").read_text())
VALIDATOR = Path.home() / ".claude/plugins/cache/claude-plugins-official/skill-creator/ad30d62cd52a/skills/skill-creator/scripts"
EXAMPLE_MIN_MATCH = 0.8
SKILLMD_MIN_MATCH = 0.6
MAX_SKILL_LINES = 500

errors, warnings = [], []
err = errors.append
warn = warnings.append


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def norm_lines(text):
    out = []
    for line in text.splitlines():
        s = re.sub(r"\s+", " ", line.strip())
        if len(s) < 6 or re.fullmatch(r"[\W_]+", s):
            continue
        if re.match(r"^(//|#|<!--|/\*|\*|--)", s):
            continue
        out.append(s)
    return out


def code_blocks(md):
    return re.findall(r"^(`{3,})[^\n]*\n(.*?)^\1\s*$", md, re.S | re.M)


def check_coverage():
    all_docs = sorted(str(p.relative_to(DOCS)) for p in DOCS.rglob("*.md") if p.name not in ("_urls.md", "TOC.md"))
    owners = {}
    for skill, spec in MANIFEST.items():
        if not skill.startswith("tauridoc-"):
            err(f"[A] manifest skill '{skill}' is not tauridoc-*")
        for d in spec["docs"]:
            owners.setdefault(d, []).append(skill)
    for d in all_docs:
        if d not in owners:
            err(f"[A] doc not owned by any skill: {d}")
    for d, s in owners.items():
        if len(s) > 1:
            err(f"[A] doc owned by several skills {s}: {d}")
        if not (DOCS / d).exists():
            err(f"[A] manifest lists missing doc: {d}")
    toc = (DOCS / "TOC.md").read_text()
    toc_docs = set(re.findall(r"^File: \[([^\]]+)\]", toc, re.M))
    for d in set(all_docs) ^ toc_docs:
        err(f"[A] TOC.md and docs/ disagree on: {d}")
    dirs = {p.name for p in SKILLS.iterdir() if p.is_dir()} if SKILLS.exists() else set()
    for s in set(MANIFEST) - dirs:
        err(f"[A] skill missing from skills/: {s}")
    for s in dirs - set(MANIFEST):
        err(f"[A] unexpected skill dir not in manifest: {s}")
    return len(all_docs)


def check_structure(skill, path):
    sys.path.insert(0, str(VALIDATOR))
    from quick_validate import validate_skill
    ok, msg = validate_skill(path)
    if not ok:
        err(f"[B] {skill}: {msg}")
        return None
    text = (path / "SKILL.md").read_text()
    fm = re.match(r"^---\n(.*?)\n---", text, re.S).group(1)
    name = re.search(r"^name:\s*(.+)$", fm, re.M).group(1).strip().strip("'\"")
    if name != skill:
        err(f"[B] {skill}: frontmatter name '{name}' != dir name")
    desc = re.search(r"^description:\s*(.+?)(?=^\w|\Z)", fm, re.M | re.S)
    if desc and len(desc.group(1).strip()) < 200:
        warn(f"[B] {skill}: description is short ({len(desc.group(1).strip())} chars)")
    n = text.count("\n")
    if n > MAX_SKILL_LINES:
        err(f"[B] {skill}: SKILL.md has {n} lines (> {MAX_SKILL_LINES})")
    return text


def check_references(skill, path, docs):
    for d in docs:
        dst = path / "references" / d
        if not dst.exists():
            err(f"[C] {skill}: missing reference {d}")
        elif sha(dst) != sha(DOCS / d):
            err(f"[C] {skill}: reference differs from docs/: {d}")
    owned = {f"references/{d}" for d in docs}
    for p in (path / "references").rglob("*") if (path / "references").exists() else []:
        if p.is_file() and str(p.relative_to(path)) not in owned:
            warn(f"[C] {skill}: extra file in references/ not from manifest: {p.relative_to(path)}")


def check_links(skill, path, text, docs):
    md_files = [path / "SKILL.md"] + [p for p in path.rglob("*.md") if "references" not in p.relative_to(path).parts and p.name != "SKILL.md"]
    for f in md_files:
        for target in re.findall(r"\]\(([^)\s]+)\)", f.read_text()):
            if re.match(r"^(https?:|mailto:|#)", target):
                continue
            if not (f.parent / target.split("#")[0]).exists():
                err(f"[D] {skill}: broken link in {f.relative_to(path)} -> {target}")
    for d in docs:
        if f"references/{d}" not in text:
            err(f"[D] {skill}: SKILL.md never mentions references/{d}")
    for sub in ("examples", "scripts", "assets"):
        for p in (path / sub).rglob("*") if (path / sub).exists() else []:
            if p.is_file() and str(p.relative_to(path)) not in text:
                warn(f"[D] {skill}: {p.relative_to(path)} is not mentioned in SKILL.md")


def check_provenance(skill, path, text, docs):
    source = set()
    for d in docs:
        source.update(norm_lines((DOCS / d).read_text()))
    source_blob = "\n".join(source)

    def ratio(lines):
        if not lines:
            return 1.0, []
        missing = [l for l in lines if l not in source and l not in source_blob]
        return 1 - len(missing) / len(lines), missing

    for sub in ("examples", "scripts", "assets"):
        for p in (path / sub).rglob("*") if (path / sub).exists() else []:
            if not p.is_file():
                continue
            body = p.read_text(errors="ignore")
            chunks = [b for _, b in code_blocks(body)] if p.suffix == ".md" else [body]
            lines = [l for c in chunks for l in norm_lines(c)]
            r, missing = ratio(lines)
            if r < EXAMPLE_MIN_MATCH:
                err(f"[E] {skill}: {p.relative_to(path)} only {r:.0%} of code lines found in references (e.g. {missing[:2]})")
    body = text.split("---", 2)[2]
    lines = [l for _, b in code_blocks(body) for l in norm_lines(b)]
    r, missing = ratio(lines)
    if r < SKILLMD_MIN_MATCH:
        warn(f"[E] {skill}: SKILL.md code blocks only {r:.0%} traceable to references (e.g. {missing[:2]})")


def main():
    total = check_coverage()
    rows = []
    for skill, spec in sorted(MANIFEST.items()):
        path = SKILLS / skill
        if not path.exists():
            continue
        text = check_structure(skill, path)
        check_references(skill, path, spec["docs"])
        if text is None:
            continue
        check_links(skill, path, text, spec["docs"])
        check_provenance(skill, path, text, spec["docs"])
        extras = sum(1 for sub in ("examples", "scripts", "assets") for p in (path / sub).rglob("*") if p.is_file()) if path.exists() else 0
        rows.append(f"  {skill:30} refs={len(spec['docs']):3}  SKILL.md={text.count(chr(10)):4} lines  examples/scripts/assets={extras}")
    print(f"docs pages: {total}  skills in manifest: {len(MANIFEST)}  owned docs: {sum(len(s['docs']) for s in MANIFEST.values())}")
    print("\n".join(rows))
    for w in warnings:
        print("WARN ", w)
    for e in errors:
        print("ERROR", e)
    print(f"\n{len(errors)} errors, {len(warnings)} warnings")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
