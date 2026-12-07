use super::*;
use crate::git::runner::Version;
use crate::test_support::{cached_script, git, sh, sh_input, tempdir, test_root};
use std::path::PathBuf;
use std::sync::atomic::Ordering;
use std::sync::{Arc, Condvar, Mutex, OnceLock};
use std::time::Instant;

const A: &str = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const B: &str = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";

fn sid(epoch: u64, seq: u64) -> SessionId {
    SessionId { epoch, seq }
}

fn canon(p: &Path) -> PathBuf {
    std::fs::canonicalize(p).unwrap()
}

fn read(dir: &Path, oid: &str, parent: Option<&str>) -> AppResult<CommitDetails> {
    Reader::default().read(&git(), &Request::new(sid(1, 1)), dir, oid, parent)
}

fn read_ok(dir: &Path, oid: &str, parent: Option<&str>) -> CommitDetails {
    read(dir, oid, parent).unwrap_or_else(|e| panic!("{e:?} {:?}", e.detail))
}

fn first_parent(dir: &Path, oid: &str) -> CommitDetails {
    let parents = sh(dir, &["show", "-s", "--format=%P", oid]);
    read_ok(dir, oid, parents.split(' ').next().filter(|p| !p.is_empty()))
}

fn oid_of(dir: &Path, subject: &str) -> String {
    let out = sh(
        dir,
        &["log", "--all", "--format=%H", "-1", &format!("--grep=^{subject}$")],
    );
    assert!(!out.is_empty(), "no commit {subject}");
    out
}

fn blob(dir: &Path, text: &str) -> String {
    sh_input(dir, &["hash-object", "-w", "--stdin"], Some(text.as_bytes()))
}

// Adds index entries by raw path bytes (APFS refuses names that are not UTF-8).
fn index_add(dir: &Path, entries: &[(&str, &str, &[u8])]) {
    let mut input = Vec::new();
    for (mode, oid, path) in entries {
        input.extend_from_slice(format!("{mode} {oid}\t").as_bytes());
        input.extend_from_slice(path);
        input.push(0);
    }
    sh_input(dir, &["update-index", "-z", "--index-info"], Some(&input));
}

fn commit_file(dir: &Path, name: &str, text: &str, subject: &str) {
    std::fs::write(dir.join(name), text).unwrap();
    sh(dir, &["add", "--", name]);
    sh(dir, &["commit", "-q", "-m", subject]);
}

// The shared fixture (as `tmp/m4-probe/build.sh`), built once into a fixed folder; a new
// version string builds a new folder. Its config sets `i18n.logOutputEncoding=ISO-8859-1`, so
// every test also checks `--encoding=UTF-8`.
fn fixture() -> &'static Path {
    static DIR: OnceLock<PathBuf> = OnceLock::new();
    DIR.get_or_init(|| {
        let dir = test_root().join("details-fixture-v1");
        if dir.join(".ready").exists() {
            return canon(&dir);
        }
        let build = tempdir();
        let r = build.path().join("repo");
        std::fs::create_dir(&r).unwrap();
        build_fixture(&r);
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::rename(&r, &dir).unwrap();
        std::fs::write(dir.join(".ready"), "").unwrap();
        canon(&dir)
    })
}

