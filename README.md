# Flowspace

Flowspace is a local-first desktop app for building reusable workflows around
your own apps and systems. Set up a workspace for each area of your work,
choose the widgets you need and pick up a workflow where you left off.

**Developer preview 0.4.0 · German UI · Tauri 2, React and TypeScript · [MIT](LICENSE)**

[Product requirements](docs/PRD.md) · [Architecture](docs/architecture.md) · [Contributing](CONTRIBUTING.md)

## Try it in a browser

Use Node.js 24 and npm. The preview uses simulated repositories and editor launches.
No Git credentials or Flowspace account are required.

```sh
git clone https://github.com/werzingerma/flowspace.git
cd flowspace
npm ci
npm run dev
```

Open <http://127.0.0.1:1420>. Start with a blank workflow or try the following walkthrough.

1. Choose **Workspace erstellen** and give your workspace a name. Under **Widget hinzufügen**,
   select **Meine Workflows**, **Web-Apps & Links**, **Laufende Workflows** and **Notizblock**.
2. Add the HTTPS link to your calendar. Choose **Workflow erstellen** inside this workspace.
   Enter a name, select your calendar in the step palette, then add **Notizen erfassen**,
   **Manueller Schritt** and **Notizen kopieren**. Rename the steps to match your routine.
3. Save and start the workflow. Open the calendar when ready, enter your agenda in Flowspace
   and confirm the manual review. Copy the agenda to paste into an invitation yourself.
4. Return through **Verlauf** or your workspace. The shared workspace memo stays separate
   from the notes of each run. Rearrange widgets by dragging or using the arrows in
   **Layout anpassen**. Hiding a widget retains its content.

Web links, clipboard writes and file downloads are real in the browser preview too.
Opening a web app uses your browser. Flowspace does not read the page, log in or send
messages on your behalf.

## Save a reusable action

1. Open **Apps & Integrationen** and choose **Textvorlage anwenden** under **Notizen**.
   Review the input, result and access. Name the action **Team update** and enter this text.

   ```text
   # {{titel}}

   {{notizen}}

   ## Next steps
   - [ ] Follow up
   ```

2. Choose **Aktion speichern**. Use **Starten** to run it once, or choose **Im Workflow nutzen**
   to build a workflow. You can also save a configured step with **Als Aktion speichern**
   directly in the builder. Your actions appear under **Meine Aktionen** in every workspace.
3. In a workspace, choose **Widget hinzufügen → Meine Aktionen → Fertig** and then
   **Aktionen zuordnen**. Pin the action to launch it with this workspace selected.
4. Try **Vorlagen → Besprechungsprotokoll** for a complete routine. Collect notes, check the
   preview, accept the formatted text, review it and save a Markdown file.

The two placeholders insert the run title and its current notes once. Without
`{{notizen}}`, the template is appended to the existing notes. Only **Vorschau übernehmen**
changes the notes. Subsequent steps can copy or export the result.

The desktop app asks where to create a new UTF-8 `.txt` or `.md` file. Cancel to leave
the step open. If the file exists, choose another name. The browser requests a download
and cannot verify where or whether you saved it.

Editing an action updates its workspace shortcuts. Removing it also removes the shortcuts.
Workflows keep the copy inserted in the builder. Runs keep the copy made at launch.

## Run the desktop app

