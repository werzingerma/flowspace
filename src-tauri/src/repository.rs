use serde::Serialize;
use sha2::{Digest, Sha256};
use std::io::Read;
use std::path::Path;
use std::process::{Command, Stdio};

#[derive(Debug, Serialize)]
pub struct Status {
    pub branch: String,
    pub head: String,
    pub dirty: bool,
    pub changes: usize,
    pub fingerprint: Option<String>,
}

fn git_command(root: &Path) -> Command {
    let mut command = Command::new("git");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000); // CREATE_NO_WINDOW on background refresh
    }
    command
        .current_dir(root)
        .env("GIT_TERMINAL_PROMPT", "0")
        .env("GIT_OPTIONAL_LOCKS", "0")
        .args([
            "--no-pager",
            "-c",
            "core.fsmonitor=false",
            "-c",
            "core.hooksPath=",
        ]);
    command
}

pub fn git(root: &Path, args: &[&str]) -> Result<String, String> {
    let output = git_command(root)
        .args(args)
        .output()
        .map_err(|e| format!("Git konnte nicht gestartet werden: {e}"))?;
    if !output.status.success() {
        let diagnostic = if output.stderr.is_empty() {
            output.stdout
        } else {
            output.stderr
        };
        return Err(String::from_utf8_lossy(&diagnostic)
            .trim()
            .chars()
            .take(400)
            .collect());
    }
    Ok(String::from_utf8_lossy(&output.stdout)
        .trim_end()
        .to_owned())
}

pub fn inspect(root: &Path) -> Result<Status, String> {
    if !root.join(".git").exists() || !git(root, &["rev-parse", "--show-prefix"])?.is_empty() {
        return Err("Bitte den Hauptordner eines Git-Repos auswählen.".into());
    }
    let head = git(root, &["rev-parse", "--verify", "HEAD"])
        .map_err(|_| "Das Repo benötigt mindestens einen Commit.")?;
    // --short can return "heads/main" when a tag is also named "main".
    let branch = git(root, &["symbolic-ref", "HEAD"])
        .map_err(|_| "Detached HEAD. Zuerst einen lokalen Branch auschecken.")?
        .strip_prefix("refs/heads/")
        .ok_or("HEAD zeigt auf keinen lokalen Branch.")?
        .to_owned();
    let changes = git(root, &["status", "--porcelain", "--untracked-files=normal"])?
        .lines()
        .count();
    Ok(Status {
        branch,
        head,
        dirty: changes != 0,
        changes,
        fingerprint: None,
    })
}

pub fn valid_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 120
        && !name.starts_with('-')
        && name
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"/_-.".contains(&c))
        && name.split('/').all(|segment| {
            !segment.is_empty()
                && !segment.starts_with('.')
                && !segment.ends_with('.')
                && !segment.ends_with(".lock")
                && !segment.contains("..")
        })
}

pub fn prepare(root: &Path, name: &str, base: &str, head: &str) -> Result<Status, String> {
    if !valid_name(name) {
        return Err("Ungültiger Branch-Name.".into());
    }
    let current = inspect(root)?;
    // A previous attempt may already have completed this repository.
    if current.branch == name {
        return Ok(current);
    }
    if current.dirty {
        return Err("Lokale Änderungen vorhanden. Bitte zuerst sichern.".into());
    }
    if current.head != head || current.branch != base {
        return Err("Die Basis hat sich geändert. Bitte neu prüfen.".into());
    }
    git(root, &["switch", "--no-track", "-c", name, head])?;
    inspect(root)
}

pub fn on_branch(root: &Path, expected: &str) -> Result<Status, String> {
    let state = inspect(root)?;
    if state.branch != expected {
        return Err(format!(
            "Aktiver Branch ist {}. Erwartet wird {expected}.",
            state.branch
        ));
    }
    Ok(state)
}

// Stream both tracked diffs separately. Status flags alone miss edits to an already dirty file.
fn diff_digest(root: &Path, staged: bool) -> Result<[u8; 32], String> {
    let mut command = git_command(root);
    command.args([
        "diff",
        "--no-color",
        "--no-ext-diff",
        "--no-textconv",
        "--no-renames",
        "--binary",
        "-U0",
    ]);
    if staged {
        command.arg("--cached");
    }
    let mut child = command
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| e.to_string())?;
    let mut stdout = child.stdout.take().unwrap();
    let mut digest = Sha256::new();
    let mut buffer = [0; 16384];
    loop {
        match stdout.read(&mut buffer) {
            Ok(0) => break,
            Ok(n) => digest.update(&buffer[..n]),
            Err(e) if e.kind() == std::io::ErrorKind::Interrupted => continue,
            Err(e) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(e.to_string());
            }
        }
    }
    if !child.wait().map_err(|e| e.to_string())?.success() {
        return Err("Git-Diff konnte nicht gelesen werden.".into());
    }
    Ok(digest.finalize().into())
}

fn fingerprint(root: &Path, status: &Status) -> Result<String, String> {
    let mut digest = Sha256::new();
    digest.update(status.head.as_bytes());
    digest.update([0]);
    digest.update(status.branch.as_bytes());
    digest.update(diff_digest(root, true)?);
    digest.update(diff_digest(root, false)?);
    Ok(digest
        .finalize()
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect())
}

pub fn observe(root: &Path, with_check: bool) -> Result<Status, String> {
    let mut state = inspect(root)?;
    if with_check {
        state.fingerprint = Some(fingerprint(root, &state)?);
    }
    Ok(state)
}