fn build_fixture(r: &Path) {
    use std::os::unix::fs::PermissionsExt;
    sh(r, &["init", "-q"]);
    sh(r, &["config", "uploadpack.allowFilter", "true"]);
    std::fs::create_dir_all(r.join("src")).unwrap();
    std::fs::create_dir_all(r.join("docs")).unwrap();
    let lines: String = (1..=10).map(|i| format!("line {i} of a.txt\n")).collect();
    std::fs::write(r.join("src/a.txt"), &lines).unwrap();
    std::fs::write(r.join("src/mod.txt"), "old\n").unwrap();
    std::fs::write(r.join("docs/del.txt"), "gone\n").unwrap();
    let mut bin: Vec<u8> = (0..2000u32).map(|i| (i % 251) as u8).collect();
    std::fs::write(r.join("bin.dat"), &bin).unwrap();
    std::fs::write(r.join("run.sh"), "script\n").unwrap();
    std::fs::write(r.join("target.txt"), "link target\n").unwrap();
    std::fs::write(r.join("msg"), "root\n\nBody line one.\nBody line two.\n\n\n").unwrap();
    sh(r, &["add", "src", "docs", "bin.dat", "run.sh", "target.txt"]);
    sh(
        r,
        &[
            "commit",
            "-q",
            "--cleanup=verbatim",
            "--author=Ann Author <ann@example.com>",
            "-F",
            "msg",
        ],
    );

    std::fs::write(r.join("src/mod.txt"), "new\n").unwrap();
    std::fs::write(r.join("src/added.txt"), "added\n").unwrap();
    sh(r, &["rm", "-q", "docs/del.txt"]);
    sh(r, &["mv", "src/a.txt", "src/b.txt"]);
    std::fs::write(r.join("src/b.txt"), format!("{lines}line 11\n")).unwrap();
    bin[10] = 0;
    std::fs::write(r.join("bin.dat"), &bin).unwrap();
    std::fs::set_permissions(r.join("run.sh"), std::fs::Permissions::from_mode(0o755)).unwrap();
    std::fs::remove_file(r.join("target.txt")).unwrap();
    std::os::unix::fs::symlink("run.sh", r.join("target.txt")).unwrap();
    sh(r, &["add", "src", "bin.dat", "run.sh", "target.txt"]);
    sh(r, &["commit", "-q", "-m", "mixed"]);

    bin[20] = 0;
    std::fs::write(r.join("bin2.dat"), &bin).unwrap();
    sh(r, &["rm", "-q", "bin.dat"]);
    sh(r, &["add", "bin2.dat"]);
    sh(r, &["commit", "-q", "-m", "binrename"]);

    for (name, text) in [
        ("with space.txt", "sp\n"),
        ("tab\there.txt", "tab\n"),
        ("new\nline.txt", "nl\n"),
        ("quo\"te.txt", "q\n"),
        (":colon.txt", "c\n"),
        ("café.txt", "u\n"),
    ] {
        std::fs::write(r.join(name), text).unwrap();
        sh(r, &["--literal-pathspecs", "add", "--", name]);
    }
    let l = blob(r, "l\n");
    index_add(
        r,
        &[
            ("100644", &l, b"lat\xe9.txt"),
            ("100644", &l, b"lat\xff.txt"),
            ("100644", &l, b"lat\xef\xbf\xbd.txt"),
            ("100644", &l, b"dir\xe9/f.txt"),
            ("100644", &l, b"dir\xff/f.txt"),
            ("100644", &l, b"dir\xef\xbf\xbd/f.txt"),
        ],
    );
    sh(r, &["commit", "-q", "-m", "odd"]);

    let zero = "0".repeat(40);
    index_add(r, &[("0", &zero, b"lat\xe9.txt"), ("100644", &l, b"ren\xe9.txt")]);
    sh(r, &["commit", "-q", "-m", "nonutf8 rename"]);

    let c1 = sh(r, &["rev-parse", "HEAD"]);
    index_add(r, &[("160000", &c1, b"mods/sub")]);
    sh(r, &["commit", "-q", "-m", "submodule add"]);
    let c2 = sh(r, &["rev-parse", "HEAD"]);
    index_add(r, &[("160000", &c2, b"mods/sub")]);
    sh(r, &["commit", "-q", "-m", "submodule update"]);

    commit_file(r, "da", "file\n", "file da");
    sh(r, &["rm", "-q", "da"]);
    std::fs::create_dir(r.join("da")).unwrap();
    std::fs::write(r.join("da/b"), "b\n").unwrap();
    sh(r, &["add", "da/b"]);
    sh(r, &["commit", "-q", "-m", "file to folder"]);

    sh(r, &["commit", "-q", "--allow-empty", "-m", "empty"]);

    sh(r, &["switch", "-q", "-c", "feature"]);
    commit_file(r, "feature.txt", "f\n", "feature 1");
    sh(r, &["switch", "-q", "main"]);
    commit_file(r, "main.txt", "m\n", "main 1");
    sh(r, &["merge", "-q", "--no-ff", "-m", "merge feature", "feature"]);

    sh(r, &["switch", "-q", "-c", "o1"]);
    commit_file(r, "o1.txt", "o1\n", "o1");
    sh(r, &["switch", "-q", "-c", "o2", "main"]);
    commit_file(r, "o2.txt", "o2\n", "o2");
    sh(r, &["switch", "-q", "main"]);
    sh(r, &["merge", "-q", "--no-ff", "-m", "octopus", "o1", "o2"]);

    sh(r, &["switch", "-q", "-c", "ours-side"]);
    commit_file(r, "ignored.txt", "x\n", "ours side");
    sh(r, &["switch", "-q", "main"]);
    sh(
        r,
        &["merge", "-q", "--no-ff", "-s", "ours", "-m", "merge ours", "ours-side"],
    );

    std::fs::write(r.join("latin1-msg"), b"latin1 caf\xe9\n").unwrap();
    sh(
        r,
        &[
            "-c",
            "i18n.commitEncoding=ISO-8859-1",
            "commit",
            "-q",
            "--allow-empty",
            "-F",
            "latin1-msg",
        ],
    );
    sh(r, &["config", "i18n.logOutputEncoding", "ISO-8859-1"]);
}

fn paths(d: &CommitDetails) -> Vec<(FileStatus, String)> {
    d.files.iter().map(|f| (f.status, f.path.clone())).collect()
}

fn file<'a>(d: &'a CommitDetails, path: &str) -> &'a ChangedFile {
    d.files
        .iter()
        .find(|f| f.path == path)
        .unwrap_or_else(|| panic!("no {path} in {:?}", paths(d)))
}

#[test]
fn root_commit_is_all_added_with_base_null_and_full_message() {
    let r = fixture();
    let d = read_ok(r, &oid_of(r, "root"), None);
    assert_eq!(d.base, None);
    assert!(d.parents.is_empty() && !d.boundary);
    assert_eq!(d.message, "root\n\nBody line one.\nBody line two.");
    assert_eq!(
        (d.author.name.as_str(), d.author.email.as_str()),
        ("Ann Author", "ann@example.com")
    );
    assert_eq!(
        (d.committer.name.as_str(), d.committer.email.as_str()),
        ("Test", "test@example.com")
    );
    assert_eq!(d.files.len(), 6);
    assert_eq!(d.total_files, 6);
    for f in &d.files {
        assert_eq!(f.status, FileStatus::A, "{f:?}");
        assert_eq!(f.old_kind, None);
    }
    assert_eq!(file(&d, "src/a.txt").additions, Some(10));
    assert!(file(&d, "bin.dat").binary);
    assert_eq!(d.additions, Some(10 + 1 + 1 + 1 + 1));
    assert_eq!(d.deletions, Some(0));
    assert!(d.notes.is_empty());
}

