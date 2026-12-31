use std::{
    fs::OpenOptions,
    io::{ErrorKind, Write},
    path::PathBuf,
};
use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;

#[derive(Clone, Copy, PartialEq)]
enum Document {
    Notes,
    Calendar,
}

fn extension(name: &str, kind: Document) -> Result<&'static str, String> {
    let invalid = match kind {
        Document::Notes => "Bitte einen einfachen Dateinamen mit .txt oder .md wählen.",
        Document::Calendar => "Bitte einen einfachen Dateinamen mit .ics wählen.",
    };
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
        "md" if kind == Document::Notes => Ok("md"),
        "txt" if kind == Document::Notes => Ok("txt"),
        "ics" if kind == Document::Calendar => Ok("ics"),
        _ => Err(invalid.into()),
    }
}

fn save_selection(selection: Option<PathBuf>, notes: &str, kind: Document) -> Result<bool, String> {
    let Some(path) = selection else {
        return Ok(false);
    };
    extension(
        path.file_name().and_then(|s| s.to_str()).unwrap_or(""),
        kind,
    )?;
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
    if notes.trim().is_empty() {
        return Err("Bitte zuerst die Notizen ausfüllen.".into());
    }
    save_as(app, filename, &notes, Document::Notes)
}

#[tauri::command]
pub async fn export_calendar(app: AppHandle, content: String) -> Result<bool, String> {
    if !valid_calendar(&content) {
        return Err("Ungültige Kalenderdatei.".into());
    }
    save_as(app, "Termin.ics".to_string(), &content, Document::Calendar)
}

// Accept the single, passive VEVENT shape emitted by the calendar renderer.
// Reject additional properties, including invitations, attachments and alarms.
fn valid_calendar(content: &str) -> bool {
    let mut fields = Vec::new();
    for line in content.split("\r\n") {
        if line.len() > 75 || line.chars().any(|c| c.is_control() && c != '\t') {
            return false;
        }
        if line.starts_with(' ') {
            if !matches!(
                fields.last(),
                Some(&"SUMMARY" | &"LOCATION" | &"DESCRIPTION")
            ) {
                return false;
            }
            continue;
        }
        let name = match line {
            "BEGIN:VCALENDAR" | "VERSION:2.0" | "BEGIN:VEVENT" | "END:VEVENT" | "END:VCALENDAR"
            | "" => line,
            _ => match line.split_once(':') {
                Some((
                    key @ ("PRODID" | "UID" | "DTSTAMP" | "DTSTART" | "DTEND" | "SUMMARY"
                    | "LOCATION" | "DESCRIPTION"),
                    _,
                )) => key,
                _ => return false,
            },
        };
        fields.push(name);
        if fields.len() > 14 {
            return false;
        }
    }
    if fields.get(9) == Some(&"LOCATION") {
        fields.remove(9);
    }
    fields
        == [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID",
            "BEGIN:VEVENT",
            "UID",
            "DTSTAMP",
            "DTSTART",
            "DTEND",
            "SUMMARY",
            "DESCRIPTION",
            "END:VEVENT",
            "END:VCALENDAR",
            "",
        ]
}

fn save_as(
    app: AppHandle,
    filename: String,
    content: &str,
    kind: Document,
) -> Result<bool, String> {
    let ext = extension(&filename, kind)?;
    let (title, filter) = match ext {
        "ics" => ("Termin als neue Datei speichern", "iCalendar"),
        "md" => ("Notizen als neue Datei speichern", "Markdown"),
        _ => ("Notizen als neue Datei speichern", "Text"),
    };
    let file = app
        .dialog()
        .file()
        .set_title(title)
        .add_filter(filter, &[ext])
        .set_file_name(filename)
        .blocking_save_file();
    let path = file
        .map(|p| p.into_path())
        .transpose()
        .map_err(|e| e.to_string())?;
    save_selection(path, content, kind)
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
            assert!(extension(name, Document::Notes).is_err(), "{name}");
        }
        assert_eq!(extension("Projekt A.V2.MD", Document::Notes).unwrap(), "md");
        assert_eq!(extension("Für Max.txt", Document::Notes).unwrap(), "txt");
        assert!(save_selection(Some(PathBuf::from("bad.bat")), "no", Document::Notes).is_err());
    }
    #[test]
    fn only_a_single_calendar_event_can_go_to_an_ics_destination() {
        let event = concat!(
            "BEGIN:VCALENDAR\r\n",
            "VERSION:2.0\r\n",
            "PRODID:Flowspace\r\n",
            "BEGIN:VEVENT\r\n",
            "UID:1\r\n",
            "DTSTAMP:20270101T120000Z\r\n",
            "DTSTART:20270101T180000Z\r\n",
            "DTEND:20270101T190000Z\r\n",
            "SUMMARY:Hello\r\n",
            "LOCATION:Office\r\n",
            "DESCRIPTION:Text\r\n",
            " continued\r\n",
            "END:VEVENT\r\n",
            "END:VCALENDAR\r\n",
        );
        assert!(valid_calendar(event));
        assert!(valid_calendar(&event.replace("LOCATION:Office\r\n", "")));
        for extra in [
            "ATTENDEE:a",
            "BEGIN:VALARM",
            "ATTACH:bad",
            "DESCRIPTION:second",
        ] {
            assert!(!valid_calendar(&event.replace("LOCATION:Office", extra)));
        }
        assert!(!valid_calendar(
            &event.replace("Hello", "Hello\nATTACH:bad")
        ));
        assert!(extension("Termin.ICS", Document::Calendar).is_ok());
        assert!(extension("Termin.ics", Document::Notes).is_err());
        assert!(save_selection(Some(PathBuf::from("bad.txt")), event, Document::Calendar).is_err());
        assert!(!save_selection(None, event, Document::Calendar).unwrap());
    }
    #[test]
    fn cancelling_has_no_effect_and_a_second_export_cannot_replace_a_file() {
        assert!(!save_selection(None, "Text", Document::Notes).unwrap());
        let path = std::env::temp_dir().join(format!(
            "flowspace-{}-{}.md",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let notes = "## Übergabe\n\nNächster Schritt";
        assert!(save_selection(Some(path.clone()), notes, Document::Notes).unwrap());
        assert!(save_selection(Some(path.clone()), "neu", Document::Notes).is_err());
        assert_eq!(std::fs::read_to_string(&path).unwrap(), notes);
        std::fs::remove_file(path).unwrap();
    }
}
