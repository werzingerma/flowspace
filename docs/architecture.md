# Architecture and decisions

Flowspace runs one local desktop application per user. The browser build supports
design and testing with a simulated adapter. The two share a workflow model.

```mermaid
flowchart TD
  subgraph Device["User's machine"]
    WS["Workspace and widgets"] <--> Run["Run snapshot and step cursor"]
    Editor["Template editor"] -->|copy on start| Run
    Run <--> Store["Versioned local storage"]
    WS --> Links["App shortcuts and workspace memo"]
    Run -->|developer workflows| Ticket["Ticket parser"]
    Run -->|confirmed copy| Clipboard["System clipboard"]
    Links --> Browser["External browser"]
    Native --> Browser
    Run -->|read status or request action| Port["Typed adapter"]
    Port --> Demo["Browser simulation"]
    Port --> Native["Tauri commands"]
    Native --> Git["Git in selected clones"]
    Native --> IDE["Editor process"]
  end
  Ticket -->|optional public lookup| GH["GitHub Issues API"]
```

## Boundaries

| Component | Owns | Excludes |
| --- | --- | --- |
| Workspace | Per-workspace widget order, app links, pins and memo | Dispatch on render |
| Template | Ordered list of named steps and instructions | Credentials, executable commands |
| Run | Snapshot, title, step position, notes, results and optional developer context | Mutating the underlying template |
| Desktop adapter | Folder selection, Git inspection, branch creation, editor launch | Shell evaluation or server-side jobs |
| Issue lookup | Public GitHub issue title when requested | Browser cookies and credentials |

The interface uses React and TypeScript. Tauri 2 exposes a small command surface
to the bundled UI. Only trusted, user-selected clones should be registered. Git
and editors can use local configuration, extensions and filters. Treat a new
checkout as executable software. Neither imported ticket text nor a workflow
label chooses an executable. Browser simulation never invokes native actions.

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

The cursor is the first incomplete step. An attempt operates on a snapshot.
Advancing is explicit. The UI never retries writes on startup. A multi-repository
operation can partially succeed. Reinspect the current branch before retrying,
leave other branches untouched and never roll back by deleting work. Local checks
are point-in-time evidence. A subsequent change can invalidate them.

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

## Data lifecycle

The 0.3 reader first checks `flowspace.v3`, falling back to `flowspace.v1` only
when the new key is absent. Migration keeps the original entry unchanged and
preserves the prior widget order as the default for runs. An invalid snapshot
opens a temporary session with automatic writes disabled.

Keep the initial schema small and versioned in WebView storage. This enables
resumption without a service. Data is local and unencrypted, including ticket text,
paths and notes. Do not paste credentials. Browser and desktop storage are separate.
Moving to SQLite is justified when history, migrations or parallel writers require
transactions. Future provider tokens belong in the OS credential store.

## Evolution

Introduce capability contracts one action at a time. Each will declare typed inputs,
effects, permissions and failure modes. A template can then bind a generic check
to a provider. Plugins, unrestricted embedded web content, team sync and model
providers require separate trust boundaries. Keep remote content out of the
privileged window. Export templates without credentials, local paths or run data.
