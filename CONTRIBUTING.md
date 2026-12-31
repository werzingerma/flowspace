# Contributing to Flowspace

Start with the [product requirements](docs/PRD.md) and [architecture](docs/architecture.md).
Follow the [setup instructions](README.md) to run the preview or desktop build.

## Small, reviewable changes

Use [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/).
Describe one user-visible outcome or maintenance change per commit.

- `feat(builder): duplicate a saved workflow`
- `fix(git): reject a stale branch preview`
- `test(activity): cover local daylight saving boundaries`

Keep credentials, personal paths and raw customer tickets out of examples,
screenshots, fixtures and logs. New native actions need explicit inputs, a
description of side effects, a failure path and tests against disposable data.

## Before opening a pull request

1. Run `npm run format`, `npm test` and `npm run check`.
2. Run `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check` and
   `cargo test --locked --manifest-path src-tauri/Cargo.toml` for desktop changes.
3. Include the OS, affected view, steps to reproduce and observed result.
   Mention whether the check used a simulation or a real clone.

## Windows desktop integration test

With the Windows WebView2 runtime and desktop prerequisites installed, run from
the project root. Rebuild the frontend after any UI changes.

```sh
npm run build
cargo test --locked --manifest-path src-tauri/Cargo.toml --features custom-protocol resume_two_repos_in_webview -- --ignored --nocapture
```

This opt-in test uses an isolated, hidden WebView2 profile and two temporary Git
repositories. It checks a neutral start, creates two workspaces and saves a personal
workflow without Git or ticket widgets. It also saves a note template, pins
it in one workspace, inserts it into a workflow and changes the saved action.
It builds a weekly update, undoes an invalid move, reconnects the approval input,
enables automatic formatting and pauses during a revision. The first process then
adopts development work, checks diffs and exits. After an external branch switch
the second process verifies that repository access needs
fresh approval. The fixture grants access, verifies the warning, restores the
original branch and repeats the checks. The test also resumes the personal workflow
and verifies the widget order, memo, updated action and original step snapshot.
It reopens the revision, submits it, approves it and checks the export preview
after editing the notes. It also loads a synthetic Markdown file and checks that
the approved text, mail recipient and appointment details survive a restart.
The test uses manual confirmation for mail. It never opens a mail app or save
dialog. Only the fixture changes the checkouts.

## Manual smoke test

| Path | Expected result |
| --- | --- |
| Drop a small Markdown file into **Briefing per E-Mail** and revise the text | The draft displays the approved version. Open the mail handler with test data, inspect it and discard the draft. |
| Run **Termin mit Agenda** and cancel the desktop dialog, then try again | The form survives cancellation. Open the new file in a calendar and compare its date, duration, place and description. |
| Request a release for a public project, then change the project | The previous preview disappears. Only the accepted version is available after restart. |
| Insert **Text freigeben** before an existing export and use **Mit Schritt … verbinden** | The export receives the approved revision even after you change the notes. |
| Save an action and insert it twice. Change one step and reopen the saved action | Its configuration and the other step remain unchanged. |
| Run **Besprechungsprotokoll** on desktop and cancel the save dialog | The export remains pending. Retry with a new filename and compare the file with the notes. |
| Start a task with two demo repos, change the layout and reload during development | Both repos, the current step, notes and widget order survive. |
| Duplicate a template, change a label and drag it to the first position | The next run uses the new order. Earlier runs are unchanged. |
| Select two disposable clones, make the second dirty and attempt branch creation | A partial result is visible. No edits are discarded. Retrying after resolving the conflict keeps the first branch. |
| Decline the delete confirmation | The task and its notes remain intact. |
| Compare a one-day activity report with local Git history | Matching subjects and source IDs appear once. No duration is invented. |