#[test]
fn mixed_commit_statuses_kinds_and_counts() {
    let r = fixture();
    let d = first_parent(r, &oid_of(r, "mixed"));
    let ren = file(&d, "src/b.txt");
    assert_eq!(ren.status, FileStatus::R);
    assert_eq!(ren.old_path.as_deref(), Some("src/a.txt"));
    assert!(ren.similarity.is_some_and(|s| s > 50 && s < 100), "{ren:?}");
    assert_eq!((ren.additions, ren.deletions), (Some(1), Some(0)));
    let m = file(&d, "src/mod.txt");
    assert_eq!((m.status, m.additions, m.deletions), (FileStatus::M, Some(1), Some(1)));
    assert_eq!(file(&d, "src/added.txt").status, FileStatus::A);
    let del = file(&d, "docs/del.txt");
    assert_eq!(
        (del.status, del.old_kind, del.new_kind),
        (FileStatus::D, Some(FileKind::File), None)
    );
    let bin = file(&d, "bin.dat");
    assert!(bin.binary);
    assert_eq!((bin.additions, bin.deletions), (None, None));
    let mode = file(&d, "run.sh");
    assert_eq!(
        (
            mode.status,
            mode.old_kind,
            mode.new_kind,
            mode.additions,
            mode.deletions
        ),
        (
            FileStatus::M,
            Some(FileKind::File),
            Some(FileKind::Exec),
            Some(0),
            Some(0)
        )
    );
    let link = file(&d, "target.txt");
    assert_eq!(
        (link.status, link.old_kind, link.new_kind),
        (FileStatus::T, Some(FileKind::File), Some(FileKind::Symlink))
    );
    let expected_add: u64 = d.files.iter().filter_map(|f| f.additions).sum();
    assert_eq!(d.additions, Some(expected_add));
}

#[test]
fn binary_rename_has_null_counts() {
    let r = fixture();
    let d = first_parent(r, &oid_of(r, "binrename"));
    let f = file(&d, "bin2.dat");
    assert_eq!(f.status, FileStatus::R);
    assert_eq!(f.old_path.as_deref(), Some("bin.dat"));
    assert!(f.binary);
    assert_eq!((f.additions, f.deletions), (None, None));
    assert_eq!(d.additions, Some(0));
}

#[test]
fn odd_and_non_utf8_names_keep_their_bytes() {
    let r = fixture();
    let d = first_parent(r, &oid_of(r, "odd"));
    for name in [
        "with space.txt",
        "tab\there.txt",
        "new\nline.txt",
        "quo\"te.txt",
        ":colon.txt",
        "café.txt",
    ] {
        let f = file(&d, name);
        assert_eq!(f.path_bytes, None, "{name}");
        assert_eq!(f.additions, Some(1), "{name}");
    }
    let lossy: Vec<&ChangedFile> = d.files.iter().filter(|f| f.path == "lat\u{fffd}.txt").collect();
    let mut bytes: Vec<Option<&str>> = lossy.iter().map(|f| f.path_bytes.as_deref()).collect();
    bytes.sort();
    assert_eq!(bytes, vec![None, Some("6c6174e92e747874"), Some("6c6174ff2e747874")]);
    let dirs: Vec<Option<&str>> = d
        .files
        .iter()
        .filter(|f| f.path == "dir\u{fffd}/f.txt")
        .map(|f| f.path_bytes.as_deref())
        .collect();
    assert_eq!(dirs.len(), 3);
    assert_eq!(dirs.iter().filter(|b| b.is_none()).count(), 1);
}

#[test]
fn non_utf8_rename_has_old_path_bytes() {
    let r = fixture();
    let d = first_parent(r, &oid_of(r, "nonutf8 rename"));
    assert_eq!(d.files.len(), 1);
    let f = &d.files[0];
    assert_eq!((f.status, f.similarity), (FileStatus::R, Some(100)));
    assert_eq!(f.path_bytes.as_deref(), Some("72656ee92e747874"));
    assert_eq!(f.old_path_bytes.as_deref(), Some("6c6174e92e747874"));
    assert_eq!(f.old_path.as_deref(), Some("lat\u{fffd}.txt"));
}

#[test]
fn submodule_add_and_update_have_null_counts() {
    let r = fixture();
    for (subject, status, old) in [
        ("submodule add", FileStatus::A, None),
        ("submodule update", FileStatus::M, Some(FileKind::Submodule)),
    ] {
        let d = first_parent(r, &oid_of(r, subject));
        let f = file(&d, "mods/sub");
        assert_eq!(
            (f.status, f.old_kind, f.new_kind),
            (status, old, Some(FileKind::Submodule))
        );
        assert_eq!((f.additions, f.deletions, f.binary), (None, None, false));
        assert_eq!(d.additions, Some(0));
    }
}

#[test]
fn a_file_replaced_by_a_folder_is_two_entries() {
    let r = fixture();
    let d = first_parent(r, &oid_of(r, "file to folder"));
    assert_eq!(
        paths(&d),
        vec![(FileStatus::D, "da".to_string()), (FileStatus::A, "da/b".to_string())]
    );
}

