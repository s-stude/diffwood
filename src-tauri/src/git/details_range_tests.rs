// Range reads (docs/plans/completed/multi-commit-diff.md, Task 1). Graphs are built with `commit-tree`, so
// the parents are exact; each commit adds `<name>.txt` and keeps the files of all its parents.
// The expected validity of each selection is worked out by hand from the graph.

use super::*;
use crate::test_support::{git, sh, sh_input, tempdir};
use std::collections::{BTreeMap, HashMap};

struct Graph {
    _t: tempfile::TempDir,
    dir: PathBuf,
    oids: HashMap<&'static str, String>,
    files: HashMap<&'static str, BTreeMap<String, String>>,
}

impl Graph {
    fn new() -> Self {
        Self::with_format("sha1")
    }

    fn with_format(format: &str) -> Self {
        let t = tempdir();
        let dir = std::fs::canonicalize(t.path()).unwrap();
        sh(&dir, &["init", "-q", &format!("--object-format={format}")]);
        Self {
            _t: t,
            dir,
            oids: HashMap::new(),
            files: HashMap::new(),
        }
    }

    fn commit(&mut self, name: &'static str, parents: &[&'static str]) -> &mut Self {
        let mut files = BTreeMap::new();
        for p in parents {
            files.extend(self.files[p].clone());
        }
        let blob = sh_input(&self.dir, &["hash-object", "-w", "--stdin"], Some(name.as_bytes()));
        files.insert(format!("{name}.txt"), blob);
        sh(&self.dir, &["read-tree", "--empty"]);
        let info: String = files.iter().map(|(p, b)| format!("100644 {b}\t{p}\n")).collect();
        sh_input(&self.dir, &["update-index", "--index-info"], Some(info.as_bytes()));
        let tree = sh(&self.dir, &["write-tree"]);
        let mut args = vec!["commit-tree".to_string(), tree, "-m".into(), name.into()];
        for p in parents {
            args.extend(["-p".to_string(), self.oids[p].clone()]);
        }
        let args: Vec<&str> = args.iter().map(String::as_str).collect();
        let oid = sh(&self.dir, &args);
        self.oids.insert(name, oid);
        self.files.insert(name, files);
        self
    }

    fn oid(&self, name: &str) -> &str {
        &self.oids[name]
    }

    // `rows` newest first, as the History table shows them.
    fn range(&self, rows: &[&str]) -> AppResult<CommitDetails> {
        let commits: Vec<String> = rows.iter().map(|r| self.oid(r).to_string()).collect();
        let oldest = commits.last().unwrap().clone();
        let parents = sh(&self.dir, &["show", "-s", "--format=%P", &oldest]);
        let base = parents.split(' ').next().filter(|p| !p.is_empty()).map(str::to_string);
        let arg = RangeArg { oldest, commits };
        Reader::default().read_with(
            &git(),
            &Request::new(SessionId { epoch: 1, seq: 1 }),
            &self.dir,
            &arg.commits[0],
            base.as_deref(),
            Some(&arg),
        )
    }

    fn paths(&self, rows: &[&str]) -> Vec<String> {
        let d = self
            .range(rows)
            .unwrap_or_else(|e| panic!("{rows:?}: {e:?} {:?}", e.detail));
        let mut paths: Vec<String> = d.files.iter().map(|f| f.path.clone()).collect();
        paths.sort();
        paths
    }

    fn invalid(&self, rows: &[&str]) -> String {
        let e = self.range(rows).expect_err("range must be refused");
        assert_eq!(e.code, ErrorCode::RangeInvalid, "{rows:?}: {e:?}");
        e.message
    }
}

fn txt(names: &[&str]) -> Vec<String> {
    let mut v: Vec<String> = names.iter().map(|n| format!("{n}.txt")).collect();
    v.sort();
    v
}

#[test]
fn range_linear_three_commits() {
    let mut g = Graph::new();
    g.commit("O", &[])
        .commit("A", &["O"])
        .commit("B", &["A"])
        .commit("C", &["B"]);
    let d = g.range(&["C", "B", "A"]).unwrap();
    assert_eq!(d.oid, g.oid("C"));
    assert_eq!(d.base.as_deref(), Some(g.oid("O")));
    assert_eq!(d.total_files, 3);
    assert_eq!(d.additions, Some(3));
    assert_eq!(g.paths(&["C", "B", "A"]), txt(&["A", "B", "C"]));
}