Install [Tauri's platform prerequisites](https://v2.tauri.app/start/prerequisites/),
stable Rust, Node.js 24 and a recent Git (2.37 or newer). From the installed
checkout run the following command **instead of** the standalone preview.

```sh
npm run desktop
```

For Git workflows select the root of a **trusted existing clone** with at least one commit.
Try disposable clones first. The desktop app can create a branch and start an editor
on request. Use `code` or `idea` on your PATH (Windows uses `code.cmd` or
`idea64.exe`). You can also open the editor yourself.

| View | What you can do |
| --- | --- |
| **Übersicht** | Start with one action, open a workspace or resume an unfinished run. |
| **Meine Workflows** | Start, edit or duplicate your saved workflows. Existing runs retain their own steps. |
| **Apps & Integrationen** | Find actions by app, check their access, save settings, duplicate, edit or run them. |
| **Vorlagen** | Try meeting preparation, minutes, a handover, a daily Git report or a development workflow. Choose **Als Kopie anpassen** to edit a preset. |
| **Verlauf** | Filter runs by completion, reopen notes and assign runs to a workspace. |
| **Einstellungen** | Choose whether to reopen the last workspace or run on startup. |

For a time report, choose **Vorlagen → Zeiterfassung vorbereiten**. Select repositories
and an inclusive local date range. Review commit sources and edit daily entries before
choosing **In Notizen übernehmen**. This appends the drafts to the run's notes.

## Resume work across repositories

Select **Vorlagen → Laufende Git-Arbeit übernehmen**, enter a short description or a ticket
and select one or more trusted clones. **Arbeit übernehmen** records each active
branch independently, including work with local edits. No checkout, stash, build
or editor launch is involved. Use the arrow beside a matching repo to reopen it
in your chosen editor during a manual step.

The workspace reads Git when you select a task, return to the window or choose
**Aktualisieren**. It shows the active branch, short commit ID and the number of
Git status entries. An untracked directory may count as one entry. If you switched
branches elsewhere, Flowspace names the affected repo and its expected branch.
Review local edits and change branches yourself before reopening the editor.

On restart, saved tasks, layout, drafts and notes are available immediately.
Git access must be approved again for each clone in the new session. Unavailable
repos stay visible and can be retried. Older tasks keep their original workflow.
Recheck any earlier results marked **Stand ungeprüft**.

## Boundaries of this preview

- **Branch creation** uses the local HEAD you reviewed. Local changes block switching.
  An already active target branch is reused. A different existing branch is never
  reset. On partial failure, resolve the reported problem and retry. Successful
  repositories keep their branches.
- **Preflight** runs Git whitespace and conflict-marker checks on unstaged and
  staged diffs. Untracked files, existing commits, project tests and server-side
  quality gates are outside that check. No CI configuration is executed.
  A change to the checked branch, commit or tracked diffs marks the result
  **Veraltet**. **Diffs erneut prüfen** updates the evidence without repeating
  completed setup steps. The review step verifies the evidence again on completion.
- **Review** generates a rule-based message from the title. Commit, push, PR and
  deployment remain manual. The builder supports linear steps.
- **Daily notes** use non-merge commits on local branches, the repository's configured
  author email and the committer timestamp. Narrow the date range if it contains
  more than 1,000 candidate commits per repo. No hours are inferred. Transfer edited
  drafts to the notes before leaving the view.
- **Connections** are optional. Loading a public issue title sends its owner, repo
  and issue number to GitHub on request. Jira links are parsed locally. Private API
  authentication, Grafana, Mend, SonarQube and Postman are future work.
- **Storage** uses the local WebView or browser profile. Paths, ticket text, progress,
  notes, saved actions and templates are unencrypted. Do not paste secrets. Browser and desktop
  profiles are independent. There is no Flowspace backend or telemetry.

## Upgrading from 0.1, 0.2 or 0.3

On first launch in the same profile the app reads the old snapshot and writes
the upgraded session under a separate storage key. Your original snapshot remains
available to the older app. Changes made in the two versions do not sync. Previous
example runs remain accessible through **Verlauf** and never open automatically.
Removing a workspace deletes its memo, layout and shortcuts. Saved actions, workflows
and runs remain available independently.

## Verification

```sh
npm test
npm run check
cargo test --locked --manifest-path src-tauri/Cargo.toml
npm run desktop:build
```

The desktop build creates a local executable under `src-tauri/target/release/`.
The project does not build signed installers yet.
