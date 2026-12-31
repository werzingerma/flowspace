//! Opt-in smoke test for the packaged frontend and the real Windows IPC boundary.
use super::*;
use repository::{git, tests::fixture};
use std::{env, fs, time::Duration};
use tauri::{Manager, WebviewWindowBuilder};

#[test]
#[ignore = "requires npm run build and the Windows WebView2 runtime"]
fn resume_two_repos_in_webview() {
    // A native event loop can only be created once per process.
    const SESSION: &str = "FLOWSPACE_SMOKE_SESSION";
    if let Ok(input) = env::var(SESSION) {
        let (paths, resume) = serde_json::from_str(&input).unwrap();
        run_session(paths, resume);
        return;
    }

    let web = fixture();
    let api = fixture();
    git(&web.0, &["switch", "-c", "work/web"]).unwrap();
    git(&api.0, &["switch", "-c", "work/api"]).unwrap();
    fs::write(api.0.join("file"), "first edit").unwrap();
    let paths = [web.0.canonicalize().unwrap(), api.0.canonicalize().unwrap()];
    let launch = |resume: bool| {
        let session = Command::new(env::current_exe().unwrap())
            .args([
                "--exact",
                "windows_smoke::resume_two_repos_in_webview",
                "--ignored",
                "--nocapture",
            ])
            .env(SESSION, serde_json::to_string(&(&paths, resume)).unwrap())
            .status()
            .unwrap();
        assert!(session.success());
    };
    launch(false);

    // Interrupt work while the app is closed, then restart without any trusted paths.
    git(&api.0, &["switch", "-c", "fix/urgent"]).unwrap();
    fs::write(api.0.join("file"), "other edit").unwrap();
    launch(true);
    assert_eq!(repository::inspect(&web.0).unwrap().branch, "work/web");
    assert_eq!(repository::inspect(&api.0).unwrap().branch, "work/api");
    assert_eq!(
        fs::read_to_string(api.0.join("file")).unwrap(),
        "other edit"
    );

    // WebView2 releases the test profile asynchronously.
    let profile = web.0.join(".git").join("smoke-profile");
    for _ in 0..50 {
        if fs::remove_dir_all(&profile).is_ok() || !profile.exists() {
            return;
        }
        std::thread::sleep(Duration::from_millis(100));
    }
    panic!("WebView2 kept the isolated test profile open");
}

fn run_session(paths: [PathBuf; 2], resume: bool) {
    let profile = paths[0].join(".git").join("smoke-profile");
    let script = include_str!("windows_smoke.js")
        .replace("__RESUME__", &resume.to_string())
        .replace("__REPOS__", &serde_json::to_string(&paths).unwrap());
    let mut context = tauri::generate_context!();
    let config = context.config_mut().app.windows.remove(0);
    let app = builder()
        .any_thread()
        .setup(move |app| {
            if !resume {
                for path in &paths {
                    app.state::<Trusted>().remember(path.clone()).unwrap();
                }
            }
            WebviewWindowBuilder::from_config(app, &config)?
                .visible(false)
                .data_directory(profile)
                .initialization_script(script)
                .on_document_title_changed(move |window, title| {
                    let Some(event) = title.strip_prefix("smoke:") else {
                        return;
                    };
                    match event {
                        "authorize" => {
                            for path in &paths {
                                window.state::<Trusted>().remember(path.clone()).unwrap();
                            }
                            window
                                .eval("window.dispatchEvent(new Event('focus'))")
                                .unwrap();
                        }
                        "restore" => {
                            git(&paths[1], &["switch", "work/api"]).unwrap();
                            window
                                .eval("window.dispatchEvent(new Event('focus'))")
                                .unwrap();
                        }
                        "ok" => window.app_handle().exit(0),
                        failure => {
                            eprintln!("WebView2: {failure}");
                            window.app_handle().exit(1);
                        }
                    }
                })
                .build()?;
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_secs(90));
                handle.exit(2);
            });
            Ok(())
        })
        .build(context)
        .unwrap();
    assert_eq!(app.run_return(|_, _| {}), 0);
}