#[test]
fn range_codex_merge_mta_valid() {
    let mut g = Graph::new();
    g.commit("O", &[])
        .commit("B", &["O"])
        .commit("A", &["B"])
        .commit("T", &["O"]);
    g.commit("M", &["A", "T"]);
    assert_eq!(g.paths(&["M", "T", "A"]), txt(&["A", "M", "T"]));
}

#[test]
fn range_oldest_merge_valid() {
    let mut g = Graph::new();
    g.commit("O", &[]).commit("B", &["O"]).commit("T", &["O"]);
    g.commit("M", &["B", "T"]).commit("N", &["M"]);
    assert_eq!(g.paths(&["N", "M"]), txt(&["M", "N", "T"]));
}

#[test]
fn range_partial_side_branch_invalid() {
    let mut g = Graph::new();
    g.commit("O", &[])
        .commit("A", &["O"])
        .commit("S1", &["O"])
        .commit("S2", &["S1"]);
    g.commit("M", &["A", "S2"]);
    assert_eq!(g.invalid(&["M", "S2"]), NOT_ONE_LINE);
    assert_eq!(g.paths(&["M", "S2", "S1", "A"]), txt(&["A", "M", "S1", "S2"]));
}

#[test]
fn range_octopus_missing_arm_invalid() {
    let mut g = Graph::new();
    g.commit("O", &[])
        .commit("A", &["O"])
        .commit("T1", &["O"])
        .commit("T2", &["O"]);
    g.commit("M", &["A", "T1", "T2"]);
    g.invalid(&["M", "T1", "A"]);
    assert_eq!(g.paths(&["M", "T2", "T1", "A"]), txt(&["A", "M", "T1", "T2"]));
}

#[test]
fn range_siblings_invalid() {
    let mut g = Graph::new();
    g.commit("P", &[]).commit("X", &["P"]).commit("Y", &["P"]);
    g.invalid(&["X", "Y"]);
}

#[test]
fn range_criss_cross() {
    let mut g = Graph::new();
    g.commit("O", &[]).commit("B1", &["O"]).commit("C1", &["O"]);
    g.commit("B2", &["B1", "C1"])
        .commit("C2", &["C1", "B1"])
        .commit("M", &["B2", "C2"]);
    assert_eq!(
        g.paths(&["M", "C2", "B2", "C1", "B1"]),
        txt(&["B1", "B2", "C1", "C2", "M"])
    );
    // B2 as the oldest merge brings C1 (decision A in the plan).
    assert_eq!(g.paths(&["M", "C2", "B2"]), txt(&["B2", "C1", "C2", "M"]));
    g.invalid(&["M", "C2"]);
}

#[test]
fn range_unrelated_roots_merged() {
    let mut g = Graph::new();
    g.commit("R1", &[])
        .commit("X", &["R1"])
        .commit("R2", &[])
        .commit("M", &["X", "R2"]);
    assert_eq!(g.paths(&["M", "R2", "X"]), txt(&["M", "R2", "X"]));
}

#[test]
fn range_codex_two_histories() {
    let mut g = Graph::new();
    g.commit("B", &[])
        .commit("O", &["B"])
        .commit("N", &["O"])
        .commit("X", &["O"]);
    g.commit("M", &["X", "N"]);
    assert_eq!(g.paths(&["N", "O"]), txt(&["N", "O"]));
    g.invalid(&["N", "X", "O"]);
}

#[test]
fn range_input_duplicates_or_same_endpoints_invalid() {
    let mut g = Graph::new();
    g.commit("O", &[]).commit("A", &["O"]).commit("B", &["A"]);
    g.invalid(&["B", "B"]);
    g.invalid(&["B"]);
    g.invalid(&["B", "A", "A"]);
}

#[test]
fn range_missing_object_is_not_range_invalid() {
    let mut g = Graph::new();
    g.commit("O", &[]).commit("A", &["O"]);
    let missing = "0123456789abcdef0123456789abcdef01234567".to_string();
    let arg = RangeArg {
        oldest: missing.clone(),
        commits: vec![g.oid("A").to_string(), missing],
    };
    let e = Reader::default()
        .read_with(
            &git(),
            &Request::new(SessionId { epoch: 1, seq: 1 }),
            &g.dir,
            g.oid("A"),
            Some(g.oid("O")),
            Some(&arg),
        )
        .unwrap_err();
    assert_eq!(e.code, ErrorCode::CommitNotFound, "{e:?}");
}