#[test]
fn empty_commit_and_ours_merge_have_no_files() {
    let r = fixture();
    for subject in ["empty", "merge ours"] {
        let d = first_parent(r, &oid_of(r, subject));
        assert!(d.files.is_empty(), "{subject}");
        assert_eq!((d.total_files, d.additions, d.deletions), (0, Some(0), Some(0)));
    }
}

#[test]
fn merges_compare_with_the_given_parent() {
    let r = fixture();
    let m = oid_of(r, "merge feature");
    let parents = sh(r, &["show", "-s", "--format=%P", &m]);
    let p: Vec<&str> = parents.split(' ').collect();
    let first = read_ok(r, &m, Some(p[0]));
    assert_eq!(first.base.as_deref(), Some(p[0]));
    assert_eq!(paths(&first), vec![(FileStatus::A, "feature.txt".to_string())]);
    let second = read_ok(r, &m, Some(p[1]));
    assert_eq!(paths(&second), vec![(FileStatus::A, "main.txt".to_string())]);

    let o = oid_of(r, "octopus");
    let parents = sh(r, &["show", "-s", "--format=%P", &o]);
    let p: Vec<&str> = parents.split(' ').collect();
    assert_eq!(p.len(), 3);
    let third = read_ok(r, &o, Some(p[2]));
    assert_eq!(paths(&third), vec![(FileStatus::A, "o1.txt".to_string())]);
}

#[test]
fn latin1_message_arrives_as_utf8_despite_the_output_encoding() {
    let r = fixture();
    assert_eq!(sh(r, &["config", "i18n.logOutputEncoding"]), "ISO-8859-1");
    let oid = sh(r, &["rev-parse", "main"]);
    let d = first_parent(r, &oid);
    assert_eq!(d.message, "latin1 café");
}

#[test]
fn rename_limit_skip_is_a_note_and_files_are_d_plus_a() {
    let t = tempdir();
    let r = t.path();
    sh(r, &["init", "-q"]);
    let text: String = (1..=20).map(|i| format!("line {i}\n")).collect();
    for n in ["x1", "x2"] {
        std::fs::write(r.join(n), &text).unwrap();
    }
    sh(r, &["add", "."]);
    sh(r, &["commit", "-q", "-m", "one"]);
    for (from, to) in [("x1", "y1"), ("x2", "y2")] {
        sh(r, &["mv", from, to]);
        std::fs::write(r.join(to), format!("{text}more\n")).unwrap();
    }
    sh(r, &["add", "."]);
    sh(r, &["commit", "-q", "-m", "two"]);
    sh(r, &["config", "diff.renameLimit", "1"]);
    let d = first_parent(&canon(r), &sh(r, &["rev-parse", "HEAD"]));
    assert_eq!(d.notes, vec![Note::RenamesSkipped]);
    let statuses: Vec<FileStatus> = d.files.iter().map(|f| f.status).collect();
    assert_eq!(
        statuses,
        vec![FileStatus::D, FileStatus::D, FileStatus::A, FileStatus::A]
    );
}

fn partial_clone() -> (tempfile::TempDir, PathBuf) {
    let t = tempdir();
    let url = format!("file://{}", fixture().display());
    sh(
        t.path(),
        &["clone", "-q", "--filter=blob:none", "--no-checkout", &url, "partial"],
    );
    let dir = canon(&t.path().join("partial"));
    (t, dir)
}

#[test]
fn partial_clone_falls_back_to_exact_renames_without_counts() {
    let (_t, dir) = partial_clone();
    let d = first_parent(&dir, &oid_of(&dir, "mixed"));
    assert_eq!(d.notes, vec![Note::LinesUnavailable]);
    assert_eq!((d.additions, d.deletions), (None, None));
    assert!(
        d.files
            .iter()
            .all(|f| f.additions.is_none() && f.deletions.is_none() && !f.binary)
    );
    assert_eq!(file(&d, "src/a.txt").status, FileStatus::D);
    assert_eq!(file(&d, "src/b.txt").status, FileStatus::A);

    let d = first_parent(&dir, &oid_of(&dir, "nonutf8 rename"));
    assert_eq!(d.files[0].status, FileStatus::R);
    assert_eq!(d.notes, vec![Note::LinesUnavailable]);
}

// `show` prints `$dir/meta`; the other subcommands come from the arguments of `fake`.
fn fake(diff: &str, rev_parse: &str) -> Git {
    let body = format!(
        "#!/bin/sh\ndir=\"$2\"\nshift 2\necho \"$1\" >> \"$dir/calls\"\ncase \"$1\" in\n  show) if [ \"$6\" = --format=%P ]; then echo; else cat \"$dir/meta\"; fi ;;\n  diff-tree) {diff} ;;\n  rev-parse) {rev_parse} ;;\n  *) exit 2 ;;\nesac\n"
    );
    Git::new(cached_script(&body), Version(2, 50, 0))
}

fn fake_dir(parents: &str) -> tempfile::TempDir {
    let t = tempdir();
    let meta = format!("{A}\0{parents}\0Ann\0a@x\x001700000000\0Ann\0a@x\x001700000000\0subject\n");
    std::fs::write(t.path().join("meta"), meta).unwrap();
    t
}

