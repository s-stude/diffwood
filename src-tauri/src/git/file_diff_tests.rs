use super::*;
use crate::git::history::SessionId;
use crate::git::process::FAIL_INPUT;
use crate::git::runner::Version;
use crate::test_support::{cached_script, git, sh, sh_input, tempdir, test_root};
use std::path::PathBuf;
use std::sync::OnceLock;
use std::time::Instant;

const A: &str = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const B: &str = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
const C: &str = "cccccccccccccccccccccccccccccccccccccccc";
const SUB1: &str = "1111111111111111111111111111111111111111";
const SUB2: &str = "2222222222222222222222222222222222222222";

fn canon(p: &Path) -> PathBuf {
    std::fs::canonicalize(p).unwrap()
}

fn req() -> Request {
    Request::new(SessionId { epoch: 1, seq: 1 })
}

fn p(text: &str) -> PathArg {
    PathArg {
        text: text.to_string(),
        bytes: None,
    }
}

fn pb(bytes: &[u8]) -> PathArg {
    PathArg {
        text: String::from_utf8_lossy(bytes).into_owned(),
        bytes: Some(bytes.iter().map(|b| format!("{b:02x}")).collect()),
    }
}

fn read_with(
    git: &Git,
    dir: &Path,
    oid: &str,
    parent: Option<&str>,
    path: &PathArg,
    old: Option<&PathArg>,
) -> AppResult<FileDiff> {
    Reader::default().read(git, &req(), dir, oid, parent, path, old)
}

fn read(dir: &Path, oid: &str, parent: Option<&str>, path: &PathArg, old: Option<&PathArg>) -> AppResult<FileDiff> {
    read_with(&git(), dir, oid, parent, path, old)
}

fn read_ok(dir: &Path, oid: &str, parent: Option<&str>, path: &PathArg) -> FileDiff {
    read(dir, oid, parent, path, None).unwrap_or_else(|e| panic!("{e:?} {:?}", e.detail))
}

fn oid_of(dir: &Path, subject: &str) -> String {
    let out = sh(
        dir,
        &["log", "--all", "--format=%H", "-1", &format!("--grep=^{subject}$")],
    );
    assert!(!out.is_empty(), "no commit {subject}");
    out
}

fn parent_of(dir: &Path, oid: &str) -> String {
    sh(dir, &["rev-parse", &format!("{oid}^")])
}

fn text(side: &Option<DiffSide>) -> &str {
    side.as_ref().and_then(|s| s.text.as_deref()).expect("side with text")
}

fn blob(dir: &Path, bytes: &[u8]) -> String {
    sh_input(dir, &["hash-object", "-w", "--stdin"], Some(bytes))
}

fn index_set(dir: &Path, entries: &[(&str, &str, &[u8])]) {
    let mut input = Vec::new();
    for (mode, oid, path) in entries {
        input.extend_from_slice(format!("{mode} {oid}\t").as_bytes());
        input.extend_from_slice(path);
        input.push(0);
    }
    sh_input(dir, &["update-index", "-z", "--index-info"], Some(&input));
}

fn commit(dir: &Path, subject: &str) {
    sh(dir, &["commit", "-q", "--allow-empty", "-m", subject]);
}