#[test]
fn range_parent_must_be_oldest_first_parent() {
    let mut g = Graph::new();
    g.commit("O", &[])
        .commit("A", &["O"])
        .commit("B", &["A"])
        .commit("C", &["B"]);
    let arg = RangeArg {
        oldest: g.oid("B").to_string(),
        commits: vec![g.oid("C").to_string(), g.oid("B").to_string()],
    };
    let e = Reader::default()
        .read_with(
            &git(),
            &Request::new(SessionId { epoch: 1, seq: 1 }),
            &g.dir,
            g.oid("C"),
            Some(g.oid("O")),
            Some(&arg),
        )
        .unwrap_err();
    assert_eq!(e.code, ErrorCode::GitFailed, "{e:?}");
}

#[test]
fn non_range_still_needs_parent() {
    let mut g = Graph::new();
    g.commit("O", &[]).commit("A", &["O"]).commit("B", &["A"]);
    let e = Reader::default()
        .read(
            &git(),
            &Request::new(SessionId { epoch: 1, seq: 1 }),
            &g.dir,
            g.oid("B"),
            Some(g.oid("O")),
        )
        .unwrap_err();
    assert_eq!(e.code, ErrorCode::GitFailed);
}

#[test]
fn range_shallow_any_selected_boundary_invalid() {
    let mut g = Graph::new();
    g.commit("O", &[])
        .commit("A", &["O"])
        .commit("S1", &["O"])
        .commit("T", &["S1"]);
    g.commit("M", &["A", "T"]);
    g.invalid(&["M", "T", "A"]);
    assert_eq!(g.paths(&["M", "T", "S1", "A"]).len(), 4);
    // T becomes a shallow boundary inside the selection: S1 is cut off, so without the boundary
    // check Git's local set `M ^A` = {M, T} would look complete.
    std::fs::write(g.dir.join(".git/shallow"), format!("{}\n", g.oid("T"))).unwrap();
    assert_eq!(g.invalid(&["M", "T", "A"]), RANGE_SHALLOW);
    std::fs::write(g.dir.join(".git/shallow"), format!("{}\n", g.oid("A"))).unwrap();
    assert_eq!(g.invalid(&["M", "T", "A"]), RANGE_SHALLOW);
}

// A root-inclusive range compares with the empty tree, not with a parent (`--root` would).
#[test]
fn range_root_inclusive_empty_tree() {
    let t = tempdir();
    let dir = std::fs::canonicalize(t.path()).unwrap();
    sh(&dir, &["init", "-q"]);
    let commit = |files: &[(&str, Option<&str>)], subject: &str| {
        for (name, text) in files {
            match text {
                Some(text) => {
                    std::fs::write(dir.join(name), text).unwrap();
                    sh(&dir, &["add", "--", name]);
                }
                None => {
                    sh(&dir, &["rm", "-q", "--", name]);
                }
            }
        }
        sh(&dir, &["commit", "-q", "-m", subject]);
        sh(&dir, &["rev-parse", "HEAD"])
    };
    let root = commit(&[("keep.txt", Some("keep\n"))], "root");
    let a = commit(&[("new.txt", Some("new\n")), ("tmp.txt", Some("tmp\n"))], "a");
    let b = commit(&[("tmp.txt", None)], "b");
    let arg = RangeArg {
        oldest: root.clone(),
        commits: vec![b.clone(), a, root],
    };
    let d = Reader::default()
        .read_with(
            &git(),
            &Request::new(SessionId { epoch: 1, seq: 1 }),
            &dir,
            &b,
            None,
            Some(&arg),
        )
        .unwrap();
    assert_eq!(d.base, None);
    let files: Vec<(String, FileStatus)> = d.files.iter().map(|f| (f.path.clone(), f.status)).collect();
    assert_eq!(
        files,
        vec![
            ("keep.txt".to_string(), FileStatus::A),
            ("new.txt".to_string(), FileStatus::A),
        ]
    );
    assert_eq!((d.total_files, d.additions, d.deletions), (2, Some(2), Some(0)));
}

// Codex msg-007 item 2: a deepen between the shallow snapshot and the graph reads.
#[test]
fn range_deepen_during_the_check_is_history_changed() {
    let mut g = Graph::new();
    g.commit("O", &[]).commit("A", &["O"]).commit("B", &["A"]);
    let shallow = g.dir.join(".git/shallow");
    std::fs::write(&shallow, format!("{}\n", g.oid("A"))).unwrap();
    let arg = RangeArg {
        oldest: g.oid("A").to_string(),
        commits: vec![g.oid("B").to_string(), g.oid("A").to_string()],
    };
    let reader = Reader::default().with_hook(Box::new(move |stage, _| {
        if stage == Stage::ShallowRead {
            let _ = std::fs::remove_file(&shallow);
        }
    }));
    let e = reader
        .read_with(
            &git(),
            &Request::new(SessionId { epoch: 1, seq: 1 }),
            &g.dir,
            g.oid("B"),
            None,
            Some(&arg),
        )
        .unwrap_err();
    assert_eq!(e.code, ErrorCode::HistoryChanged, "{e:?}");
}