fn calls(dir: &Path) -> Vec<String> {
    std::fs::read_to_string(dir.join("calls"))
        .unwrap_or_default()
        .lines()
        .map(str::to_string)
        .collect()
}

#[test]
fn a_fallback_that_fails_too_is_git_failed() {
    let t = fake_dir(B);
    let git = fake(
        "echo 'fatal: could not fetch x from promisor remote' >&2; exit 128",
        "exit 2",
    );
    let err = Reader::default()
        .read(&git, &Request::new(sid(1, 1)), t.path(), A, Some(B))
        .unwrap_err();
    assert_eq!(err.code, ErrorCode::GitFailed);
    assert!(
        err.detail.as_deref().unwrap_or_default().contains("promisor"),
        "{err:?}"
    );
    assert_eq!(calls(t.path()), vec!["show", "diff-tree", "diff-tree"]);
}

fn shallow_clone() -> (tempfile::TempDir, PathBuf) {
    let t = tempdir();
    let url = format!("file://{}", fixture().display());
    sh(
        t.path(),
        &["clone", "-q", "--depth", "2", "--no-checkout", &url, "shallow"],
    );
    let dir = canon(&t.path().join("shallow"));
    (t, dir)
}

fn boundary_of(dir: &Path) -> String {
    let list = std::fs::read_to_string(dir.join(".git/shallow")).unwrap();
    let mut lines = list.lines();
    let oid = lines.next().unwrap().to_string();
    assert!(lines.next().is_none());
    oid
}

#[test]
fn a_shallow_boundary_has_no_files_and_runs_no_diff() {
    let (_t, dir) = shallow_clone();
    let oid = boundary_of(&dir);
    let counting = Git::new(
        cached_script("#!/bin/sh\necho \"$3\" >> \"$2/.git/calls\"\nexec git \"$@\"\n"),
        Version(2, 50, 0),
    );
    let d = Reader::default()
        .read(&counting, &Request::new(sid(1, 1)), &dir, &oid, None)
        .unwrap();
    assert!(d.boundary);
    assert!(d.files.is_empty() && d.parents.is_empty() && d.base.is_none());
    let log = std::fs::read_to_string(dir.join(".git/calls")).unwrap();
    assert_eq!(log.lines().collect::<Vec<_>>(), vec!["show", "rev-parse", "show"]);
}

#[test]
fn a_deepen_between_the_shallow_read_and_the_recheck_is_history_changed() {
    let (_t, dir) = shallow_clone();
    let oid = boundary_of(&dir);
    let d2 = dir.clone();
    let reader = Reader::default().with_hook(Box::new(move |stage, _| {
        if stage == Stage::ShallowRead {
            sh(&d2, &["fetch", "-q", "--deepen", "1"]);
        }
    }));
    let err = reader
        .read(&git(), &Request::new(sid(1, 1)), &dir, &oid, None)
        .unwrap_err();
    assert_eq!(err.code, ErrorCode::HistoryChanged);
}

#[test]
fn diff_commands_never_run_textconv_or_an_external_diff() {
    let t = tempdir();
    let r = canon(t.path());
    sh(&r, &["init", "-q"]);
    commit_file(&r, "f.txt", "one\n", "one");
    commit_file(&r, "f.txt", "two\n", "two");
    let script = r.join("mark.sh");
    std::fs::write(
        &script,
        "#!/bin/sh\necho ran >> \"$(dirname \"$0\")/marker\"\ncat \"$1\"\n",
    )
    .unwrap();
    use std::os::unix::fs::PermissionsExt;
    std::fs::set_permissions(&script, std::fs::Permissions::from_mode(0o755)).unwrap();
    let s = script.to_str().unwrap();
    sh(&r, &["config", "diff.mark.textconv", s]);
    sh(&r, &["config", "diff.external", s]);
    std::fs::write(r.join(".git/info/attributes"), "* diff=mark\n").unwrap();
    let head = sh(&r, &["rev-parse", "HEAD"]);

    first_parent(&r, &head);
    assert!(!r.join("marker").exists());
    sh(&r, &["show", &head]);
    assert!(r.join("marker").exists(), "positive control: git show runs the script");
}

#[test]
fn unknown_commit_and_tree_oids_are_commit_not_found() {
    let r = fixture();
    assert_eq!(
        read(r, &"1".repeat(40), None).unwrap_err().code,
        ErrorCode::CommitNotFound
    );
    let tree = sh(r, &["rev-parse", "HEAD^{tree}"]);
    assert_eq!(read(r, &tree, None).unwrap_err().code, ErrorCode::CommitNotFound);
}

#[test]
fn a_cancelled_request_spawns_nothing() {
    let t = fake_dir(B);
    let req = Request::new(sid(1, 1));
    req.cancel();
    let err = Reader::default()
        .read(&fake("exit 2", "exit 2"), &req, t.path(), A, Some(B))
        .unwrap_err();
    assert_eq!(err.code, ErrorCode::Cancelled);
    assert!(calls(t.path()).is_empty());
}

#[test]
fn bad_oids_fail_without_a_spawn() {
    let t = fake_dir("");
    let git = fake("exit 2", "exit 2");
    for (oid, parent) in [("zz", None), (&"A".repeat(40)[..], None), (A, Some("not-hex"))] {
        let err = Reader::default()
            .read(&git, &Request::new(sid(1, 1)), t.path(), oid, parent)
            .unwrap_err();
        assert_eq!(err.code, ErrorCode::GitFailed);
    }
    assert!(calls(t.path()).is_empty());
}

