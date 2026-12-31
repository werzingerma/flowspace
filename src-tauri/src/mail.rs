use tauri::Url;

fn valid_recipient(value: &str) -> bool {
    if value.is_empty() {
        return true;
    }
    let Some((local, domain)) = value.split_once('@') else {
        return false;
    };
    value.len() <= 254
        && local.split('.').all(|part| {
            !part.is_empty()
                && part
                    .bytes()
                    .all(|c| c.is_ascii_alphanumeric() || b"_+-".contains(&c))
        })
        && domain.contains('.')
        && domain.split('.').all(|part| {
            (1..=63).contains(&part.len())
                && !part.starts_with('-')
                && !part.ends_with('-')
                && part.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-')
        })
}

// Build a fixed mailto URI here, independently of the WebView. Never accept
// an arbitrary scheme, a list of headers, a command or an attachment.
fn mail_link(recipient: &str, subject: &str, body: &str) -> Result<String, String> {
    if !valid_recipient(recipient)
        || subject.trim().is_empty()
        || subject.chars().any(char::is_control)
        || body.trim().is_empty()
        || body.contains('\0')
    {
        return Err("E-Mail-Adresse, Betreff und Text prüfen.".into());
    }
    let mut url = Url::parse("mailto:").map_err(|e| e.to_string())?;
    let text = body
        .replace("\r\n", "\n")
        .replace('\r', "\n")
        .replace('\n', "\r\n");
    url.query_pairs_mut()
        .append_pair("subject", subject)
        .append_pair("body", &text);
    let params = url.query().unwrap_or_default().replace('+', "%20");
    let link = format!("mailto:{}?{params}", recipient.replace('+', "%2B"));
    if link.len() > 2000 {
        return Err("Die Nachricht ist zu lang für einen E-Mail-Link.".into());
    }
    Ok(link)
}

#[tauri::command]
pub async fn compose_mail(recipient: String, subject: String, body: String) -> Result<(), String> {
    let link = mail_link(&recipient, &subject, &body)?;
    open::that_detached(link).map_err(|_| "Mail-App konnte nicht geöffnet werden.".to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_a_draft_with_literal_subject_and_body_can_be_requested() {
        let link = mail_link(
            "team+ops@example.org",
            "Grüße & #1",
            "A\nB\rC\r\nD &bcc=a@b.org? +%",
        )
        .unwrap();
        assert_eq!(link,"mailto:team%2Bops@example.org?subject=Gr%C3%BC%C3%9Fe%20%26%20%231&body=A%0D%0AB%0D%0AC%0D%0AD%20%26bcc%3Da%40b.org%3F%20%2B%25");
        assert!(mail_link("", "Title", "Message")
            .unwrap()
            .starts_with("mailto:?"));
    }

    #[test]
    fn malformed_addresses_header_injection_and_overlong_links_are_rejected() {
        for address in [
            "a@b.de?cc=other",
            "mailto:a@b.de",
            "a@b",
            "x%0a@y.de",
            "a@b.de,b@c.de",
            "a..b@c.de",
            "a@b.de\n",
        ] {
            assert!(mail_link(address, "ok", "message").is_err());
        }
        assert!(mail_link("", "Title\r\nBcc: b@c.de", "message").is_err());
        assert!(mail_link("", "Title", &"ü".repeat(400)).is_err());
        assert!(mail_link("", "Title", " ").is_err());
    }
}
