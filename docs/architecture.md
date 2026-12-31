# Architecture and decisions

Flowspace runs one local desktop application per user. The browser build supports
design and testing with a simulated adapter. The two share a workflow model.

```mermaid
flowchart TD
  subgraph Device["User's machine"]
    WS["Workspace and widgets"] <--> Run["Run snapshot and step cursor"]
    Catalog["App and action registry"] --> Saved["Saved actions"]
    Saved -->|copy on insert| Editor["Visual workflow builder"]
    Saved -->|pin by ID| WS
    Editor -->|copy on start| Run
    Run <--> Store["Versioned local storage"]
    WS --> Links["App shortcuts and workspace memo"]
    Run -->|developer workflows| Ticket["Ticket parser"]
    Run -->|confirmed copy| Clipboard["System clipboard"]
    Document["Selected text file"] --> Preview["In-memory preview"]
    Preview -->|accept text| Run
    Run -->|request draft| Mail["Default mail handler"]
    Links --> Browser["External browser"]
    Native --> Browser
    Run -->|read status or request action| Port["Typed adapter"]
    Port --> Demo["Browser simulation"]
    Port --> Native["Tauri commands"]
    Native --> Git["Git in selected clones"]
    Native --> IDE["Editor process"]
    Native --> File["New text or calendar file chosen in save dialog"]
  end
  Ticket -->|optional public lookup| GH["GitHub Issues API"]
  Run -->|explicit request| Release["GitHub Releases API"]
  Release --> Preview
```

## Boundaries

| Component | Owns | Excludes |
| --- | --- | --- |
| Workspace | Per-workspace widget order, app links, pins and memo | Dispatch on render |
| Action registry | App membership, access, launch context, configuration, input and result descriptions | Loading executable definitions from storage |
| Saved action | Reusable configuration and a stable ID for workspace pins | Credentials and run state |
| Template | Ordered steps, stable step IDs, text sources and formatting mode | Credentials, executable commands |
| Run | Snapshot, title, step position, notes, results, revision draft and optional developer context | Mutating the underlying template |
| Desktop adapter | Folder selection, Git inspection, branch creation, editor launch, save dialog | Shell evaluation or server-side jobs |
| Public GitHub access | Issue title or latest release on request | Browser cookies and credentials |

The interface uses React and TypeScript. Tauri 2 exposes a small command surface
to the bundled UI. Only trusted, user-selected clones should be registered. Git
and editors can use local configuration, extensions and filters. Treat a new
checkout as executable software. Neither imported ticket text nor a workflow
label chooses an executable. Browser simulation never invokes native actions.

## Apps and actions

The registry in `src/actions.ts` maps each stable step kind to one app. The catalog,
builder, launch form and run view share these definitions. A configured step is
plain data. The registry declares its required fields, validates their values and
distinguishes a personal launch from one needing a task or selected repositories.
The browser reports which actions it simulates. Access labels describe side effects.
Tauri commands still enforce native restrictions independently.

Saved actions belong to the local profile. Workspace pins resolve their current
version by ID. Starting a single action creates a one-step run. Inserting a step in
a workflow copies the configuration so later edits or deletion cannot change the
workflow. Launching it creates another snapshot. Removing an action clears its pins.

## Text connections

The sequence determines execution order. Connections only select data. The
registry declares which actions consume or produce text. A consumer reads
the editable notes by default, the run title with `source: 'title'`, or a fixed
result from another step by ID. One output can feed several later steps.

`src/designer.ts` gives each new step a unique ID and links compatible neighbors
on insertion without changing existing inputs. Moving a step preserves its ID.
`src/bindings.ts` checks references against the current order. An invalid edit
remains visible so the user can repair or undo it before saving. Saving a step
as a reusable action strips its node ID, source and automation setting.

Each run stores its own completed text results in `outputs`, keyed by step ID.
Missing bound results stop execution. The renderer substitutes `{{titel}}` and
one optional input token (`{{text}}` or `{{notizen}}`) in a single literal pass.
Omitting the input token appends the template to the input. The preview and
confirmation use the same renderer.

## Execution

```mermaid
stateDiagram-v2
  [*] --> Ready
  Ready --> Running: confirm action
  Running --> Ready: failure or partial success
  Running --> Waiting: next step is manual
  Waiting --> Ready: resume
  Ready --> Completed: last step acknowledged
  Completed --> [*]
```

The execution module in `src/execute.ts` dispatches validated steps to local or
native adapters. It returns a prepared plan, a successful patch, cancellation or
a failure with partial results. The daily report has its own interactive editor.
Its final confirmation appends the reviewed drafts and advances the same cursor.

The cursor is the first incomplete step. An attempt operates on a snapshot.
On launch or after a confirmed step, `advanceLocal` can evaluate consecutive
formatting steps explicitly marked automatic. It only records results and events.
It stops at an empty result or any other step. It has no access to adapters.
Manual formatting also replaces the editable notes when the user confirms.