// Built once into a fixed folder (as `tmp/m5a-probe/build.sh`); a new version string builds a new
// folder. All entries go through the index, so names that are not UTF-8 and gitlinks need no
// worktree. Commits: base (root) → change → file to folder → folder to file → attributes.
fn fixture() -> &'static Path {
    static DIR: OnceLock<PathBuf> = OnceLock::new();
    DIR.get_or_init(|| {
        let dir = test_root().join("file-diff-fixture-v1");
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
    sh(r, &["init", "-q"]);
    sh(r, &["config", "uploadpack.allowFilter", "true"]);
    let b = |bytes: &[u8]| blob(r, bytes);
    let mut u16be = b"\xFE\xFF".to_vec();
    u16be.extend("hi\n".encode_utf16().flat_map(u16::to_be_bytes));
    let mut u16le = b"\xFF\xFE".to_vec();
    u16le.extend("h\u{e9}\n".encode_utf16().flat_map(u16::to_le_bytes));
    let base: Vec<(&str, String, &[u8])> = vec![
        ("100644", b(b"line one\nline two\nline three\n"), b"text.txt"),
        ("100644", b(b"a\r\nb\r\nc\r\n"), b"crlf.txt"),
        ("100644", b(b"bin\0ary"), b"bin.dat"),
        ("100644", b(b"\xEF\xBB\xBFbom utf8\n"), b"bom8.txt"),
        ("100644", b(&u16le), b"u16le.txt"),
        ("100644", b(&u16be), b"u16be.txt"),
        ("100644", b(b"caf\xe9 \x80\x9f\n"), b"latin1.txt"),
        (
            "100644",
            b(b"version https://git-lfs.github.com/spec/v1\noid sha256:abc\nsize 12\n"),
            b"lfs.bin",
        ),
        ("120000", b(b"tgt.txt"), b"link"),
        ("100644", b(b"run\n"), b"run.sh"),
        ("100644", b(b"renamed content\nmore\n"), b"dir/old.txt"),
        ("100644", b(b""), b"empty.txt"),
        ("100644", b(b"star\n"), b"st*.txt"),
        ("100644", b(b"x\n"), b"stX.txt"),
        ("160000", SUB1.to_string(), b"sub"),
        ("100644", b(b"aaa\n"), b"a"),
        ("100644", b(b"nl\n"), b"nl\nname.txt"),
        ("100644", b(b"e9\n"), b"lat\xe9.txt"),
        ("100644", b(b"ff\n"), b"lat\xff.txt"),
        ("100644", b(b"fffd\n"), b"lat\xef\xbf\xbd.txt"),
    ];
    let entries: Vec<(&str, &str, &[u8])> = base.iter().map(|(m, o, p)| (*m, o.as_str(), *p)).collect();
    index_set(r, &entries);
    commit(r, "base");

    let zero = "0".repeat(40);
    let change: Vec<(&str, String, &[u8])> = vec![
        ("100644", b(b"line one\nline 2\nline three\nline four\n"), b"text.txt"),
        ("100644", b(b"a\nb\nc\n"), b"crlf.txt"),
        ("100644", b(b"bin\0ary2"), b"bin.dat"),
        ("120000", b(b"run.sh"), b"link"),
        ("100755", b(b"run\n"), b"run.sh"),
        ("0", zero.clone(), b"dir/old.txt"),
        ("100644", b(b"renamed content\nmore\n"), b"dir/new.txt"),
        ("0", zero.clone(), b"empty.txt"),
        ("100644", b(b"added\n"), b"added.txt"),
        ("160000", SUB2.to_string(), b"sub"),
        ("100644", b(b"nl 2\n"), b"nl\nname.txt"),
        ("100644", b(b"e9 2\n"), b"lat\xe9.txt"),
        ("100644", b(b"ff 2\n"), b"lat\xff.txt"),
        ("100644", b(b"fffd 2\n"), b"lat\xef\xbf\xbd.txt"),
    ];
    let entries: Vec<(&str, &str, &[u8])> = change.iter().map(|(m, o, p)| (*m, o.as_str(), *p)).collect();
    index_set(r, &entries);
    commit(r, "change");

    let one = b(b"f\n");
    let names: Vec<Vec<u8>> = (0..10_000).map(|i| format!("a/f{i:05}.txt").into_bytes()).collect();
    let mut entries: Vec<(&str, &str, &[u8])> = vec![("0", &zero, b"a")];
    entries.extend(names.iter().map(|n| ("100644", one.as_str(), n.as_slice())));
    index_set(r, &entries);
    commit(r, "file to folder");

    let mut entries: Vec<(&str, &str, &[u8])> = names.iter().map(|n| ("0", zero.as_str(), n.as_slice())).collect();
    let four = b(b"bbb\n");
    entries.push(("100644", &four, b"a"));
    index_set(r, &entries);
    commit(r, "folder to file");

    let attrs = b(b"*.lf text eol=crlf\nfilt.txt filter=marker diff=marker\n");
    let lf = b(b"one\ntwo\n");
    let filt = b(b"filtered\n");
    index_set(
        r,
        &[
            ("100644", &attrs, b".gitattributes"),
            ("100644", &lf, b"eol.lf"),
            ("100644", &filt, b"filt.txt"),
        ],
    );
    commit(r, "attributes");
}

fn change() -> (&'static Path, String, String) {
    let r = fixture();
    let oid = oid_of(r, "change");
    let parent = parent_of(r, &oid);
    (r, oid, parent)
}

#[test]
fn a_modified_text_file_has_both_texts_and_both_oids() {
    let (r, oid, parent) = change();
    let d = read_ok(r, &oid, Some(&parent), &p("text.txt"));
    assert_eq!(d.state, DiffState::Text);
    assert_eq!(text(&d.old), "line one\nline two\nline three\n");
    assert_eq!(text(&d.new), "line one\nline 2\nline three\nline four\n");
    let (old, new) = (d.old.unwrap(), d.new.unwrap());
    assert_ne!(old.oid, new.oid);
    assert_eq!(old.oid, sh(r, &["rev-parse", &format!("{parent}:text.txt")]));
    assert_eq!(new.oid, sh(r, &["rev-parse", &format!("{oid}:text.txt")]));
    assert_eq!((old.size, new.size), (Some(29), Some(37)));
    assert_eq!(
        (old.encoding, new.encoding),
        (Some(TextEncoding::Utf8), Some(TextEncoding::Utf8))
    );
    assert_eq!((old.kind, new.kind), (FileKind::File, FileKind::File));
}

#[test]
fn added_deleted_and_root_files_have_one_side() {
    let (r, oid, parent) = change();
    let d = read_ok(r, &oid, Some(&parent), &p("added.txt"));
    assert!(d.old.is_none());
    assert_eq!(text(&d.new), "added\n");

    let d = read_ok(r, &oid, Some(&parent), &p("empty.txt"));
    assert!(d.new.is_none());
    assert_eq!(text(&d.old), "");
    assert_eq!(d.old.unwrap().size, Some(0));

    let root = oid_of(r, "base");
    let d = read_ok(r, &root, None, &p("text.txt"));
    assert!(d.old.is_none());
    assert_eq!(text(&d.new), "line one\nline two\nline three\n");
}

#[test]
fn a_rename_reads_the_old_side_from_the_old_path() {
    let (r, oid, parent) = change();
    let d = read(r, &oid, Some(&parent), &p("dir/new.txt"), Some(&p("dir/old.txt"))).unwrap();
    assert_eq!(text(&d.old), text(&d.new));
    assert_eq!(
        d.old.unwrap().oid,
        sh(r, &["rev-parse", &format!("{parent}:dir/old.txt")])
    );
    let d = read_ok(r, &oid, Some(&parent), &p("dir/new.txt"));
    assert!(
        d.old.is_none(),
        "without oldPath the old side is the new path, which did not exist"
    );
}

#[test]
fn mode_type_symlink_and_submodule_sides() {
    let (r, oid, parent) = change();
    let d = read_ok(r, &oid, Some(&parent), &p("run.sh"));
    let (old, new) = (d.old.clone().unwrap(), d.new.clone().unwrap());
    assert_eq!((old.kind, new.kind), (FileKind::File, FileKind::Exec));
    assert_eq!(old.oid, new.oid);
    assert_eq!(text(&d.old), text(&d.new));

    let d = read_ok(r, &oid, Some(&parent), &p("link"));
    assert_eq!(d.new.as_ref().unwrap().kind, FileKind::Symlink);
    assert_eq!((text(&d.old), text(&d.new)), ("tgt.txt", "run.sh"));

    let d = read_ok(r, &oid, Some(&parent), &p("sub"));
    assert_eq!(d.state, DiffState::Text);
    let (old, new) = (d.old.clone().unwrap(), d.new.clone().unwrap());
    assert_eq!((old.oid.as_str(), new.oid.as_str()), (SUB1, SUB2));
    assert_eq!((old.kind, old.size), (FileKind::Submodule, None));
    assert_eq!(text(&d.new), format!("Subproject commit {SUB2}\n"));
}

#[test]
fn a_file_replaced_by_a_large_folder_and_back_opens_with_small_output() {
    let r = fixture();
    let oid = oid_of(r, "file to folder");
    let d = read_ok(r, &oid, Some(&parent_of(r, &oid)), &p("a"));
    assert_eq!(text(&d.old), "aaa\n");
    assert!(d.new.is_none());
    let oid = oid_of(r, "folder to file");
    let d = read_ok(r, &oid, Some(&parent_of(r, &oid)), &p("a"));
    assert!(d.old.is_none());
    assert_eq!(text(&d.new), "bbb\n");
    let out = std::process::Command::new("git")
        .args([
            "-C",
            r.to_str().unwrap(),
            "--literal-pathspecs",
            "ls-tree",
            "-z",
            "--full-tree",
        ])
        .args([&parent_of(r, &oid), "--", "a"])
        .output()
        .unwrap();
    assert!(out.stdout.len() < 200, "{} bytes", out.stdout.len());
}

#[test]
fn odd_names_are_read_by_their_bytes() {
    let (r, oid, parent) = change();
    let d = read_ok(r, &oid, Some(&parent), &p("nl\nname.txt"));
    assert_eq!((text(&d.old), text(&d.new)), ("nl\n", "nl 2\n"));
    for (name, old, new) in [
        (&b"lat\xe9.txt"[..], "e9\n", "e9 2\n"),
        (b"lat\xff.txt", "ff\n", "ff 2\n"),
        (b"lat\xef\xbf\xbd.txt", "fffd\n", "fffd 2\n"),
    ] {
        let d = read(r, &oid, Some(&parent), &pb(name), None).unwrap();
        assert_eq!((text(&d.old), text(&d.new)), (old, new), "{name:?}");
    }
}

#[test]
fn a_star_in_a_path_is_literal() {
    let r = fixture();
    let root = oid_of(r, "base");
    assert_eq!(text(&read_ok(r, &root, None, &p("st*.txt")).new), "star\n");
    assert_eq!(text(&read_ok(r, &root, None, &p("stX.txt")).new), "x\n");
}

#[test]
fn binary_content_has_no_text() {
    let (r, oid, parent) = change();
    let d = read_ok(r, &oid, Some(&parent), &p("bin.dat"));
    assert_eq!(d.state, DiffState::Binary);
    let (old, new) = (d.old.unwrap(), d.new.unwrap());
    assert!(old.text.is_none() && new.text.is_none() && new.encoding.is_none());
    assert_eq!((old.size, new.size), (Some(7), Some(8)));
}

#[test]
fn boms_utf16_and_windows_1252_decode() {
    let r = fixture();
    let root = oid_of(r, "base");
    let side = |name: &str| read_ok(r, &root, None, &p(name)).new.unwrap();
    let s = side("bom8.txt");
    assert_eq!(
        (s.text.as_deref(), s.encoding),
        (Some("bom utf8\n"), Some(TextEncoding::Utf8Bom))
    );
    let s = side("u16le.txt");
    assert_eq!(
        (s.text.as_deref(), s.encoding),
        (Some("h\u{e9}\n"), Some(TextEncoding::Utf16Le))
    );
    let s = side("u16be.txt");
    assert_eq!(
        (s.text.as_deref(), s.encoding),
        (Some("hi\n"), Some(TextEncoding::Utf16Be))
    );
    let s = side("latin1.txt");
    assert_eq!(
        (s.text.as_deref(), s.encoding),
        (Some("caf\u{e9} \u{20ac}\u{178}\n"), Some(TextEncoding::Windows1252))
    );
    let s = side("lfs.bin");
    assert!(
        s.text
            .unwrap()
            .starts_with("version https://git-lfs.github.com/spec/v1\n")
    );
}

#[test]
fn decode_rules() {
    assert_eq!(decode(b"\xFF\xFEa\0"), Decoded::Text("a".into(), TextEncoding::Utf16Le));
    assert_eq!(
        decode(b"\xFF\xFEa\0b"),
        Decoded::Text("a\u{FFFD}".into(), TextEncoding::Utf16Le)
    );
    assert_eq!(decode(b"a\0b"), Decoded::Binary);
    let mut late = vec![b'a'; 8000];
    late.push(0);
    assert!(matches!(decode(&late), Decoded::Text(_, TextEncoding::Utf8)));
    assert_eq!(
        decode(b"\x81\x8d\x8f\x90\x9d"),
        Decoded::Text("\u{81}\u{8d}\u{8f}\u{90}\u{9d}".into(), TextEncoding::Windows1252)
    );
    assert_eq!(decode(b""), Decoded::Text(String::new(), TextEncoding::Utf8));
}

#[test]
fn stored_bytes_without_filters_eol_or_external_diff() {
    let t = tempdir();
    let url = format!("file://{}", fixture().display());
    sh(t.path(), &["clone", "-q", "--no-checkout", &url, "c"]);
    let r = canon(&t.path().join("c"));
    let script = r.join("mark.sh");
    std::fs::write(&script, "#!/bin/sh\necho ran >> \"$(dirname \"$0\")/marker\"\ncat\n").unwrap();
    use std::os::unix::fs::PermissionsExt;
    std::fs::set_permissions(&script, std::fs::Permissions::from_mode(0o755)).unwrap();
    let s = script.to_str().unwrap();
    for (k, v) in [
        ("filter.marker.smudge", s),
        ("filter.marker.clean", s),
        ("diff.marker.textconv", s),
        ("diff.external", s),
        ("core.autocrlf", "true"),
    ] {
        sh(&r, &["config", k, v]);
    }
    std::fs::write(
        r.join(".git/info/attributes"),
        "*.lf text eol=crlf\nfilt.txt filter=marker diff=marker\n",
    )
    .unwrap();
    let oid = oid_of(&r, "attributes");
    let parent = parent_of(&r, &oid);
    assert_eq!(text(&read_ok(&r, &oid, Some(&parent), &p("eol.lf")).new), "one\ntwo\n");
    assert_eq!(
        text(&read_ok(&r, &oid, Some(&parent), &p("filt.txt")).new),
        "filtered\n"
    );
    assert!(!r.join("marker").exists());
    sh(&r, &["cat-file", "--filters", &format!("{oid}:filt.txt")]);
    assert!(
        r.join("marker").exists(),
        "positive control: --filters runs the smudge filter"
    );
}

// Logs the Git subcommand (`show`, `rev-parse`, `ls-tree`, `--batch-check`, `--batch`) into
// `<repo>/.git/calls`, then runs the real Git.
fn counting() -> Git {
    Git::new(
        cached_script(
            "#!/bin/sh\ncase \"$3\" in --literal-pathspecs|cat-file) n=\"$4\";; *) n=\"$3\";; esac\necho \"$n\" >> \"$2/.git/calls\"\nexec git \"$@\"\n",
        ),
        Version(2, 50, 0),
    )
}

fn logged(dir: &Path) -> Vec<String> {
    std::fs::read_to_string(dir.join(".git/calls"))
        .unwrap_or_default()
        .lines()
        .map(str::to_string)
        .collect()
}

fn clone(args: &[&str]) -> (tempfile::TempDir, PathBuf) {
    let t = tempdir();
    let url = format!("file://{}", fixture().display());
    let mut all = vec!["clone", "-q", "--no-checkout"];
    all.extend_from_slice(args);
    all.extend([url.as_str(), "c"]);
    sh(t.path(), &all);
    let dir = canon(&t.path().join("c"));
    (t, dir)
}

#[test]
fn a_side_above_the_limit_is_too_large_without_a_content_read() {
    let (_t, r) = clone(&[]);
    let oid = oid_of(&r, "change");
    let parent = parent_of(&r, &oid);
    let reader = Reader::new(Limits {
        max_side_bytes: 30,
        ..Limits::default()
    });
    let d = reader
        .read(&counting(), &req(), &r, &oid, Some(&parent), &p("text.txt"), None)
        .unwrap();
    assert_eq!(d.state, DiffState::TooLarge);
    let (old, new) = (d.old.unwrap(), d.new.unwrap());
    assert_eq!((old.size, new.size), (Some(29), Some(37)));
    assert!(old.text.is_none() && new.text.is_none());
    assert_eq!(logged(&r), vec!["show", "ls-tree", "ls-tree", "--batch-check"]);
}

#[test]
fn a_partial_clone_is_unavailable() {
    let (_t, r) = clone(&["--filter=blob:none"]);
    let oid = oid_of(&r, "change");
    let d = read_ok(&r, &oid, Some(&parent_of(&r, &oid)), &p("text.txt"));
    assert_eq!(d.state, DiffState::Unavailable);
    let (old, new) = (d.old.unwrap(), d.new.unwrap());
    assert_eq!((old.size, new.size), (None, None));
    assert!(!old.oid.is_empty() && new.text.is_none());
}

fn shallow() -> (tempfile::TempDir, PathBuf, String) {
    let (t, r) = clone(&["--depth", "1"]);
    let head = sh(&r, &["rev-parse", "HEAD"]);
    (t, r, head)
}

#[test]
fn a_shallow_boundary_is_not_known_and_reads_no_tree() {
    let (_t, r, head) = shallow();
    let err = read_with(&counting(), &r, &head, None, &p(".gitattributes"), None).unwrap_err();
    assert_eq!(err.code, ErrorCode::GitFailed);
    assert!(err.message.contains("not known"), "{err:?}");
    assert_eq!(logged(&r), vec!["show", "rev-parse", "show"]);
}

#[test]
fn a_deepen_during_the_boundary_check_is_history_changed() {
    let (_t, r, head) = shallow();
    let r2 = r.clone();
    let reader = Reader::default().with_hook(Box::new(move |stage, _| {
        if stage == Stage::ShallowRead {
            sh(&r2, &["fetch", "-q", "--deepen", "1"]);
        }
    }));
    let err = reader
        .read(&git(), &req(), &r, &head, None, &p(".gitattributes"), None)
        .unwrap_err();
    assert_eq!(err.code, ErrorCode::HistoryChanged);
}

#[test]
fn commit_and_base_checks() {
    let (r, oid, parent) = change();
    let code = |o: &str, b: Option<&str>| read(r, o, b, &p("text.txt"), None).unwrap_err().code;
    assert_eq!(code(&"1".repeat(40), None), ErrorCode::CommitNotFound);
    let tree = sh(r, &["rev-parse", &format!("{oid}^{{tree}}")]);
    assert_eq!(code(&tree, None), ErrorCode::CommitNotFound);
    assert_eq!(code(&oid, Some(&oid)), ErrorCode::GitFailed);
    assert_eq!(code(&oid, None), ErrorCode::GitFailed);
    let err = read(r, &oid, Some(&parent), &p("nothing.txt"), None).unwrap_err();
    assert_eq!(err.code, ErrorCode::GitFailed);
    assert!(err.message.contains("not in this commit"), "{err:?}");
}

#[test]
fn an_unchanged_file_has_equal_sides() {
    let r = fixture();
    let oid = oid_of(r, "folder to file");
    let d = read_ok(r, &oid, Some(&parent_of(r, &oid)), &p("text.txt"));
    assert_eq!(d.state, DiffState::Text);
    assert_eq!(text(&d.old), text(&d.new));
}

#[test]
fn bad_ids_and_paths_fail_without_a_spawn() {
    let t = tempdir();
    let fake = fake_git();
    for (oid, parent, path) in [
        ("x", None, p("a")),
        (A, Some("zz"), p("a")),
        (A, Some(B), p("")),
        (A, Some(B), p("/a")),
        (A, Some(B), p("a/")),
        (A, Some(B), p("a//b")),
        (A, Some(B), p("a/../b")),
        (A, Some(B), p("./a")),
        (A, Some(B), p("a\0b")),
        (
            A,
            Some(B),
            PathArg {
                text: "a".into(),
                bytes: Some("6g".into()),
            },
        ),
        (
            A,
            Some(B),
            PathArg {
                text: "a".into(),
                bytes: Some("616".into()),
            },
        ),
    ] {
        let err = read_with(&fake, t.path(), oid, parent, &path, None).unwrap_err();
        assert_eq!(err.code, ErrorCode::GitFailed, "{oid} {path:?}");
    }
    assert!(calls(t.path()).is_empty());
}

// A fake Git for the framing tests: `show` prints `$dir/parents`, `ls-tree` prints `$dir/tree`,
// `cat-file --batch-check` and `--batch` print `$dir/check` and `$dir/batch` (after reading
// stdin), or stop as `$dir/mode` says.
fn fake_git() -> Git {
    let body = "#!/bin/sh
dir=\"$2\"; shift 2
case \"$1\" in --literal-pathspecs|cat-file) n=\"$2\";; *) n=\"$1\";; esac
echo \"$n\" >> \"$dir/calls\"
mode=$(cat \"$dir/mode\" 2>/dev/null)
case \"$n\" in
  show) cat \"$dir/parents\" ;;
  ls-tree) cat \"$dir/tree\" ;;
  --batch-check)
    case \"$mode\" in
      slow) exec sleep 30 ;;
      noread) exit 0 ;;
      hold) echo $$ > \"$dir/pid\"; exec sleep 30 ;;
    esac
    cat > /dev/null; cat \"$dir/check\" ;;
  --batch) cat > /dev/null; cat \"$dir/batch\" ;;
  *) exit 2 ;;
