use tauri::Url;

// Only pass a normalized web URL to the default browser. No caller-supplied program or file path.
fn web_url(input: &str) -> Result<Url, String> {
    let invalid = "Bitte eine HTTPS-Adresse ohne Zugangsdaten angeben.";
    let url = Url::parse(input).map_err(|_| invalid)?;
    if url.scheme() != "https"
        || url.host_str().is_none()
        || !url.username().is_empty()
        || url.password().is_some()
    {
        return Err(invalid.into());
    }
    Ok(url)
}

#[tauri::command]
pub async fn open_link(url: String) -> Result<(), String> {
    let url = web_url(&url)?;
    open::that_detached(url.as_str())
        .map_err(|e| format!("Browser konnte nicht geöffnet werden. {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_https_links_without_credentials_reach_the_browser() {
        let url = web_url("https://calendar.example.org/Team West?view=week&year=2026").unwrap();
        assert_eq!(url.path(), "/Team%20West");
        for input in [
            "file:///tmp/x",
            "javascript:void(0)",
            "http://example.org",
            "https://a:b@example.org",
            "C:\\Temp\\x",
            "mailto:x@example.org",
            "",
        ] {
            assert!(web_url(input).is_err());
        }
    }
}