An approval pauses the cursor. Only `decide` in `src/approval.ts` can finish it.
A revision copies the input to a separate draft tied to the pending step ID.
Submitting a revision returns to review. Approval records the displayed text
as a new result and clears the draft. It never rewrites the original source or
repeats earlier actions. This decision belongs to the local user.

Restoring a session never triggers automatic formatting or retries writes.
A multi-repository operation can partially succeed. Reinspect the current branch
before retrying, leave other branches untouched and never roll back by deleting
work. Local checks are point-in-time evidence. A subsequent change can invalidate
them.

## Resumption and Git checks

An existing-work task holds a target branch per path. Tasks created with one
shared target, including existing v0.1 tasks, keep that target. Focusing the
workspace, selecting a task or explicitly refreshing starts a read-only status
request. The UI discards late results when the active task or step changes.
The native session tracks trusted canonical paths in memory. An unapproved path
has an unknown status until the user grants access. Refresh never calls checkout
or opens a consent dialog. Editor launch validates the branch again in Rust.

Git checks bind the result to the branch, HEAD, staged diff and unstaged diff.
The native side streams tracked patches into separate SHA-256 digests and
compares the combined fingerprint before and after the checks. Only the combined
fingerprint per path is persisted as evidence. Untracked files are outside the
scope of the checks. Revalidation compares the current evidence before a review
can finish. A failed rerun invalidates the previous result. An older session
without evidence requires a new check. These point-in-time comparisons do not
lock repositories against concurrent changes.

## Workspace and run boundaries

Each workspace references saved workflow IDs and has its own ordered list of
visible widgets. A run can optionally reference a workspace. Deleting the workspace
detaches its runs. Each run snapshots the steps, including any chosen web URLs.
Editing a shortcut or template never changes an existing snapshot. Only the
development launch path parses tickets. A daily report prompts for its own
repositories and date range and appends the selected text to the run on confirmation.

HTTPS links are checked in the UI and again by the desktop command. The UI can
request the system browser with a URL only. Clipboard writes use an explicit
user action. Neither workspace navigation nor restoring a session opens a link.

## Sources and handoffs

The action registry selects an interactive panel for steps requiring user input.
The generic executor cannot bypass a panel. Only explicit confirmation advances
the cursor. Incomplete mail and calendar fields belong to the current step ID.
The reader checks their shape on restore. Dispatch validates the final values.
The draft clears on completion. Updating fields never changes the saved action.

`src/sources.ts` reads one selected or dropped UTF-8 document, or requests
[the latest public GitHub release](https://docs.github.com/en/rest/releases/releases#get-the-latest-release)
from a fixed API endpoint. Only an owner and repository name enter the path.
The request omits credentials and referrers, disallows redirects and times out
after ten seconds. Both previews display plain text. The 128 KiB limit applies
to the file before reading or the formatted release text before display.
Discarding a preview leaves no saved copy. Accepting it stores a run result.
A saved workflow never stores a local file handle or reads a file on startup.

The mail action prepares a [mailto URI](https://www.rfc-editor.org/rfc/rfc6068.html)
for one optional recipient with a single-line subject and a plain-text body.
The desktop receives fields and constructs the URI independently in Rust.
The browser uses the system handler. A separate confirmation records the user's
handoff. Flowspace cannot verify delivery. The text can be copied manually
when a handler is unavailable or the encoded link exceeds 2,000 characters.

`src/calendar.ts` converts a local start and elapsed minutes to UTC. The renderer
rejects nonexistent local times, escapes text and folds UTF-8 lines according
to [iCalendar](https://www.rfc-editor.org/rfc/rfc5545.html). The calendar command
checks for a single event and only accepts a new `.ics` file. The text command
accepts `.txt` and `.md`. Both check the filename before and after the dialog,
then create the file exclusively. Cancellation leaves the cursor and history
untouched. The browser requests a Blob download and records only that request.

## Data lifecycle

The 0.6 reader tries `flowspace.v6`, `flowspace.v5`, `flowspace.v4`, `flowspace.v3`
and `flowspace.v1` in order. It skips absent keys only and writes to the v6 key.
Migration preserves earlier snapshots, pins and widget order. Older runs can
resume without IDs or reconstructed outputs. New launches assign missing IDs. The reader validates
references, results and any pending revision against the run snapshot. Invalid
data opens a temporary session with automatic writes disabled.

Keep the initial schema small and versioned in WebView storage. This enables
resumption without a service. Data is local and unencrypted, including ticket text,
paths, action settings, notes, revisions, accepted text, mail recipients and
calendar details. Do not paste credentials. Browser and desktop storage are separate.
Moving to SQLite is justified when history, migrations or parallel writers require
transactions. Future provider tokens belong in the OS credential store.

## Evolution

Future workflows can extend the text model to structured inputs and results.
Plugins, unrestricted embedded web content, team sync and model
providers require separate trust boundaries. Keep remote content out of the
privileged window. Export templates without credentials, local paths or run data.