esac
";
    Git::new(cached_script(body), Version(2, 50, 0))
}

fn calls(dir: &Path) -> Vec<String> {
    std::fs::read_to_string(dir.join("calls"))
        .unwrap_or_default()
        .lines()
        .map(str::to_string)
        .collect()
}

// Both sides are the same blob C of `size` bytes at path `f`.
fn fake_dir(check: &[u8], batch: &[u8]) -> tempfile::TempDir {
    let t = tempdir();
    std::fs::write(t.path().join("parents"), format!("{B}\n")).unwrap();
    std::fs::write(t.path().join("tree"), format!("100644 blob {C}\tf\0")).unwrap();
    std::fs::write(t.path().join("check"), check).unwrap();
    std::fs::write(t.path().join("batch"), batch).unwrap();
    t
}

fn fake_read(t: &tempfile::TempDir) -> AppResult<FileDiff> {
    read_with(&fake_git(), t.path(), A, Some(B), &p("f"), None)
}

fn good_check() -> String {
    format!("{C} blob 3\n{C} blob 3\n")
}

fn good_batch() -> String {
    format!("{C} blob 3\nab\n\n{C} blob 3\nab\n\n")
}

#[test]
fn the_fake_framing_is_accepted() {
    let t = fake_dir(good_check().as_bytes(), good_batch().as_bytes());
    let d = fake_read(&t).unwrap();
    assert_eq!((text(&d.old), text(&d.new)), ("ab\n", "ab\n"));
    assert_eq!(
        calls(t.path()),
        vec!["show", "ls-tree", "ls-tree", "--batch-check", "--batch"]
    );
}

