use std::path::Path;
use std::time::Duration;

use serde::Serialize;

use super::runner::Git;
use crate::error::{AppError, AppResult, ErrorCode};

pub const REFS_TIMEOUT: Duration = Duration::from_secs(15);
const REFS_MAX_BYTES: usize = 64 << 20;
const PEEL_MAX_BYTES: usize = 4096;

const FORMAT: &str =
    "--format=%(refname)%00%(objecttype)%00%(objectname)%00%(*objecttype)%00%(*objectname)%00%(symref)";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum RefKind {
    Local,
    Remote,
    Tag,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Ref {
    pub full: String,
    pub name: String,
    pub kind: RefKind,
    pub target: Option<String>,
}

#[derive(Debug, PartialEq, Eq)]
enum Target {
    Commit(String),
    // `%(*objectname)` is still a tag: older Git peels only one level.
    NestedTag(String),
    None,
}

#[derive(Debug, PartialEq, Eq)]
struct Parsed {
    full: String,
    name: String,
    kind: RefKind,
    target: Target,
}

pub fn get_branches(git: &Git, root: &Path) -> AppResult<Vec<Ref>> {
    let out = git.run_limited(
        root,
        &["for-each-ref", FORMAT, "refs/heads", "refs/remotes", "refs/tags"],
        REFS_TIMEOUT,
        REFS_MAX_BYTES,
    )?;
    if out.status != 0 {
        return Err(AppError::new(ErrorCode::GitFailed, "Git cannot list the branches.").with_detail(out.stderr));
    }
    let parsed = parse(&out.stdout)?;
    let mut refs = Vec::with_capacity(parsed.len());
    for p in parsed {
        let target = match p.target {
            Target::Commit(oid) => Some(oid),
            Target::NestedTag(oid) => peel_to_commit(git, root, &oid)?,
            Target::None => None,
        };
        refs.push(Ref {
            full: p.full,
            name: p.name,
            kind: p.kind,
            target,
        });
    }
    Ok(refs)
}

fn peel_to_commit(git: &Git, root: &Path, oid: &str) -> AppResult<Option<String>> {
    let spec = format!("{oid}^{{commit}}");
    let out = git.run_limited(
        root,
        &["rev-parse", "-q", "--verify", "--end-of-options", &spec],
        REFS_TIMEOUT,
        PEEL_MAX_BYTES,
    )?;
    match out.status {
        0 => Ok(Some(out.stdout_line()?)),
        1 => Ok(None),
        _ => Err(AppError::new(ErrorCode::GitFailed, "Git cannot read a tag.").with_detail(out.stderr)),
    }
}

fn parse(stdout: &[u8]) -> AppResult<Vec<Parsed>> {
    let mut refs = Vec::new();
    for line in stdout.split(|b| *b == b'\n').filter(|l| !l.is_empty()) {
        let fields: Vec<&[u8]> = line.split(|b| *b == 0).collect();
        let [full, objtype, oid, peeled_type, peeled_oid, symref] = fields[..] else {
            return Err(AppError::new(
                ErrorCode::GitFailed,
                "Git returned a ref list in an unknown format.",
            ));
        };
        if !symref.is_empty() {
            continue;
        }
        // A ref name that is not UTF-8 cannot travel to the UI and back without change.
        let Ok(full) = std::str::from_utf8(full) else {
            continue;
        };
        let (kind, name) = if let Some(n) = full.strip_prefix("refs/heads/") {
            (RefKind::Local, n)
        } else if let Some(n) = full.strip_prefix("refs/remotes/") {
            (RefKind::Remote, n)
        } else if let Some(n) = full.strip_prefix("refs/tags/") {
            (RefKind::Tag, n)
        } else {
            continue;
        };
        let text = |b: &[u8]| String::from_utf8_lossy(b).into_owned();
        let target = match (objtype, peeled_type) {
            (b"commit", _) => Target::Commit(text(oid)),
            (b"tag", b"commit") => Target::Commit(text(peeled_oid)),
            (b"tag", b"tag") => Target::NestedTag(text(peeled_oid)),
            _ => Target::None,
        };
        refs.push(Parsed {
            full: full.to_string(),
            name: name.to_string(),
            kind,
            target,
        });
    }
    Ok(refs)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_support::{git, repo_with_commit, sh, tempdir};

    fn find<'a>(refs: &'a [Ref], full: &str) -> &'a Ref {
        refs.iter()
            .find(|r| r.full == full)
            .unwrap_or_else(|| panic!("{full} in {refs:?}"))
    }

    #[test]
    fn lists_local_remote_and_tags_with_full_names() {
        let t = tempdir();
        let up = t.path().join("up");
        repo_with_commit(&up);
        sh(&up, &["branch", "feat/x"]);
        let clone = t.path().join("clone");
        sh(
            t.path(),
            &["clone", "-q", up.to_str().unwrap(), clone.to_str().unwrap()],
        );
        sh(&clone, &["branch", "fix/é-日本"]);
        sh(&clone, &["tag", "v1"]);
        let head = sh(&clone, &["rev-parse", "HEAD"]);

        let refs = get_branches(&git(), &clone).unwrap();
        let main = find(&refs, "refs/heads/main");
        assert_eq!((main.kind, main.name.as_str()), (RefKind::Local, "main"));
        assert_eq!(main.target.as_deref(), Some(head.as_str()));
        let unicode = find(&refs, "refs/heads/fix/é-日本");
        assert_eq!(unicode.name, "fix/é-日本");
        let remote = find(&refs, "refs/remotes/origin/feat/x");
        assert_eq!((remote.kind, remote.name.as_str()), (RefKind::Remote, "origin/feat/x"));
        let tag = find(&refs, "refs/tags/v1");
        assert_eq!((tag.kind, tag.name.as_str()), (RefKind::Tag, "v1"));
        assert_eq!(tag.target.as_deref(), Some(head.as_str()));
        assert!(
            !refs.iter().any(|r| r.full == "refs/remotes/origin/HEAD"),
            "symbolic ref is left out: {refs:?}"
        );
        let fulls: Vec<_> = refs.iter().map(|r| r.full.as_str()).collect();
        let mut sorted = fulls.clone();
        sorted.sort();
        assert_eq!(fulls, sorted, "Git's order, by ref name");
    }

    #[test]
    fn annotated_tag_and_tag_of_a_tag_peel_to_the_commit() {
        let t = tempdir();
        repo_with_commit(t.path());
        let head = sh(t.path(), &["rev-parse", "HEAD"]);
        sh(t.path(), &["tag", "-a", "-m", "one", "t1"]);
        sh(t.path(), &["tag", "-a", "-m", "two", "t2", "t1"]);
        let refs = get_branches(&git(), t.path()).unwrap();
        assert_eq!(find(&refs, "refs/tags/t1").target.as_deref(), Some(head.as_str()));
        assert_eq!(find(&refs, "refs/tags/t2").target.as_deref(), Some(head.as_str()));
    }

    #[test]
    fn nested_tag_fallback_resolves_with_rev_parse() {
        let t = tempdir();
        repo_with_commit(t.path());
        let head = sh(t.path(), &["rev-parse", "HEAD"]);
        sh(t.path(), &["tag", "-a", "-m", "one", "t1"]);
        let t1 = sh(t.path(), &["rev-parse", "refs/tags/t1"]);
        assert_eq!(peel_to_commit(&git(), t.path(), &t1).unwrap(), Some(head));
        let line = format!("refs/tags/t2\0tag\0{t1}\0tag\0{t1}\0\n");
        assert_eq!(parse(line.as_bytes()).unwrap()[0].target, Target::NestedTag(t1));
    }

    #[test]
    fn tag_of_a_tree_has_no_target() {
        let t = tempdir();
        repo_with_commit(t.path());
        let tree = sh(t.path(), &["rev-parse", "HEAD^{tree}"]);
        sh(t.path(), &["tag", "-a", "-m", "tree", "treetag", &tree]);
        sh(t.path(), &["tag", "lighttree", &tree]);
        let refs = get_branches(&git(), t.path()).unwrap();
        assert_eq!(find(&refs, "refs/tags/treetag").target, None);
        assert_eq!(find(&refs, "refs/tags/lighttree").target, None);
        let tree_tag = sh(t.path(), &["rev-parse", "refs/tags/treetag"]);
        assert_eq!(peel_to_commit(&git(), t.path(), &tree_tag).unwrap(), None);
    }

    #[test]
    fn empty_repository_has_no_refs() {
        let t = tempdir();
        sh(t.path(), &["init", "-q"]);
        assert_eq!(get_branches(&git(), t.path()).unwrap(), vec![]);
    }

    #[test]
    fn unknown_format_is_an_error() {
        assert_eq!(parse(b"refs/heads/a\0commit\n").unwrap_err().code, ErrorCode::GitFailed);
    }
}
