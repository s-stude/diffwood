// One file of one commit, old and new content (docs/plans/completed/m5a-diff.md, Design → Rust): the
// commit and base check of M4, one exact `ls-tree` entry per side, then the blobs through
// `cat-file --batch-check` / `--batch` with object IDs on stdin (no path, no filters).

use std::ffi::OsString;
use std::os::unix::ffi::OsStringExt;
use std::path::Path;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};

#[cfg(test)]
use super::details::Hook;
use super::details::{FileKind, Steps};
use super::history::SessionId;
use super::history::is_oid;
use super::process::Limited;
use super::runner::{Git, GitOutput};
use super::slot::{Request, Shutdown, Slot};
use crate::error::{AppError, AppResult, ErrorCode};

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct PathArg {
    pub text: String,
    pub bytes: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum TextEncoding {
    #[serde(rename = "utf-8")]
    Utf8,
    #[serde(rename = "utf-8-bom")]
    Utf8Bom,
    #[serde(rename = "utf-16le")]
    Utf16Le,
    #[serde(rename = "utf-16be")]
    Utf16Be,
    #[serde(rename = "windows-1252")]
    Windows1252,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum DiffState {
    Text,
    Binary,
    TooLarge,
    TooManyLines,
    Unavailable,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct DiffSide {
    pub oid: String,
    pub kind: FileKind,
    pub size: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub text: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub encoding: Option<TextEncoding>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub lines: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct FileDiff {
    pub state: DiffState,
    pub old: Option<DiffSide>,
    pub new: Option<DiffSide>,
}

#[derive(Debug, Clone, Copy)]
pub struct Limits {
    pub show_timeout: Duration,
    pub tree_timeout: Duration,
    pub check_timeout: Duration,
    pub read_timeout: Duration,
    pub small_bytes: usize,
    pub max_side_bytes: u64,
    pub max_side_lines: u64,
}

// 8 MiB, final (M5b): a 9 MiB pair had a 512 ms frame in the packaged app (M5a Task 6, Decisions).
pub const MAX_SIDE_BYTES: u64 = 8 << 20;

// 200 000 lines per side took about 2 s to diff in WebKit; 300 000 took 3.6–3.8 s (M5b Research).
pub const MAX_SIDE_LINES: u64 = 200_000;

// Lines as the editor shows them: the frontend turns CRLF and a lone CR into LF (`toLF`), and a
// Monaco model has breaks + 1 lines (`""` is one line; a final break adds an empty last line).
pub fn line_count(text: &str) -> u64 {
    let bytes = text.as_bytes();
    let mut breaks = 0u64;
    let mut i = 0;
    while i < bytes.len() {
        match bytes[i] {
            b'\r' => {
                breaks += 1;
                if bytes.get(i + 1) == Some(&b'\n') {
                    i += 1;
                }
            }
            b'\n' => breaks += 1,
            _ => {}
        }
        i += 1;
    }
    breaks + 1
}

impl Default for Limits {
    fn default() -> Self {
        Self {
            show_timeout: Duration::from_secs(10),
            tree_timeout: Duration::from_secs(10),
            check_timeout: Duration::from_secs(10),
            read_timeout: Duration::from_secs(20),
            small_bytes: 64 << 10,
            max_side_bytes: MAX_SIDE_BYTES,
            max_side_lines: MAX_SIDE_LINES,
        }
    }
}

const BINARY_PROBE: usize = 8000;

fn failed(message: &str) -> AppError {
    AppError::new(ErrorCode::GitFailed, message)
}

fn bad_entry() -> AppError {
    failed("Git returned a file entry in an unknown format.")
}

fn bad_content() -> AppError {
    failed("Git returned file content in an unknown format.")
}

fn unhex(text: &str) -> Option<Vec<u8>> {
    if !text.len().is_multiple_of(2) {
        return None;
    }
    (0..text.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(text.get(i..i + 2)?, 16).ok())
        .collect()
}

pub fn path_bytes(arg: &PathArg) -> AppResult<Vec<u8>> {
    let bytes = match &arg.bytes {
        Some(h) => unhex(h).ok_or_else(|| failed("This is not a valid file path."))?,
        None => arg.text.as_bytes().to_vec(),
    };
    let bad = bytes.is_empty()
        || bytes.contains(&0)
        || bytes
            .split(|b| *b == b'/')
            .any(|seg| seg.is_empty() || seg == b"." || seg == b"..");
    if bad {
        return Err(failed("This is not a valid file path."));
    }
    Ok(bytes)
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub kind: FileKind,
    pub oid: String,
}

// `ls-tree -z` without `-r`: `<mode> SP <type> SP <oid> TAB <path> NUL`, at most one record.
// No record or a `tree` record means the file does not exist on that side.
pub fn parse_entry(out: &[u8], path: &[u8]) -> AppResult<Option<Entry>> {
    if out.is_empty() {
        return Ok(None);
    }
    let record = out.strip_suffix(b"\0").ok_or_else(bad_entry)?;
    if record.contains(&0) {
        return Err(bad_entry());
    }
    let tab = record.iter().position(|b| *b == b'\t').ok_or_else(bad_entry)?;
    let (head, name) = (&record[..tab], &record[tab + 1..]);
    if name != path {
        return Err(bad_entry());
    }
    let fields: Vec<&[u8]> = head.split(|b| *b == b' ').collect();
    let [mode, typ, oid] = fields[..] else {
        return Err(bad_entry());
    };
    if !is_oid(oid) {
        return Err(bad_entry());
    }
    let kind = match (mode, typ) {
        (b"040000", b"tree") => return Ok(None),
        (b"100644" | b"100664", b"blob") => FileKind::File,
        (b"100755", b"blob") => FileKind::Exec,
        (b"120000", b"blob") => FileKind::Symlink,
        (b"160000", b"commit") => FileKind::Submodule,
        _ => return Err(bad_entry()),
    };
    Ok(Some(Entry {
        kind,
        oid: String::from_utf8_lossy(oid).into_owned(),
    }))
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Info {
    Blob(u64),
    Missing,
}

fn header(line: &[u8], oid: &str) -> AppResult<Info> {
    let fields: Vec<&[u8]> = line.split(|b| *b == b' ').collect();
    match fields[..] {
        [o, b"missing"] if o == oid.as_bytes() => Ok(Info::Missing),
        [o, b"blob", size] if o == oid.as_bytes() && !size.is_empty() && size.iter().all(u8::is_ascii_digit) => {
            std::str::from_utf8(size)
                .ok()
                .and_then(|s| s.parse().ok())
                .map(Info::Blob)
                .ok_or_else(bad_content)
        }
        _ => Err(bad_content()),
    }
}

// `cat-file --batch-check`: exactly one line per OID, in order.
pub fn parse_check(out: &[u8], oids: &[&str]) -> AppResult<Vec<Info>> {
    let body = out.strip_suffix(b"\n").ok_or_else(bad_content)?;
    let lines: Vec<&[u8]> = body.split(|b| *b == b'\n').collect();
    if lines.len() != oids.len() {
        return Err(bad_content());
    }
    lines.iter().zip(oids).map(|(line, oid)| header(line, oid)).collect()
}

// `cat-file --batch`: per OID the header, then exactly `size` bytes and `\n`; nothing after the
// last one. A side that became missing since `--batch-check` is `None`.
pub fn parse_batch(out: &[u8], oids: &[&str], sizes: &[u64]) -> AppResult<Vec<Option<Vec<u8>>>> {
    let mut at = 0;
    let mut bodies = Vec::new();
    for (oid, size) in oids.iter().zip(sizes) {
        let nl = out[at..].iter().position(|b| *b == b'\n').ok_or_else(bad_content)?;
        let line = &out[at..at + nl];
        at += nl + 1;
        match header(line, oid)? {
            Info::Missing => bodies.push(None),
            Info::Blob(n) if n == *size => {
                let n = usize::try_from(n).map_err(|_| bad_content())?;
                let end = at.checked_add(n).ok_or_else(bad_content)?;
                if out.len() <= end || out[end] != b'\n' {
                    return Err(bad_content());
                }
                bodies.push(Some(out[at..end].to_vec()));
                at = end + 1;
            }
            Info::Blob(_) => return Err(bad_content()),
        }
    }
    if at != out.len() {
        return Err(bad_content());
    }
    Ok(bodies)
}

const CP1252: [u16; 32] = [
    0x20AC, 0x0081, 0x201A, 0x0192, 0x201E, 0x2026, 0x2020, 0x2021, 0x02C6, 0x2030, 0x0160, 0x2039, 0x0152, 0x008D,
    0x017D, 0x008F, 0x0090, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014, 0x02DC, 0x2122, 0x0161, 0x203A,
    0x0153, 0x009D, 0x017E, 0x0178,
];

fn windows_1252(bytes: &[u8]) -> String {
    bytes
        .iter()
        .map(|b| match b {
            0x80..=0x9F => char::from_u32(u32::from(CP1252[usize::from(b - 0x80)])).unwrap_or('\u{FFFD}'),
            _ => char::from(*b),
        })
        .collect()
}

fn utf16(bytes: &[u8], big_endian: bool) -> String {
    let (pairs, rest) = bytes.as_chunks::<2>();
    let odd = !rest.is_empty();
    let units: Vec<u16> = pairs
        .iter()
        .map(|c| {
            if big_endian {
                u16::from_be_bytes(*c)
            } else {
                u16::from_le_bytes(*c)
            }
        })
        .collect();
    let mut text = String::from_utf16_lossy(&units);
    if odd {
        text.push('\u{FFFD}');
    }
    text
}

#[derive(Debug, PartialEq, Eq)]
pub enum Decoded {
    Text(String, TextEncoding),
    Binary,
}

pub fn decode(bytes: &[u8]) -> Decoded {
    if let Some(rest) = bytes.strip_prefix(b"\xFF\xFE") {
        return Decoded::Text(utf16(rest, false), TextEncoding::Utf16Le);
    }
    if let Some(rest) = bytes.strip_prefix(b"\xFE\xFF") {
        return Decoded::Text(utf16(rest, true), TextEncoding::Utf16Be);
    }
    if bytes[..bytes.len().min(BINARY_PROBE)].contains(&0) {
        return Decoded::Binary;
    }
    if let Some(rest) = bytes.strip_prefix(b"\xEF\xBB\xBF")
        && let Ok(text) = std::str::from_utf8(rest)
    {
        return Decoded::Text(text.to_string(), TextEncoding::Utf8Bom);
    }
    match std::str::from_utf8(bytes) {
        Ok(text) => Decoded::Text(text.to_string(), TextEncoding::Utf8),
        Err(_) => Decoded::Text(windows_1252(bytes), TextEncoding::Windows1252),
    }
}

#[cfg(test)]
pub use super::details::Stage;

pub struct Reader {
    limits: Limits,
    #[cfg(test)]
    hook: Option<Hook>,
}

impl Default for Reader {
    fn default() -> Self {
        Self::new(Limits::default())
    }
}

impl Reader {
    pub fn new(limits: Limits) -> Self {
        Self {
            limits,
            #[cfg(test)]
            hook: None,
        }
    }

    #[cfg(test)]
    pub fn with_hook(mut self, hook: Hook) -> Self {
        self.hook = Some(hook);
        self
    }

    fn steps<'a>(&'a self, git: &'a Git, req: &'a Request, root: &'a Path) -> Steps<'a> {
        Steps {
            git,
            req,
            root,
            show_timeout: self.limits.show_timeout,
            show_bytes: self.limits.small_bytes,
            #[cfg(test)]
            hook: self.hook.as_ref(),
        }
    }

    #[cfg(test)]
    #[allow(clippy::too_many_arguments)]
    pub fn read(
        &self,
        git: &Git,
        req: &Request,
        root: &Path,
        oid: &str,
        parent: Option<&str>,
        path: &PathArg,
        old_path: Option<&PathArg>,
    ) -> AppResult<FileDiff> {
        self.read_with(git, req, root, oid, parent, path, old_path, false)
    }

    // `range`: `parent` is the base of a commit range (docs/adr/005-range-comparison.md), an
    // ancestor of `oid`, or `None` for the empty tree. The set check is the details read's.
    #[allow(clippy::too_many_arguments)]
    pub fn read_with(
        &self,
        git: &Git,
        req: &Request,
        root: &Path,
        oid: &str,
        parent: Option<&str>,
        path: &PathArg,
        old_path: Option<&PathArg>,
        range: bool,
    ) -> AppResult<FileDiff> {
        if !is_oid(oid.as_bytes()) || parent.is_some_and(|p| !is_oid(p.as_bytes())) {
            return Err(failed("This is not a commit ID."));
        }
        let new_path = path_bytes(path)?;
        let old_path = match old_path {
            Some(p) => path_bytes(p)?,
            None => new_path.clone(),
        };
        let steps = self.steps(git, req, root);
        if range {
            steps.parents(oid)?;
            if let Some(p) = parent
                && !steps.is_ancestor(p, oid)?
            {
                return Err(AppError::new(ErrorCode::RangeInvalid, super::details::NOT_ONE_LINE));
            }
        } else {
            steps.check_commit(oid, parent)?;
        }

        let new = self.entry(&steps, oid, &new_path)?;
        let old = match parent {
            Some(p) => self.entry(&steps, p, &old_path)?,
            None => None,
        };
        if old.is_none() && new.is_none() {
            return Err(failed("This file is not in this commit or its parent."));
        }
        let mut old = old.map(side);
        let mut new = new.map(side);

        let owned: Vec<String> = [&old, &new]
            .into_iter()
            .flatten()
            .filter(|s| s.kind != FileKind::Submodule)
            .map(|s| s.oid.clone())
            .collect();
        let blobs: Vec<&str> = owned.iter().map(String::as_str).collect();
        let infos = if blobs.is_empty() {
            Vec::new()
        } else {
            self.check(&steps, &blobs)?
        };
        let mut infos = infos.into_iter();
        let mut state = DiffState::Text;
        let mut sizes = Vec::new();
        for s in [&mut old, &mut new].into_iter().flatten() {
            if s.kind == FileKind::Submodule {
                continue;
            }
            match infos.next().ok_or_else(bad_content)? {
                Info::Missing => state = DiffState::Unavailable,
                Info::Blob(n) => {
                    s.size = Some(n);
                    sizes.push(n);
                    if n > self.limits.max_side_bytes && state == DiffState::Text {
                        state = DiffState::TooLarge;
                    }
                }
            }
        }
        if state != DiffState::Text {
            return Ok(FileDiff { state, old, new });
        }

        let bodies = if blobs.is_empty() {
            Vec::new()
        } else {
            self.contents(&steps, &blobs, &sizes)?
        };
        if bodies.iter().any(Option::is_none) {
            let blob_sides = [&mut old, &mut new]
                .into_iter()
                .flatten()
                .filter(|s| s.kind != FileKind::Submodule);
            for (s, body) in blob_sides.zip(&bodies) {
                if body.is_none() {
                    s.size = None;
                }
            }
            return Ok(FileDiff {
                state: DiffState::Unavailable,
                old,
                new,
            });
        }
        let mut bodies = bodies.into_iter().flatten();
        let mut binary = false;
        for s in [&mut old, &mut new].into_iter().flatten() {
            if s.kind == FileKind::Submodule {
                s.text = Some(format!("Subproject commit {}\n", s.oid));
                continue;
            }
            match decode(&bodies.next().ok_or_else(bad_content)?) {
                Decoded::Binary => binary = true,
                Decoded::Text(text, enc) => {
                    s.text = Some(text);
                    s.encoding = Some(enc);
                }
            }
        }
        if binary {
            for s in [&mut old, &mut new].into_iter().flatten() {
                s.text = None;
                s.encoding = None;
            }
            state = DiffState::Binary;
            return Ok(FileDiff { state, old, new });
        }
        let counts: Vec<u64> = [&old, &new]
            .into_iter()
            .flatten()
            .filter_map(|s| s.text.as_deref().map(line_count))
            .collect();
        if counts.iter().any(|&n| n > self.limits.max_side_lines) {
            for s in [&mut old, &mut new].into_iter().flatten() {
                s.lines = s.text.as_deref().map(line_count);
                s.text = None;
                s.encoding = None;
            }
            state = DiffState::TooManyLines;
        }
        Ok(FileDiff { state, old, new })
    }

    fn entry(&self, steps: &Steps, rev: &str, path: &[u8]) -> AppResult<Option<Entry>> {
        let timeout = self.limits.tree_timeout;
        let args: Vec<OsString> = [
            "--literal-pathspecs",
            "ls-tree",
            "-z",
            "--full-tree",
            "--end-of-options",
            rev,
            "--",
        ]
        .iter()
        .map(OsString::from)
        .chain([OsString::from_vec(path.to_vec())])
        .collect();
        let out = steps
            .run(&args, None, timeout, self.limits.small_bytes)?
            .map_err(|e| steps.git.limited_error(e, "ls-tree", timeout))?;
        ok_status(&out, "Git cannot read the file entry.")?;
        parse_entry(&out.stdout, path)
    }

    fn check(&self, steps: &Steps, oids: &[&str]) -> AppResult<Vec<Info>> {
        let timeout = self.limits.check_timeout;
        let out = steps
            .run(
                &["cat-file", "--batch-check"],
                Some(&stdin_of(oids)),
                timeout,
                self.limits.small_bytes,
            )?
            .map_err(|e| steps.git.limited_error(e, "cat-file", timeout))?;
        ok_status(&out, "Git cannot read the file content.")?;
        parse_check(&out.stdout, oids)
    }

    fn contents(&self, steps: &Steps, oids: &[&str], sizes: &[u64]) -> AppResult<Vec<Option<Vec<u8>>>> {
        let timeout = self.limits.read_timeout;
        let max = usize::try_from(sizes.iter().sum::<u64>())
            .ok()
            .and_then(|n| n.checked_add(1 << 10))
            .ok_or_else(bad_content)?;
        let out = steps
            .run(&["cat-file", "--batch"], Some(&stdin_of(oids)), timeout, max)?
            .map_err(|e| match e {
                Limited::TooLarge => bad_content(),
                e => steps.git.limited_error(e, "cat-file", timeout),
            })?;
        ok_status(&out, "Git cannot read the file content.")?;
        parse_batch(&out.stdout, oids, sizes)
    }
}

// One file diff read at a time per app.
#[derive(Default)]
pub struct FileDiffs {
    slot: Slot,
    reader: Reader,
}

impl FileDiffs {
    pub fn close(&self, id: SessionId) -> AppResult<()> {
        self.slot.close(id)
    }

    #[cfg(test)]
    #[allow(clippy::too_many_arguments)]
    pub fn get(
        &self,
        git: &Git,
        id: SessionId,
        root: &Path,
        oid: &str,
        parent: Option<&str>,
        path: &PathArg,
        old_path: Option<&PathArg>,
    ) -> AppResult<FileDiff> {
        self.get_with(git, id, root, oid, parent, path, old_path, false)
    }

    #[allow(clippy::too_many_arguments)]
    pub fn get_with(
        &self,
        git: &Git,
        id: SessionId,
        root: &Path,
        oid: &str,
        parent: Option<&str>,
        path: &PathArg,
        old_path: Option<&PathArg>,
        range: bool,
    ) -> AppResult<FileDiff> {
        self.slot.run(id, |req| {
            self.reader
                .read_with(git, req, root, oid, parent, path, old_path, range)
        })
    }
}

impl Shutdown for FileDiffs {
    fn cancel_all(&self) {
        self.slot.cancel_all();
    }

    fn wait_until(&self, deadline: Instant) {
        self.slot.wait_until(deadline);
    }
}

fn side(e: Entry) -> DiffSide {
    DiffSide {
        oid: e.oid,
        kind: e.kind,
        size: None,
        text: None,
        encoding: None,
        lines: None,
    }
}

fn stdin_of(oids: &[&str]) -> Vec<u8> {
    oids.iter().flat_map(|o| format!("{o}\n").into_bytes()).collect()
}

fn ok_status(out: &GitOutput, message: &str) -> AppResult<()> {
    if out.status == 0 {
        Ok(())
    } else {
        Err(failed(message).with_detail(out.stderr.clone()))
    }
}

#[cfg(test)]
#[path = "file_diff_tests.rs"]
mod tests;