#[test]
fn missing_after_the_check_is_unavailable() {
    let t = fake_dir(
        good_check().as_bytes(),
        format!("{C} blob 3\nab\n\n{C} missing\n").as_bytes(),
    );
    let d = fake_read(&t).unwrap();
    assert_eq!(d.state, DiffState::Unavailable);
    assert_eq!((d.old.unwrap().size, d.new.unwrap().size), (Some(3), None));
}

#[test]
fn framing_errors_are_git_failed() {
    let good = good_batch();
    let checks = [
        format!("{A} blob 3\n{C} blob 3\n"),
        format!("{C} tree 3\n{C} blob 3\n"),
        format!("{C} blob x\n{C} blob 3\n"),
        format!("{C} blob 3\n"),
        format!("{C} blob 3\n{C} blob 3\n{C} blob 3\n"),
        format!("{C} blob 3\n{C} blob 3"),
    ];
    for check in &checks {
        let t = fake_dir(check.as_bytes(), good.as_bytes());
        assert_eq!(fake_read(&t).unwrap_err().code, ErrorCode::GitFailed, "{check:?}");
    }
    let batches = [
        format!("{C} blob 4\nab\n\n{C} blob 3\nab\n\n"),
        format!("{C} blob 3\nab\n\n{C} blob 3\nab"),
        format!("{C} blob 3\nab\nX{C} blob 3\nab\n\n"),
        format!("{C} blob 3\nab\n\n{C} blob 3\nab\n\nextra"),
        format!("{A} blob 3\nab\n\n{C} blob 3\nab\n\n"),
    ];
    for batch in &batches {
        let t = fake_dir(good_check().as_bytes(), batch.as_bytes());
        assert_eq!(fake_read(&t).unwrap_err().code, ErrorCode::GitFailed, "{batch:?}");
    }
}