pub fn check(root: &Path, expected: &str) -> Result<String, String> {
    let before = fingerprint(root, &on_branch(root, expected)?)?;
    git(root, &["diff", "--no-ext-diff", "--no-textconv", "--check"])?;
    git(
        root,
        &[
            "diff",
            "--no-ext-diff",
            "--no-textconv",
            "--cached",
            "--check",
        ],
    )?;
    if before != fingerprint(root, &on_branch(root, expected)?)? {
        return Err("Während der Prüfung geändert. Bitte erneut prüfen.".into());
    }
    Ok(before)
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;
    use std::{
        env, fs,
        path::PathBuf,
        sync::atomic::{AtomicUsize, Ordering},
    };

    pub(crate) struct CloneDir(pub(crate) PathBuf);
    impl Drop for CloneDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }
    pub(crate) fn fixture() -> CloneDir {
        static ID: AtomicUsize = AtomicUsize::new(0);
        let root = env::temp_dir().join(format!(
            "fs-test-{}-{}",
            std::process::id(),
            ID.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir(&root).unwrap();
        git(&root, &["init", "-b", "main"]).unwrap();
        git(&root, &["config", "user.name", "Test"]).unwrap();
        git(&root, &["config", "user.email", "test@example.invalid"]).unwrap();
        fs::write(root.join("file"), "clean\n").unwrap();
        git(&root, &["add", "file"]).unwrap();
        git(&root, &["commit", "-m", "fixture"]).unwrap();
        CloneDir(root)
    }
    #[test]
    fn rejects_flags_and_ambiguous_names() {
        for name in [
            "", "-d", "a..b", "a//b", "a/.b", "abc.lock", "x; echo", "a/b.",
        ] {
            assert!(!valid_name(name));
        }
    }
    #[test]
    fn prepare_can_resume_without_recreating_a_branch() {
        let CloneDir(ref root) = fixture();
        let state = inspect(root).unwrap();
        for _ in 0..2 {
            assert_eq!(
                prepare(root, "feature/FS-42", "main", &state.head)
                    .unwrap()
                    .branch,
                "feature/FS-42"
            );
        }
        assert!(prepare(root, "main", "feature/FS-42", &state.head).is_err());
    }
    #[test]
    fn preserves_local_changes_and_rejects_stale_plans() {
        let CloneDir(ref root) = fixture();
        let state = inspect(root).unwrap();
        assert!(prepare(root, "fix", "main", "other").is_err());
        fs::write(root.join("untracked"), "important").unwrap();
        assert!(prepare(root, "fix", "main", &state.head).is_err());
        assert_eq!(inspect(root).unwrap().branch, "main");
        assert_eq!(
            fs::read_to_string(root.join("untracked")).unwrap(),
            "important"
        );
    }
    #[test]
    fn a_matching_tag_cannot_change_the_reported_branch_or_check() {
        let CloneDir(ref root) = fixture();
        let checked = check(root, "main").unwrap();
        git(root, &["tag", "main"]).unwrap();
        assert_eq!(on_branch(root, "main").unwrap().branch, "main");
        assert_eq!(observe(root, true).unwrap().fingerprint, Some(checked));
    }

    #[test]
    fn returning_to_a_task_does_not_switch_or_discard_work() {
        let CloneDir(ref root) = fixture();
        git(root, &["switch", "-c", "hotfix"]).unwrap();
        fs::write(root.join("file"), "in progress").unwrap();
        fs::write(root.join("extra"), "untracked").unwrap();
        assert!(on_branch(root, "main").is_err());
        let live = on_branch(root, "hotfix").unwrap();
        assert_eq!(live.changes, 2);
        assert!(live.dirty);
        assert_eq!(
            fs::read_to_string(root.join("file")).unwrap(),
            "in progress"
        );
    }

    #[test]
    fn checks_staged_and_unstaged_changes_on_the_selected_branch() {
        let CloneDir(ref root) = fixture();
        assert!(check(root, "main").is_ok());
        assert!(check(root, "wrong").is_err());
        fs::write(root.join("file"), "trailing space \n").unwrap();
        assert!(check(root, "main").is_err());
        git(root, &["add", "file"]).unwrap();
        assert!(check(root, "main").is_err());
    }

    #[test]
    fn evidence_tracks_content_staging_branch_and_head() {
        let CloneDir(ref root) = fixture();
        let latest = || observe(root, true).unwrap().fingerprint.unwrap();
        assert!(observe(root, false).unwrap().fingerprint.is_none());
        let clean = check(root, "main").unwrap();
        assert_eq!(clean, latest());
        fs::write(root.join("file"), "first").unwrap();
        let first = check(root, "main").unwrap();
        assert_ne!(clean, first);
        fs::write(root.join("file"), "other").unwrap();
        let second = latest();
        assert_ne!(first, second);
        git(root, &["add", "file"]).unwrap();
        assert_ne!(second, latest());
        git(root, &["commit", "-m", "next"]).unwrap();
        let committed = latest();
        assert_ne!(clean, committed);
        git(root, &["switch", "-c", "another"]).unwrap();
        assert_ne!(committed, latest());
    }

    #[test]
    fn filters_history_by_configured_email_and_half_open_range() {
        let CloneDir(ref root) = fixture();
        let timestamp = git(root, &["show", "--format=%ct", "-s"])
            .unwrap()
            .parse::<i64>()
            .unwrap();
        let events = crate::activity::read(root, timestamp, timestamp + 1).unwrap();
        assert_eq!(events.len(), 1);
        assert!(crate::activity::read(root, timestamp - 1, timestamp)
            .unwrap()
            .is_empty());
        git(root, &["config", "user.email", "another@example.invalid"]).unwrap();
        assert!(crate::activity::read(root, timestamp, timestamp + 1)
            .unwrap()
            .is_empty());
    }
}
