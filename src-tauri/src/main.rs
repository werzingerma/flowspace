#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod activity;
mod export;
mod links;
mod mail;
mod repository;
#[cfg(all(test, windows, feature = "custom-protocol"))]
mod windows_smoke;
use repository::Status;
use std::{collections::HashSet, path::PathBuf, process::Command, sync::Mutex};
use tauri::{AppHandle, State};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};

#[derive(Default)]
struct Trusted(Mutex<HashSet<PathBuf>>);

impl Trusted {
    fn remember(&self, path: PathBuf) -> Result<(), String> {
        self.0
            .lock()
            .map_err(|_| "Ordnerliste gesperrt.")?
            .insert(path);
        Ok(())
    }

    fn known(&self, path: &str) -> Result<(PathBuf, bool), String> {
        let root = PathBuf::from(path)
            .canonicalize()
            .map_err(|_| "Repo nicht mehr erreichbar.")?;
        let known = self
            .0
            .lock()
            .map_err(|_| "Ordnerliste gesperrt.")?
            .contains(&root);
        Ok((root, known))
    }

    fn resolve(&self, app: &AppHandle, path: &str) -> Result<PathBuf, String> {
        let (root, known) = self.known(path)?;
        if !known {
            let yes = app
                .dialog()
                .message(format!(
                    "Lokalen Git-Zugriff für diese Sitzung erlauben?\n\n{}",
                    root.display()
                ))
                .title("Flowspace · Vertrauenswürdiges Repo")
                .buttons(MessageDialogButtons::OkCancel)
                .blocking_show();
            if !yes {
                return Err("Kein Zugriff erteilt.".into());
            }
            self.remember(root.clone())?;
        }
        Ok(root)
    }
}

#[tauri::command]
async fn pick_repo(app: AppHandle, trusted: State<'_, Trusted>) -> Result<Option<String>, String> {
    let Some(folder) = app
        .dialog()
        .file()
        .set_title("Vertrauenswürdiges Git-Repo auswählen")
        .blocking_pick_folder()
    else {
        return Ok(None);
    };
    let path = folder
        .into_path()
        .map_err(|e| e.to_string())?
        .canonicalize()
        .map_err(|e| e.to_string())?;
    repository::inspect(&path)?;
    trusted.remember(path.clone())?;
    path.into_os_string()
        .into_string()
        .map(Some)
        .map_err(|_| "Ordnername ist kein UTF-8.".into())
}

#[tauri::command]
async fn observe(
    trusted: State<'_, Trusted>,
    path: String,
    with_check: bool,
) -> Result<Option<Status>, String> {
    // Restored paths are data, not permission to run Git or open a dialog.
    let (root, known) = trusted.known(&path)?;
    known
        .then(|| repository::observe(&root, with_check))
        .transpose()
}

#[tauri::command]
async fn inspect(
    app: AppHandle,
    trusted: State<'_, Trusted>,
    path: String,
) -> Result<Status, String> {
    repository::inspect(&trusted.resolve(&app, &path)?)
}

#[tauri::command]
async fn prepare(
    app: AppHandle,
    trusted: State<'_, Trusted>,
    path: String,
    branch: String,
    base: String,
    head: String,
) -> Result<Status, String> {
    repository::prepare(&trusted.resolve(&app, &path)?, &branch, &base, &head)
}

#[tauri::command]
async fn check(
    app: AppHandle,
    trusted: State<'_, Trusted>,
    path: String,
    branch: String,
) -> Result<String, String> {
    repository::check(&trusted.resolve(&app, &path)?, &branch)
}

#[tauri::command]
async fn open_editor(
    app: AppHandle,
    trusted: State<'_, Trusted>,
    path: String,
    editor: String,
    branch: String,
) -> Result<(), String> {
    let program = match editor.as_str() {
        "code" if cfg!(windows) => "code.cmd",
        "idea" if cfg!(windows) => "idea64.exe",
        "code" => "code",
        "idea" => "idea",
        _ => return Err("Unbekannter Editor.".into()),
    };
    let root = trusted.resolve(&app, &path)?;
    repository::on_branch(&root, &branch)?;
    let mut child = Command::new(program).arg(root).spawn().map_err(|_| {
        format!("Bitte {program} im PATH einrichten oder den Ordner selbst öffnen.")
    })?;
    std::thread::spawn(move || {
        let _ = child.wait();
    });
    Ok(())
}

#[tauri::command]
async fn activity(
    app: AppHandle,
    trusted: State<'_, Trusted>,
    path: String,
    from: i64,
    until: i64,
) -> Result<Vec<activity::Entry>, String> {
    activity::read(&trusted.resolve(&app, &path)?, from, until)
}

fn builder() -> tauri::Builder<tauri::Wry> {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(Trusted::default())
        .invoke_handler(tauri::generate_handler![
            links::open_link,
            mail::compose_mail,
            export::export_notes,
            export::export_calendar,
            pick_repo,
            inspect,
            observe,
            prepare,
            check,
            open_editor,
            activity
        ])
}

fn main() {
    builder()
        .run(tauri::generate_context!())
        .expect("Flowspace failed to start");
}