#[test]
fn bad_tree_entries_are_git_failed() {
    for tree in [
        format!("100644 blob {C}\tg\0"),
        format!("100644 blob {C}\tf\0100644 blob {C}\tf\0"),
        format!("100644 blob {C}\tf"),
        format!("100644 commit {C}\tf\0"),
        format!("100600 blob {C}\tf\0"),
        "100644 blob abc\tf\0".to_string(),
    ] {
        let t = fake_dir(good_check().as_bytes(), good_batch().as_bytes());
        std::fs::write(t.path().join("tree"), &tree).unwrap();
        assert_eq!(fake_read(&t).unwrap_err().code, ErrorCode::GitFailed, "{tree:?}");
    }
    let t = fake_dir(good_check().as_bytes(), good_batch().as_bytes());
    std::fs::write(t.path().join("tree"), format!("040000 tree {C}\tf\0")).unwrap();
    assert!(fake_read(&t).unwrap_err().message.contains("not in this commit"));
}

fn pid_gone(pid: libc::pid_t) -> bool {
    unsafe { libc::kill(pid, 0) != 0 }
}

#[test]
fn a_failed_stdin_write_kills_and_reaps_the_child() {
    let t = fake_dir(good_check().as_bytes(), good_batch().as_bytes());
    std::fs::write(t.path().join("mode"), "hold").unwrap();
    FAIL_INPUT.with(|f| f.set(true));
    let err = fake_read(&t);
    FAIL_INPUT.with(|f| f.set(false));
    let err = err.unwrap_err();
    assert_eq!(err.code, ErrorCode::GitFailed);
    assert!(err.message.contains("input"), "{err:?}");
    if let Ok(pid) = std::fs::read_to_string(t.path().join("pid")) {
        assert!(pid_gone(pid.trim().parse().unwrap()));
    }
}

#[test]
fn a_child_that_exits_without_reading_stdin_is_git_failed() {
    let t = fake_dir(good_check().as_bytes(), good_batch().as_bytes());
    std::fs::write(t.path().join("mode"), "noread").unwrap();
    assert_eq!(fake_read(&t).unwrap_err().code, ErrorCode::GitFailed);
}

#[test]
fn a_slow_git_is_a_timeout() {
    let t = fake_dir(good_check().as_bytes(), good_batch().as_bytes());
    std::fs::write(t.path().join("mode"), "slow").unwrap();
    let reader = Reader::new(Limits {
        check_timeout: Duration::from_millis(300),
        ..Limits::default()
    });
    let start = Instant::now();
    let err = reader
        .read(&fake_git(), &req(), t.path(), A, Some(B), &p("f"), None)
        .unwrap_err();
    assert_eq!(err.code, ErrorCode::GitTimeout);
    assert!(start.elapsed() < Duration::from_secs(2));
}