#[test]
fn a_base_that_is_not_a_parent_is_git_failed() {
    let r = fixture();
    let mixed = oid_of(r, "mixed");
    let root = oid_of(r, "root");
    assert_eq!(read(r, &mixed, None).unwrap_err().code, ErrorCode::GitFailed);
    assert_eq!(read(r, &mixed, Some(&mixed)).unwrap_err().code, ErrorCode::GitFailed);
    assert_eq!(read(r, &root, Some(&mixed)).unwrap_err().code, ErrorCode::GitFailed);
    let err = read(r, &mixed, Some(&mixed)).unwrap_err();
    assert!(err.message.contains("not a parent"), "{}", err.message);
}

#[test]
fn large_output_and_slow_git_are_limit_errors() {
    let r = fixture();
    let small = Reader::new(Limits {
        diff_bytes: 64,
        ..Limits::default()
    });
    let err = small
        .read(&git(), &Request::new(sid(1, 1)), r, &oid_of(r, "root"), None)
        .unwrap_err();
    assert_eq!(err.code, ErrorCode::OutputTooLarge);
    assert!(err.message.contains("too many files"));

    let t = fake_dir(B);
    let slow = fake("sleep 5", "exit 2");
    let quick = Reader::new(Limits {
        diff_timeout: Duration::from_millis(200),
        ..Limits::default()
    });
    let start = Instant::now();
    let err = quick
        .read(&slow, &Request::new(sid(1, 1)), t.path(), A, Some(B))
        .unwrap_err();
    assert_eq!(err.code, ErrorCode::GitTimeout);
    assert!(start.elapsed() < Duration::from_secs(2));
}

#[test]
fn serialized_shape_matches_the_typescript_types() {
    let r = fixture();
    let d = first_parent(r, &oid_of(r, "nonutf8 rename"));
    let v = serde_json::to_value(&d).unwrap();
    let f = &v["files"][0];
    assert_eq!(f["status"], "R");
    assert!(f.get("oldPathBytes").is_some() && f.get("pathBytes").is_some());
    assert_eq!(f["oldKind"], "file");
    assert!(f.get("binary").is_none());
    assert!(v.get("totalFiles").is_some());
    assert!(v.get("boundary").is_none());
    assert_eq!(v["notes"], serde_json::json!([]));
    let partial = serde_json::to_value(Note::LinesUnavailable).unwrap();
    assert_eq!(partial, "lines_unavailable");
}

// Parser units.

fn raw(status: &str, paths: &[&[u8]]) -> Vec<u8> {
    let mut out = format!(":100644 100644 {A} {B} {status}\0").into_bytes();
    for p in paths {
        out.extend_from_slice(p);
        out.push(0);
    }
    out
}

fn num(add: &str, del: &str, paths: &[&[u8]]) -> Vec<u8> {
    let mut out = format!("{add}\t{del}\t").into_bytes();
    if let [one] = paths {
        out.extend_from_slice(one);
        out.push(0);
    } else {
        out.push(0);
        for p in paths {
            out.extend_from_slice(p);
            out.push(0);
        }
    }
    out
}

#[test]
fn parser_takes_paths_by_position_and_reads_copies() {
    let mut out = raw("M", &[b":odd"]);
    out.extend(raw("C075", &[b"a", b":b"]));
    out.extend(num("1", "2", &[b":odd"]));
    out.extend(num("3", "0", &[b"a", b":b"]));
    let files = parse_diff(&out, true).unwrap();
    assert_eq!(files.len(), 2);
    assert_eq!((files[0].path.as_str(), files[0].additions), (":odd", Some(1)));
    assert_eq!(files[1].status, FileStatus::C);
    assert_eq!(
        (
            files[1].old_path.as_deref(),
            files[1].path.as_str(),
            files[1].similarity
        ),
        (Some("a"), ":b", Some(75))
    );
    assert_eq!(parse_diff(b"", true).unwrap(), vec![]);
}

#[test]
fn parser_rejects_unknown_statuses_mismatches_and_bad_modes() {
    let mut u = raw("U", &[b"x"]);
    u.extend(num("1", "1", &[b"x"]));
    let mut fewer = raw("M", &[b"x"]);
    fewer.extend(raw("M", &[b"y"]));
    fewer.extend(num("1", "1", &[b"x"]));
    let mut other = raw("M", &[b"x"]);
    other.extend(num("1", "1", &[b"y"]));
    let mut more = raw("M", &[b"x"]);
    more.extend(num("1", "1", &[b"x"]));
    more.extend(num("1", "1", &[b"x"]));
    let mut mode = format!(":100600 100644 {A} {B} M\0x\0").into_bytes();
    mode.extend(num("1", "1", &[b"x"]));
    let cut = format!(":100644 100644 {A} {B} M\0x").into_bytes();
    for (name, out) in [
        ("U", u),
        ("fewer", fewer),
        ("other path", other),
        ("more", more),
        ("mode", mode),
        ("cut", cut),
    ] {
        assert_eq!(parse_diff(&out, true).unwrap_err().code, ErrorCode::GitFailed, "{name}");
    }
    let mut raw_only_extra = raw("M", &[b"x"]);
    raw_only_extra.extend(num("1", "1", &[b"x"]));
    assert!(parse_diff(&raw_only_extra, false).is_err());
}

