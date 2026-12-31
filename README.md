# Flowspace

A local-first desktop workspace for developers. Turn a ticket into a feature branch
across one or more local clones, work in your editor and resume the same task after
a restart. Each task carries its own notes, working context and checklist.

**Developer preview 0.2.0 · German UI · Tauri 2, React and TypeScript · [MIT](LICENSE)**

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

Open <http://127.0.0.1:1420>. Start with the **PROJ-142** example or choose
**Neue Aufgabe**. Enter `DEV-55 Suche verbessern`, select two demo folders and
choose **Aufgabe anlegen**. Inspect the base, prepare the branch and open the
simulated editor. Leave a note and reload the page. Select **Weiter im Workflow**
to finish the checks and edit the commit suggestion.

## Run the desktop app

Install [Tauri's platform prerequisites](https://v2.tauri.app/start/prerequisites/),
stable Rust, Node.js 24 and a recent Git (2.37 or newer). From the installed
checkout run the following command **instead of** the standalone preview.

```sh
npm run desktop
```

The example task always uses simulated actions. For real Git operations create a
new task and choose the root of a **trusted existing clone** with at least one commit.
Try disposable clones first. The desktop app can change the active branch and
start programs. Use `code` or `idea` on your PATH (Windows uses `code.cmd` or
`idea64.exe`). You can also open the editor yourself.

| View | What you can do |
| --- | --- |
| **Workspace** | Paste an issue link, a Jira key, or text. Check the proposed branch and repositories. Rearrange widgets via **Layout anpassen** or the arrow buttons. |
| **Workflows** | Start with either built-in plan, duplicate it or choose **Leer starten**. Rename, reorder, save and run your own sequence. A running task retains its original steps. |
| **Zeiterfassung** | Select repositories and an inclusive local date range. Review commit sources and edit or copy the generated text for each day. |

## Resume work across repositories

Select **Neue Aufgabe → Laufende Arbeit**, enter a short description or a ticket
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
  more than 1,000 candidate commits per repo. No hours are inferred. Copy edited
  drafts before leaving the view.
- **Connections** are optional. Loading a public issue title sends its owner, repo
  and issue number to GitHub on request. Jira links are parsed locally. Private API
  authentication, Grafana, Mend, SonarQube and Postman are future work.
- **Storage** uses the local WebView or browser profile. Paths, ticket text, progress,
  notes and templates are unencrypted. Do not paste secrets. Browser and desktop
  profiles are independent. There is no Flowspace backend or telemetry.

## Verification

```sh
npm test
npm run check
cargo test --locked --manifest-path src-tauri/Cargo.toml
npm run desktop:build
```

The desktop build creates a local executable under `src-tauri/target/release/`.
The project does not build signed installers yet.