// Codex msg-007 item 5: a well-formed OID inside the selection that the repository lacks.
#[test]
fn range_missing_interior_oid_is_commit_not_found() {
    let mut g = Graph::new();
    g.commit("O", &[]).commit("A", &["O"]).commit("B", &["A"]);
    let missing = "0123456789abcdef0123456789abcdef01234567".to_string();
    let arg = RangeArg {
        oldest: g.oid("A").to_string(),
        commits: vec![g.oid("B").to_string(), missing, g.oid("A").to_string()],
    };
    let e = Reader::default()
        .read_with(
            &git(),
            &Request::new(SessionId { epoch: 1, seq: 1 }),
            &g.dir,
            g.oid("B"),
            Some(g.oid("O")),
            Some(&arg),
        )
        .unwrap_err();
    assert_eq!(e.code, ErrorCode::CommitNotFound, "{e:?}");
}

// Codex msg-009 item 1: a long list of unmatched OIDs never blocks on a pipe. 1200 existing
// side-branch commits (made with one fast-import) give `range_invalid`; 1200 missing OIDs give
// `commit_not_found`; the next read on the same reader works.
#[test]
fn range_many_unmatched_oids_return_and_the_next_read_works() {
    let mut g = Graph::new();
    g.commit("O", &[]).commit("A", &["O"]).commit("B", &["A"]);
    let mut stream = String::new();
    for i in 1..=1200 {
        stream.push_str(&format!(
            "commit refs/heads/side\nmark :{i}\ncommitter T <t@x> 0 +0000\ndata 2\n{}\n",
            i % 10
        ));
        if i == 1 {
            stream.push_str(&format!("from {}\n", g.oid("O")));
        }
        stream.push('\n');
    }
    sh_input(&g.dir, &["fast-import", "--quiet"], Some(stream.as_bytes()));
    let side: Vec<String> = sh(&g.dir, &["rev-list", "side", &format!("^{}", g.oid("O"))])
        .lines()
        .map(str::to_string)
        .collect();
    assert_eq!(side.len(), 1200);
    let read = |interior: Vec<String>| {
        let mut commits = vec![g.oid("B").to_string()];
        commits.extend(interior);
        commits.push(g.oid("A").to_string());
        let arg = RangeArg {
            oldest: g.oid("A").to_string(),
            commits,
        };
        Reader::default()
            .read_with(
                &git(),
                &Request::new(SessionId { epoch: 1, seq: 1 }),
                &g.dir,
                g.oid("B"),
                Some(g.oid("O")),
                Some(&arg),
            )
            .unwrap_err()
    };
    assert_eq!(read(side).code, ErrorCode::RangeInvalid);
    let missing = (0..1200).map(|i| format!("{i:040x}")).collect();
    assert_eq!(read(missing).code, ErrorCode::CommitNotFound);
    assert_eq!(g.paths(&["B", "A"]), txt(&["A", "B"]));
}

// Codex msg-011: in a SHA-256 repository the "bad object" line for one OID is longer than the
// stdout room of a one-OID batch; it must still map to `commit_not_found`.
#[test]
fn range_sha256_one_missing_interior_oid_is_commit_not_found() {
    let mut g = Graph::with_format("sha256");
    g.commit("O", &[]).commit("A", &["O"]).commit("B", &["A"]);
    assert_eq!(g.oid("B").len(), 64);
    assert_eq!(g.paths(&["B", "A"]), txt(&["A", "B"]));
    let arg = RangeArg {
        oldest: g.oid("A").to_string(),
        commits: vec![
            g.oid("B").to_string(),
            "0123456789abcdef".repeat(4),
            g.oid("A").to_string(),
        ],
    };
    let e = Reader::default()
        .read_with(
            &git(),
            &Request::new(SessionId { epoch: 1, seq: 1 }),
            &g.dir,
            g.oid("B"),
            Some(g.oid("O")),
            Some(&arg),
        )
        .unwrap_err();
    assert_eq!(e.code, ErrorCode::CommitNotFound, "{e:?}");
}