// Request slot (Task 2).

const SLOW_DIFF: &str = "if [ -f \"$dir/slow\" ]; then echo $$ > \"$dir/diff.pid\"; exec sleep 30; fi";

fn slot_git() -> Git {
    fake(SLOW_DIFF, "exit 2")
}

fn slow_dir() -> tempfile::TempDir {
    let t = fake_dir(B);
    std::fs::write(t.path().join("slow"), "").unwrap();
    t
}

fn wait_for(what: &str, cond: impl Fn() -> bool) {
    let deadline = Instant::now() + Duration::from_secs(5);
    while !cond() {
        assert!(Instant::now() < deadline, "timed out waiting for {what}");
        std::thread::sleep(Duration::from_millis(5));
    }
}

fn diff_pid(dir: &Path) -> libc::pid_t {
    wait_for("diff-tree to start", || {
        std::fs::read_to_string(dir.join("diff.pid")).is_ok_and(|s| s.ends_with('\n'))
    });
    std::fs::read_to_string(dir.join("diff.pid"))
        .unwrap()
        .trim()
        .parse()
        .unwrap()
}

fn group_gone(pgid: libc::pid_t) -> bool {
    unsafe { libc::kill(-pgid, 0) != 0 }
}

type Started = std::thread::JoinHandle<AppResult<CommitDetails>>;

fn start_slow(details: &Arc<Details>, id: SessionId, dir: &Path) -> Started {
    let (d, dir) = (details.clone(), dir.to_path_buf());
    std::thread::spawn(move || d.get(&slot_git(), id, &dir, A, Some(B)))
}

fn ends_cancelled(handle: Started, since: Instant) {
    let r = handle.join().unwrap();
    assert_eq!(r.unwrap_err().code, ErrorCode::Cancelled);
    assert!(since.elapsed() < Duration::from_secs(1), "took {:?}", since.elapsed());
}

#[test]
fn a_newer_request_cancels_an_older_slow_one_and_kills_its_group() {
    let details = Arc::new(Details::default());
    let slow = slow_dir();
    let old = start_slow(&details, sid(1, 1), slow.path());
    let pgid = diff_pid(slow.path());
    let quick = fake_dir(B);
    let since = Instant::now();
    let d = details.get(&slot_git(), sid(1, 2), quick.path(), A, Some(B)).unwrap();
    assert!(d.files.is_empty());
    ends_cancelled(old, since);
    assert!(group_gone(pgid));
}

#[test]
fn close_without_a_new_request_stops_a_slow_one() {
    let details = Arc::new(Details::default());
    let slow = slow_dir();
    let old = start_slow(&details, sid(1, 1), slow.path());
    let pgid = diff_pid(slow.path());
    let since = Instant::now();
    details.close(sid(1, 2)).unwrap();
    ends_cancelled(old, since);
    assert!(group_gone(pgid));
}

#[test]
fn an_old_or_equal_intent_is_cancelled_without_a_spawn() {
    let details = Details::default();
    let t = fake_dir(B);
    details.close(sid(2, 5)).unwrap();
    for id in [sid(2, 5), sid(2, 4), sid(1, 9)] {
        let err = details.get(&slot_git(), id, t.path(), A, Some(B)).unwrap_err();
        assert_eq!(err.code, ErrorCode::Cancelled, "{id:?}");
        assert_eq!(details.close(id).unwrap_err().code, ErrorCode::Cancelled);
    }
    assert!(calls(t.path()).is_empty());
    details.get(&slot_git(), sid(3, 0), t.path(), A, Some(B)).unwrap();
}

#[test]
fn a_late_old_close_does_not_cancel_a_newer_request() {
    let details = Arc::new(Details::default());
    let slow = slow_dir();
    let running = start_slow(&details, sid(1, 3), slow.path());
    let pgid = diff_pid(slow.path());
    assert_eq!(details.close(sid(1, 2)).unwrap_err().code, ErrorCode::Cancelled);
    std::thread::sleep(Duration::from_millis(100));
    assert!(!group_gone(pgid), "the newer request must keep running");
    let since = Instant::now();
    details.close(sid(1, 4)).unwrap();
    ends_cancelled(running, since);
}

#[derive(Default)]
struct Gate {
    state: Mutex<(bool, bool)>,
    cv: Condvar,
}

impl Gate {
    fn pass(&self) {
        let mut g = self.state.lock().unwrap();
        g.0 = true;
        self.cv.notify_all();
        while !g.1 {
            g = self.cv.wait(g).unwrap();
        }
    }
    fn open(&self) {
        self.state.lock().unwrap().1 = true;
        self.cv.notify_all();
    }
    fn wait_entered(&self) {
        let mut g = self.state.lock().unwrap();
        while !g.0 {
            g = self.cv.wait(g).unwrap();
        }
    }
}

// Holds the read at the `n`-th time it reaches `stage` (counted from 1).
fn gated(stage: Stage, n: usize) -> (Arc<Details>, Arc<Gate>) {
    let gate = Arc::new(Gate::default());
    let g2 = gate.clone();
    let seen = std::sync::atomic::AtomicUsize::new(0);
    let reader = Reader::default().with_hook(Box::new(move |s, _| {
        if s == stage && seen.fetch_add(1, Ordering::SeqCst) + 1 == n {
            g2.pass();
        }
    }));
    (Arc::new(Details::new(reader)), gate)
}