#[test]
fn serialized_shape_matches_the_typescript_types() {
    let d = FileDiff {
        state: DiffState::TooLarge,
        old: None,
        new: Some(DiffSide {
            oid: C.into(),
            kind: FileKind::Exec,
            size: None,
            text: Some("t".into()),
            encoding: Some(TextEncoding::Utf8Bom),
            lines: None,
        }),
    };
    assert_eq!(
        serde_json::to_value(&d).unwrap(),
        serde_json::json!({
            "state": "too_large",
            "old": null,
            "new": { "oid": C, "kind": "exec", "size": null, "text": "t", "encoding": "utf-8-bom" }
        })
    );
    let many = FileDiff {
        state: DiffState::TooManyLines,
        old: None,
        new: Some(DiffSide {
            oid: C.into(),
            kind: FileKind::File,
            size: Some(9),
            text: None,
            encoding: None,
            lines: Some(300_000),
        }),
    };
    assert_eq!(
        serde_json::to_value(&many).unwrap(),
        serde_json::json!({
            "state": "too_many_lines",
            "old": null,
            "new": { "oid": C, "kind": "file", "size": 9, "lines": 300_000 }
        })
    );
    for (e, s) in [
        (TextEncoding::Utf8, "utf-8"),
        (TextEncoding::Utf16Le, "utf-16le"),
        (TextEncoding::Utf16Be, "utf-16be"),
        (TextEncoding::Windows1252, "windows-1252"),
    ] {
        assert_eq!(serde_json::to_value(e).unwrap(), serde_json::json!(s));
    }
    let arg: PathArg = serde_json::from_str(r#"{"text":"a","bytes":"61"}"#).unwrap();
    assert_eq!(arg.bytes.as_deref(), Some("61"));
    let arg: PathArg = serde_json::from_str(r#"{"text":"a"}"#).unwrap();
    assert!(arg.bytes.is_none());
}

// `show -s` runs rename detection unless `--no-renames` is given; in a partial clone that needs
// blobs that are not there, so the shared commit read failed for M4 details too.
#[test]
fn the_commit_read_needs_no_blob_in_a_partial_clone() {
    let (_t, r) = clone(&["--filter=blob:none"]);
    let oid = oid_of(&r, "change");
    let parent = parent_of(&r, &oid);
    let d = crate::git::details::Reader::default()
        .read(&git(), &req(), &r, &oid, Some(&parent))
        .unwrap_or_else(|e| panic!("{e:?}"));
    assert_eq!(d.parents, vec![parent]);
}

// Dumps the details and every file diff of a commit as JSON, for the headless WebKit checks of
// the commit view (`tmp/m5a-t4/webkit/check.cjs`).
// Run: DUMP_REPO=<repo> DUMP_OUT=<file.json> cargo test -- --ignored dump_commit_diffs
#[test]
#[ignore]
fn dump_commit_diffs() {
    let repo = canon(Path::new(&std::env::var("DUMP_REPO").unwrap()));
    let out = std::env::var("DUMP_OUT").unwrap();
    let oid = sh(&repo, &["rev-parse", "HEAD"]);
    let parent = sh(&repo, &["rev-parse", "HEAD^"]);
    let details = crate::git::details::Reader::default()
        .read(&git(), &req(), &repo, &oid, Some(&parent))
        .unwrap();
    let mut diffs = serde_json::Map::new();
    for f in &details.files {
        let path = PathArg {
            text: f.path.clone(),
            bytes: f.path_bytes.clone(),
        };
        let old = f.old_path.as_ref().map(|t| PathArg {
            text: t.clone(),
            bytes: f.old_path_bytes.clone(),
        });
        let d = read(&repo, &oid, Some(&parent), &path, old.as_ref())
            .map(|d| serde_json::to_value(d).unwrap())
            .unwrap_or_else(|e| serde_json::to_value(e).unwrap());
        diffs.insert(f.path_bytes.clone().unwrap_or_else(|| f.path.clone()), d);
    }
    let json = serde_json::json!({ "details": details, "diffs": diffs });
    std::fs::write(out, serde_json::to_vec(&json).unwrap()).unwrap();
}

// The large-diff fixture of Task 6 (docs/plans/completed/m5a-diff.md, Measurements): 1, 5 and 9.9 MB text
// files changed in about 1.5 % of lines, an 11 MB file, 300 000 short lines, one 2 MB line, a
// binary and a CRLF file, and a commit that changes 1 000 small files. It prints the reader
// timings and, with DUMP_DIR set, writes the details and each file diff as JSON for the
// headless view measurements. Run:
// cargo test --release -- --ignored diff_fixture --nocapture
#[test]
#[ignore]
fn diff_fixture() {
    let dir = test_root().join("../fixtures/diff-large");
    if !dir.join(".git/refs/heads/main").exists() {
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        sh(&dir, &["init", "-q"]);
        let text = |bytes: usize, edit: bool| -> String {
            let mut s = String::new();
            let mut i = 0;
            while s.len() < bytes {
                let mut l = format!("line {i} const value_{i} = compute({i}, \"some text to make the line longer\");");
                if edit && i % 67 == 13 {
                    l.push_str(" // edit");
                }
                s.push_str(&l);
                s.push('\n');
                i += 1;
            }
            s
        };
        let short = |edit: bool| -> String {
            (0..300_000)
                .map(|i| {
                    if edit && i % 67 == 13 {
                        format!("x{i}\n")
                    } else {
                        format!("{i}\n")
                    }
                })
                .collect()
        };
        let long = |edit: bool| -> String {
            let mut s: String = (0..200_000).map(|i| format!("{:09}", i)).collect::<Vec<_>>().join(",");
            if edit {
                s.replace_range(1_000_000..1_000_009, "EDITEDXXX");
            }
            s.push('\n');
            s
        };
        let mut script = String::new();
        let m = |s: &mut String, path: &str, data: &[u8]| {
            s.push_str(&format!("M 100644 inline {path}\ndata {}\n", data.len()));
            s.push_str(&String::from_utf8_lossy(data));
            s.push('\n');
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
        let small = |edit: bool| -> String {
            (0..200)
                .map(|i| {
                    if edit && i == 50 {
                        "changed line\n".to_string()
                    } else {
                        format!("small line {i}\n")
                    }
                })
                .collect()
        };
        commit(&mut script, "base", 1);
        {
            let edit = false;
            m(&mut script, "small.txt", small(edit).as_bytes());
            m(&mut script, "m1.txt", text(1 << 20, edit).as_bytes());
            m(&mut script, "m5.txt", text(5 << 20, edit).as_bytes());
            m(&mut script, "m99.txt", text(9_900_000, edit).as_bytes());
            m(&mut script, "big11.txt", text(11 << 20, edit).as_bytes());
            m(&mut script, "lines300k.txt", short(edit).as_bytes());
            m(&mut script, "longline.txt", long(edit).as_bytes());
            m(&mut script, "crlf.txt", b"a\r\nb\r\nc\r\n");
            m(&mut script, "bin.dat", b"bin\0ary");
        }
        commit(&mut script, "change large files", 2);
        m(&mut script, "small.txt", small(true).as_bytes());
        m(&mut script, "m1.txt", text(1 << 20, true).as_bytes());
        m(&mut script, "m5.txt", text(5 << 20, true).as_bytes());
        m(&mut script, "m99.txt", text(9_900_000, true).as_bytes());
        m(&mut script, "big11.txt", text(11 << 20, true).as_bytes());
        m(&mut script, "lines300k.txt", short(true).as_bytes());
        m(&mut script, "longline.txt", long(true).as_bytes());
        m(&mut script, "crlf.txt", b"a\nb\nc\n");
        m(&mut script, "bin.dat", b"bin\0ary2");
        commit(&mut script, "add 1000 files", 3);
        for i in 0..1000 {
            m(
                &mut script,
                &format!("many/d{:02}/f{i:04}.txt", i / 50),
                small(false).as_bytes(),
            );
        }
        commit(&mut script, "change 1000 files", 4);
        for i in 0..1000 {
            m(
                &mut script,
                &format!("many/d{:02}/f{i:04}.txt", i / 50),
                small(true).as_bytes(),
            );
        }
        let mut cmd = std::process::Command::new("git");
        cmd.args(["fast-import", "--quiet"])
            .current_dir(&dir)
            .env("GIT_CEILING_DIRECTORIES", test_root().join(".."))
            .stdin(std::process::Stdio::piped());
        let mut child = crate::git::process::spawn(&mut cmd).unwrap();
        use std::io::Write;
        child.stdin.take().unwrap().write_all(script.as_bytes()).unwrap();
        assert!(child.wait().unwrap().success());
    }
    lines_fixture();
    let dir = canon(&dir);
    let reader = Reader::default();
    let large = sh(&dir, &["rev-parse", "main~2"]);
    let large_parent = sh(&dir, &["rev-parse", "main~3"]);
    let g = git();
    let time = |path: &str, runs: usize| -> (Vec<Duration>, FileDiff) {
        let mut times = Vec::new();
        let mut last = None;
        for _ in 0..runs {
            let start = Instant::now();
            let d = reader
                .read(&g, &req(), &dir, &large, Some(&large_parent), &p(path), None)
                .unwrap();
            times.push(start.elapsed());
            last = Some(d);
        }
        times.sort();
        (times, last.unwrap())
    };
    for (path, runs) in [
        ("small.txt", 20),
        ("m1.txt", 5),
        ("m5.txt", 5),
        ("m99.txt", 5),
        ("big11.txt", 5),
        ("lines300k.txt", 5),
        ("longline.txt", 5),
    ] {
        let (t, d) = time(path, runs);
        println!(
            "{path:<14} {:?}: median {:?}, min {:?}, max {:?} ({runs} runs)",
            d.state,
            t[t.len() / 2],
            t[0],
            t[t.len() - 1]
        );
    }
    if let Ok(out) = std::env::var("DUMP_DIR") {
        let out = Path::new(&out);
        std::fs::create_dir_all(out.join("diffs")).unwrap();
        for (name, rev) in [("large", "main~2"), ("many", "main")] {
            let oid = sh(&dir, &["rev-parse", rev]);
            let parent = sh(&dir, &["rev-parse", &format!("{rev}^")]);
            let details = crate::git::details::Reader::default()
                .read(&git(), &req(), &dir, &oid, Some(&parent))
                .unwrap();
            std::fs::write(out.join(format!("{name}.json")), serde_json::to_vec(&details).unwrap()).unwrap();
            for f in &details.files {
                let d = reader
                    .read(&git(), &req(), &dir, &oid, Some(&parent), &p(&f.path), None)
                    .unwrap();
                let file = format!("{}-{}.json", &oid[..7], f.path.replace('/', "_"));
                std::fs::write(out.join("diffs").join(file), serde_json::to_vec(&d).unwrap()).unwrap();
            }
        }
    }
}

#[test]
fn line_count_follows_the_editor_line_rule() {
    for (text, n) in [
        ("", 1),
        ("a", 1),
        ("a\n", 2),
        ("a\r\n", 2),
        ("a\r", 2),
        ("\r\n\r", 3),
        ("a\r\rb\n\nc\r\n", 6),
        ("\n\r", 3),
    ] {
        assert_eq!(line_count(text), n, "{text:?}");
    }
    assert_eq!(line_count(&"x\r".repeat(199_999)), 200_000);
    assert_eq!(line_count(&"x\r".repeat(200_000)), 200_001);
    assert_eq!(line_count(&"x\r\n".repeat(199_999)), 200_000);
    assert_eq!(line_count(&"x\n".repeat(200_000)), 200_001);
    assert_eq!(line_count(&format!("{}x", "x\n".repeat(199_999))), 200_000);
}

// Commit "before" has the old sides, "after" the new ones; each case names a file.
fn lines_repo(files: &[(&str, &[u8], &[u8])]) -> (tempfile::TempDir, PathBuf, String, String) {
    let t = tempdir();
    let r = canon(t.path());
    sh(&r, &["init", "-q"]);
    let before: Vec<(String, &str)> = files.iter().map(|(n, old, _)| (blob(&r, old), *n)).collect();
    let entries: Vec<(&str, &str, &[u8])> = before
        .iter()
        .map(|(o, n)| ("100644", o.as_str(), n.as_bytes()))
        .collect();
    index_set(&r, &entries);
    commit(&r, "before");
    let after: Vec<(String, &str)> = files.iter().map(|(n, _, new)| (blob(&r, new), *n)).collect();
    let entries: Vec<(&str, &str, &[u8])> = after
        .iter()
        .map(|(o, n)| ("100644", o.as_str(), n.as_bytes()))
        .collect();
    index_set(&r, &entries);
    commit(&r, "after");
    let oid = oid_of(&r, "after");
    let parent = parent_of(&r, &oid);
    (t, r, oid, parent)
}

fn utf16le(text: &str) -> Vec<u8> {
    let mut out = b"\xFF\xFE".to_vec();
    out.extend(text.encode_utf16().flat_map(u16::to_le_bytes));
    out
}

#[test]
fn a_side_above_the_line_limit_is_too_many_lines_with_both_counts() {
    let at = "x\n".repeat(9).into_bytes();
    let over_lf = "x\n".repeat(10).into_bytes();
    let over_crlf = "x\r\n".repeat(10).into_bytes();
    let at_cr = "x\r".repeat(9).into_bytes();
    let over_cr = "x\r".repeat(10).into_bytes();
    let over_mixed = b"a\nb\r\nc\rd\ne\r\nf\rg\nh\r\ni\rj\n".to_vec();
    let at_u16 = utf16le(&"x\n".repeat(9));
    let over_u16 = utf16le(&"x\n".repeat(10));
    let (_t, r, oid, parent) = lines_repo(&[
        ("both-at.txt", &at, &at_cr),
        ("new-lf.txt", &at, &over_lf),
        ("new-crlf.txt", &at, &over_crlf),
        ("new-cr.txt", &at_cr, &over_cr),
        ("old-mixed.txt", &over_mixed, &at),
        ("u16.txt", &at_u16, &over_u16),
        ("u16-at.txt", &at_u16, &at_u16[..at_u16.len() - 2]),
    ]);
    let reader = Reader::new(Limits {
        max_side_lines: 10,
        ..Limits::default()
    });
    let g = git();
    let read = |name: &str| {
        reader
            .read(&g, &req(), &r, &oid, Some(&parent), &p(name), None)
            .unwrap()
    };
    let lines = |d: &FileDiff| {
        (
            d.old.as_ref().and_then(|s| s.lines),
            d.new.as_ref().and_then(|s| s.lines),
        )
    };
    let d = read("both-at.txt");
    assert_eq!(d.state, DiffState::Text);
    assert_eq!(lines(&d), (None, None));
    for (name, old, new) in [
        ("new-lf.txt", 10, 11),
        ("new-crlf.txt", 10, 11),
        ("new-cr.txt", 10, 11),
        ("old-mixed.txt", 11, 10),
        ("u16.txt", 10, 11),
    ] {
        let d = read(name);
        assert_eq!(d.state, DiffState::TooManyLines, "{name}");
        assert_eq!(lines(&d), (Some(old), Some(new)), "{name}");
        let (o, n) = (d.old.unwrap(), d.new.unwrap());
        assert!(o.text.is_none() && n.text.is_none() && o.encoding.is_none(), "{name}");
        assert!(o.size.is_some() && n.size.is_some(), "{name}");
    }
    assert_eq!(read("u16-at.txt").state, DiffState::Text);
}

#[test]
fn the_default_line_limit_is_200_000() {
    let at = "x\r".repeat(199_999).into_bytes();
    let over = "x\r".repeat(200_000).into_bytes();
    let (_t, r, oid, parent) = lines_repo(&[("at.txt", b"a\n", &at), ("over.txt", b"a\n", &over)]);
    assert_eq!(read_ok(&r, &oid, Some(&parent), &p("at.txt")).state, DiffState::Text);
    let d = read_ok(&r, &oid, Some(&parent), &p("over.txt"));
    assert_eq!(d.state, DiffState::TooManyLines);
    assert_eq!(d.new.and_then(|s| s.lines), Some(200_001));
}

#[test]
fn too_large_comes_first_and_binary_stays_binary() {
    let (_t, r) = clone(&[]);
    let oid = oid_of(&r, "change");
    let parent = parent_of(&r, &oid);
    let reader = Reader::new(Limits {
        max_side_bytes: 30,
        max_side_lines: 0,
        ..Limits::default()
    });
    let d = reader
        .read(&counting(), &req(), &r, &oid, Some(&parent), &p("text.txt"), None)
        .unwrap();
    assert_eq!(d.state, DiffState::TooLarge);
    assert!(!logged(&r).iter().any(|c| c == "--batch"));
    let reader = Reader::new(Limits {
        max_side_lines: 0,
        ..Limits::default()
    });
    let d = reader
        .read(&git(), &req(), &r, &oid, Some(&parent), &p("bin.dat"), None)
        .unwrap();
    assert_eq!(d.state, DiffState::Binary);
    assert!(d.new.unwrap().lines.is_none());
}

// Fixture v2 (M5b): `tmp/fixtures/diff-lines`, a separate repository so the M5a `diff-large` rows
// stay the same. Commit "lines around the limit" changes a 199 999-line and a 200 001-line file
// (short lines, one change per 67 lines, well under 8 MiB).
fn lines_fixture() {
    let dir = test_root().join("../fixtures/diff-lines");
    if dir.join(".ready").exists() {
        return;
    }
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();
    let r = canon(&dir);
    sh(&r, &["init", "-q", "-b", "main"]);
    let body = |n: usize, edit: bool| -> Vec<u8> {
        let mut s = String::new();
        for i in 0..n - 1 {
            if edit && i % 67 == 13 {
                s.push_str(&format!("x{i}\n"));
            } else {
                s.push_str(&format!("{i}\n"));
            }
        }
        s.push_str("end");
        s.into_bytes()
    };
    for (subject, edit) in [("lines base", false), ("lines around the limit", true)] {
        let a = blob(&r, &body(199_999, edit));
        let b = blob(&r, &body(200_001, edit));
        index_set(
            &r,
            &[
                ("100644", a.as_str(), b"lines199999.txt"),
                ("100644", b.as_str(), b"lines200001.txt"),
            ],
        );
        commit(&r, subject);
    }
    let oid = oid_of(&r, "lines around the limit");
    let parent = parent_of(&r, &oid);
    for (name, state, lines) in [
        ("lines199999.txt", DiffState::Text, None),
        ("lines200001.txt", DiffState::TooManyLines, Some(200_001)),
    ] {
        let d = read_ok(&r, &oid, Some(&parent), &p(name));
        assert_eq!(d.state, state, "{name}");
        assert_eq!(d.new.as_ref().and_then(|s| s.lines), lines, "{name}");
        if let Some(t) = d.new.and_then(|s| s.text) {
            assert_eq!(line_count(&t), 199_999);
        }
    }
    std::fs::write(r.join(".ready"), "").unwrap();
    println!("lines fixture: {}", r.display());
}

fn range_read(dir: &Path, oid: &str, base: Option<&str>, path: &PathArg) -> AppResult<FileDiff> {
    Reader::default().read_with(&git(), &req(), dir, oid, base, path, None, true)
}

fn linear_repo(t: &tempfile::TempDir) -> (PathBuf, Vec<String>) {
    let dir = canon(t.path());
    sh(&dir, &["init", "-q"]);
    let mut oids = Vec::new();
    for (i, text) in ["one\n", "two\n", "three\n"].iter().enumerate() {
        std::fs::write(dir.join("f.txt"), text).unwrap();
        sh(&dir, &["add", "f.txt"]);
        sh(&dir, &["commit", "-q", "-m", &format!("c{i}")]);
        oids.push(sh(&dir, &["rev-parse", "HEAD"]));
    }
    (dir, oids)
}

#[test]
fn range_file_diff_spans_commits() {
    let t = tempdir();
    let (dir, oids) = linear_repo(&t);
    let d = range_read(&dir, &oids[2], Some(&oids[0]), &p("f.txt")).unwrap();
    assert_eq!(text(&d.old), "one\n");
    assert_eq!(text(&d.new), "three\n");
    let e = read(&dir, &oids[2], Some(&oids[0]), &p("f.txt"), None).unwrap_err();
    assert_eq!(
        e.code,
        ErrorCode::GitFailed,
        "without the flag the base must be a parent"
    );
}

#[test]
fn range_file_diff_root_base_absent_old() {
    let t = tempdir();
    let (dir, oids) = linear_repo(&t);
    let d = range_read(&dir, &oids[2], None, &p("f.txt")).unwrap();
    assert!(d.old.is_none());
    assert_eq!(text(&d.new), "three\n");
}

#[test]
fn range_file_diff_refuses_non_ancestor() {
    let t = tempdir();
    let (dir, oids) = linear_repo(&t);
    sh(&dir, &["checkout", "-q", "-b", "side", &oids[0]]);
    std::fs::write(dir.join("f.txt"), "side\n").unwrap();
    sh(&dir, &["commit", "-q", "-am", "side"]);
    let side = sh(&dir, &["rev-parse", "HEAD"]);
    let e = range_read(&dir, &oids[2], Some(&side), &p("f.txt")).unwrap_err();
    assert_eq!(e.code, ErrorCode::RangeInvalid);
}
