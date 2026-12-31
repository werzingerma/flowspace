use std::{
    fs::OpenOptions,
    io::{ErrorKind, Write},
    path::PathBuf,
};
use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;

fn extension(name: &str) -> Result<&'static str, String> {
    let invalid = "Bitte einen einfachen Dateinamen mit .txt oder .md wählen.";
    let (stem, ext) = name.rsplit_once('.').ok_or(invalid)?;
    let base = stem
        .split('.')
        .next()
        .unwrap_or("")
        .trim()
        .to_ascii_uppercase();
    let reserved = ["CON", "PRN", "AUX", "NUL", "CONIN$", "CONOUT$"].contains(&base.as_str())
        || (base.starts_with("COM") || base.starts_with("LPT"))
            && matches!(
                base.get(3..),
                Some("1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "¹" | "²" | "³")
            );
    if base.is_empty()
        || reserved
        || name.trim() != name
        || name
            .chars()
            .any(|c| c.is_control() || r#"\/:*?"<>|"#.contains(c))
    {
        return Err(invalid.into());
    }
    match ext.to_ascii_lowercase().as_str() {
        "md" => Ok("md"),
        "txt" => Ok("txt"),
        _ => Err(invalid.into()),
    }
}

fn save_selection(selection: Option<PathBuf>, notes: &str) -> Result<bool, String> {
    let Some(path) = selection else {
        return Ok(false);
    };
    extension(path.file_name().and_then(|s| s.to_str()).unwrap_or(""))?;
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(path)
        .map_err(|e| {
            if e.kind() == ErrorKind::AlreadyExists {
                "Die Datei existiert bereits. Bitte einen anderen Namen wählen.".to_string()
            } else {
                format!("Datei konnte nicht erstellt werden. {e}")
            }
        })?;
    file.write_all(notes.as_bytes())
        .and_then(|_| file.sync_all())
        .map_err(|e| format!("Datei eventuell unvollständig. Bitte prüfe den Speicherort. {e}"))?;
    Ok(true)
}

// The caller may suggest a filename. Only the native dialog supplies a destination.
#[tauri::command]
pub async fn export_notes(app: AppHandle, filename: String, notes: String) -> Result<bool, String> {
    let ext = extension(&filename)?;
    if notes.trim().is_empty() {
        return Err("Bitte zuerst die Notizen ausfüllen.".into());
    }
    let file = app
        .dialog()
        .file()
        .set_title("Notizen als neue Datei speichern")
        .add_filter(if ext == "md" { "Markdown" } else { "Text" }, &[ext])
        .set_file_name(filename)
        .blocking_save_file();
    let path = file
        .map(|p| p.into_path())
        .transpose()
        .map_err(|e| e.to_string())?;
    save_selection(path, &notes)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn restrict_suggestions_and_recheck_selections() {
        for name in [
            "../bad.txt",
            "a\\b.md",
            "C:x.md",
            ".txt",
            "foo.exe",
            "CON.txt",
            "lpt3.a.md",
            "x\n.txt",
            "Test.txt:alt.md",
        ] {
            assert!(extension(name).is_err(), "{name}");
        }
        assert_eq!(extension("Projekt A.V2.MD").unwrap(), "md");
        assert_eq!(extension("Für Max.txt").unwrap(), "txt");
        assert!(save_selection(Some(PathBuf::from("bad.bat")), "no").is_err());
    }
    #[test]
    fn cancelling_has_no_effect_and_a_second_export_cannot_replace_a_file() {
        assert!(!save_selection(None, "Text").unwrap());
        let path = std::env::temp_dir().join(format!(
            "flowspace-{}-{}.md",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let notes = "## Übergabe\n\nNächster Schritt";
        assert!(save_selection(Some(path.clone()), notes).unwrap());
        assert!(save_selection(Some(path.clone()), "neu").is_err());
        assert_eq!(std::fs::read_to_string(&path).unwrap(), notes);
        std::fs::remove_file(path).unwrap();
    }
}