#[test]
fn a_cancel_between_metadata_and_diff_spawns_no_diff() {
    let (details, gate) = gated(Stage::BeforeDiff, 1);
    let t = fake_dir(B);
    let handle = start_slow(&details, sid(1, 1), t.path());
    gate.wait_entered();
    details.close(sid(1, 2)).unwrap();
    gate.open();
    let r = handle.join().unwrap();
    assert_eq!(r.unwrap_err().code, ErrorCode::Cancelled);
    assert_eq!(calls(t.path()), vec!["show"]);
}

#[test]
fn a_cancel_after_the_output_is_collected_is_still_cancelled() {
    let (details, gate) = gated(Stage::Collected, 2);
    let t = fake_dir(B);
    let handle = start_slow(&details, sid(1, 1), t.path());
    gate.wait_entered();
    details.close(sid(1, 2)).unwrap();
    gate.open();
    let r = handle.join().unwrap();
    assert_eq!(r.unwrap_err().code, ErrorCode::Cancelled);
    assert_eq!(calls(t.path()), vec!["show", "diff-tree"]);
}

#[test]
fn shutdown_stops_a_slow_request_and_refuses_new_ones() {
    let details = Arc::new(Details::default());
    let slow = slow_dir();
    let old = start_slow(&details, sid(1, 1), slow.path());
    let pgid = diff_pid(slow.path());
    let since = Instant::now();
    details.shutdown();
    assert!(
        since.elapsed() < Duration::from_millis(1100),
        "took {:?}",
        since.elapsed()
    );
    assert!(group_gone(pgid));
    ends_cancelled(old, since);
    let t = fake_dir(B);
    let err = details.get(&slot_git(), sid(9, 9), t.path(), A, Some(B)).unwrap_err();
    assert_eq!(err.code, ErrorCode::Cancelled);
    assert!(calls(t.path()).is_empty());
}

// The huge-commit fixture of Task 6 (as `tmp/m4-probe/gen_huge.py`): 100 000 files added, all
// changed, 5 000 exact renames, 2 000 renames with edits, one small commit.
// Run: cargo test --release -- --ignored details_huge --nocapture
#[test]
#[ignore]
fn details_huge() {
    let dir = test_root().join("../fixtures/details-huge");
    if !dir.join(".git/refs/heads/main").exists() {
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        sh(&dir, &["init", "-q"]);
        let mut s = String::new();
        let m = |s: &mut String, path: &str, data: &str| {
            s.push_str(&format!("M 100644 inline {path}\ndata {}\n{data}\n", data.len()));
        };
        let commit = |s: &mut String, msg: &str, mark: usize| {
            s.push_str(&format!(
                "commit refs/heads/main\nmark :{mark}\ncommitter A <a@x> {} +0000\ndata {}\n{msg}\n",
                1_767_250_800 + mark,
                msg.len()
            ));
            if mark > 1 {
                s.push_str(&format!("from :{}\n", mark - 1));
            }
        };
        let path = |i: usize| format!("d{:03}/f{i:06}.txt", i / 1000);
        commit(&mut s, "add 100k files", 1);
        for i in 0..100_000 {
            m(&mut s, &path(i), &format!("file {i}\nline two\n"));
        }
        commit(&mut s, "modify 100k files", 2);
        for i in 0..100_000 {
            m(&mut s, &path(i), &format!("file {i}\nline 2\n"));
        }
        commit(&mut s, "rename 5000 files exactly", 3);
        for i in 0..5000 {
            s.push_str(&format!("R {} moved/f{i:06}.txt\n", path(i)));
        }
        commit(&mut s, "rename 2000 files with edits", 4);
        for i in 0..2000 {
            s.push_str(&format!("D moved/f{i:06}.txt\n"));
            m(
                &mut s,
                &format!("moved2/g{i:06}.txt"),
                &format!("file {i}\nline 2\nextra\n"),
            );
        }
        commit(&mut s, "one file", 5);
        m(&mut s, "one.txt", "one\n");
        let mut cmd = std::process::Command::new("git");
        cmd.args(["fast-import", "--quiet"])
            .current_dir(&dir)
            .env("GIT_CEILING_DIRECTORIES", test_root().join(".."))
            .stdin(std::process::Stdio::piped());
        let mut child = crate::git::process::spawn(&mut cmd).unwrap();
        use std::io::Write;
        child.stdin.take().unwrap().write_all(s.as_bytes()).unwrap();
        assert!(child.wait().unwrap().success());
    }
    let dir = canon(&dir);
    let log = sh(&dir, &["log", "--format=%H %P", "main"]);
    let reader = Reader::default();
    for (n, line) in log.lines().enumerate() {
        let mut parts = line.split(' ');
        let oid = parts.next().unwrap();
        let parent = parts.next();
        let start = Instant::now();
        let d = reader
            .read(&git(), &Request::new(sid(1, n as u64)), &dir, oid, parent)
            .unwrap();
        let read = start.elapsed();
        let start = Instant::now();
        let json = serde_json::to_vec(&d).unwrap();
        println!(
            "{:<30} {:>7} files, notes {:?}: read {:?}, JSON {:.1} MB in {:?}",
            d.message,
            d.total_files,
            d.notes,
            read,
            json.len() as f64 / 1e6,
            start.elapsed()
        );
    }
}
