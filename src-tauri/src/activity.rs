use crate::repository::git;
use serde::Serialize;
use std::path::Path;

#[derive(Debug, Serialize)]
pub struct Entry {
    hash: String,
    timestamp: i64,
    subject: String,
}

pub fn read(root: &Path, from: i64, until: i64) -> Result<Vec<Entry>, String> {
    if from < 0 || until <= from || until > 253402300799 {
        return Err("Ungültiger Zeitraum.".into());
    }
    let email = git(root, &["config", "--get", "user.email"])
        .map_err(|_| "Bitte zuerst die Git-E-Mail für dieses Repo einrichten.")?;
    if email.is_empty() {
        return Err("Git-E-Mail fehlt.".into());
    }
    let since = format!("--since-as-filter=@{from}");
    let before = format!("--until=@{}", until - 1);
    let log = git(
        root,
        &[
            "log",
            "--branches",
            "--no-merges",
            "--max-count=1001",
            &since,
            &before,
            "--format=%H%x00%ct%x00%ae%x00%s",
            "--",
        ],
    )?;
    if log.lines().count() > 1000 {
        return Err("Über 1.000 Commits im Zeitraum. Bitte Zeitraum verkürzen.".into());
    }
    let mut records = Vec::new();
    for line in log.lines() {
        let mut parts = line.splitn(4, '\0');
        let (Some(hash), Some(time), Some(author), Some(subject)) =
            (parts.next(), parts.next(), parts.next(), parts.next())
        else {
            continue;
        };
        if !author.eq_ignore_ascii_case(&email) {
            continue;
        }
        let timestamp = time
            .parse::<i64>()
            .map_err(|_| "Ungültiges Commit-Datum.")?;
        if (from..until).contains(&timestamp) {
            records.push(Entry {
                hash: hash.to_owned(),
                timestamp,
                subject: subject.to_owned(),
            });
        }
    }
    Ok(records)
}
