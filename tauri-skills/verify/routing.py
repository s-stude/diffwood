#!/usr/bin/env -S uv run --script
# /// script
# dependencies = ["pyyaml"]
# ///
"""Routing test: can a model pick the right tauridoc-* skill from name+description alone?

  python3 verify/routing.py prepare   -> writes verify/out/catalog.md and verify/out/queries.json (no answers)
  python3 verify/routing.py score     -> reads verify/out/picks.json [{"id": n, "skill": "..."}] and scores it
"""
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "verify" / "out"
EVAL = json.loads((ROOT / "verify" / "routing_eval.json").read_text())


def frontmatter(skill_md):
    fm = re.match(r"^---\n(.*?)\n---", skill_md.read_text(), re.S).group(1)
    import yaml
    return yaml.safe_load(fm)


def prepare():
    OUT.mkdir(exist_ok=True)
    lines = []
    for p in sorted((ROOT / "skills").glob("tauridoc-*/SKILL.md")):
        fm = frontmatter(p)
        lines.append(f"- **{fm['name']}**: {fm['description'].strip()}")
    (OUT / "catalog.md").write_text("\n".join(lines) + "\n")
    queries = [{"id": i, "query": e["query"]} for i, e in enumerate(EVAL)]
    (OUT / "queries.json").write_text(json.dumps(queries, indent=1))
    print(f"catalog: {len(lines)} skills, queries: {len(queries)}")


def score():
    picks = {p["id"]: p["skill"] for p in json.loads((OUT / "picks.json").read_text())}
    per = defaultdict(Counter)
    misses = []
    for i, e in enumerate(EVAL):
        got = picks.get(i)
        ok = got == e["expected_skill"]
        per[e["expected_skill"]]["ok" if ok else "miss"] += 1
        if not ok:
            misses.append((e["expected_skill"], got, e["doc"], e["query"]))
    total_ok = sum(c["ok"] for c in per.values())
    print(f"routing accuracy: {total_ok}/{len(EVAL)} = {total_ok / len(EVAL):.1%}\n")
    for s, c in sorted(per.items()):
        n = c["ok"] + c["miss"]
        print(f"  {s:30} {c['ok']:3}/{n:<3} {'' if c['miss'] == 0 else '<-- ' + str(c['miss']) + ' miss'}")
    print("\nmisses (expected -> picked | doc | query):")
    for exp, got, doc, q in misses:
        print(f"  {exp} -> {got} | {doc} | {q}")
    (OUT / "routing_report.json").write_text(json.dumps({"accuracy": total_ok / len(EVAL), "misses": misses}, indent=1))


if __name__ == "__main__":
    {"prepare": prepare, "score": score}[sys.argv[1]]()
