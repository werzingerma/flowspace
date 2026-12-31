# Product requirements · developer preview 0.6

## Problem

People repeat the same handoffs between their tools. Preparing a meeting might
involve opening a calendar, drafting an agenda, reviewing it and copying it into
an invitation. Developers may instead need coordinated Git branches, an editor
and local checks. Both need a way to organize their apps, pause during real
work and resume with the right context.

## Walkthrough

1. Start a personal workflow from a blank canvas, an available action or a template.
2. Name a workspace and choose its widgets. Add a link to a regularly used web app.
3. Include the app in the workflow. Collect notes, request manual confirmation and
   copy the resulting text to the clipboard. Each external action needs a click.
4. Switch to another workspace and return. Verify that each workspace has its own
   layout and memo. Check that the run preserved its notes and current step.
5. Find an app and save a reusable action. Use it in two workflows and pin it in one
   workspace. Edit the action and compare a new run from its pin with an older workflow.
6. Apply a text template, review the result and save the notes as Markdown.
7. Connect a draft to an approval and the approved result to an export. Pause during
   a revision. Resume it, approve the new text and verify the export preview.
8. Find the follow-up template by searching for email. Approve a summary, hand it
   to a mail app and use the same text in a calendar event.
9. For development, opt into Git actions and optionally use an issue key or URL.

## Release criteria

| ID | User outcome | Acceptance test |
| --- | --- | --- |
| FS-01 | Get started offline | A first visit starts without an example. A personal workflow needs no ticket, Git clone or account. |
| FS-02 | Reuse existing tools | A public issue lookup is explicit. Failure preserves manual input. Missing IDE commands surface an actionable error. |
| FS-03 | Prepare several repositories | A dirty checkout or conflicting branch never gets overwritten. Show partial results and allow a safe retry. |
| FS-04 | Work at my own pace | A manual step waits across restarts. Multiple runs retain independent notes, step lists and progress. |
| FS-05 | Adapt my process | Users can copy a template or start empty, reorder steps visually and save it. Editing the definition preserves runs in progress. |
| FS-06 | Adapt my workspace | Users can rearrange widgets and keep their layout after a reload. Layout changes have no execution side effects. |
| FS-07 | Review checks | Show actual local results separately from unavailable provider checks. A missing dashboard never blocks a ticket. |
| FS-08 | Draft daily notes | Select a date range and repositories. Show attributable commit subjects grouped by day. Text is editable. Never infer hours or submit entries. |
| FS-09 | Adopt ongoing work | Two selected clones on different existing branches keep all changes. The first step is manual. |
| FS-10 | Return after a hotfix | Switch one clone to a different branch outside Flowspace. Only that clone shows a mismatch. Opening an editor through Flowspace requires the expected branch. |
| FS-11 | Recognize stale checks | Edit an already modified tracked file after a check. Review requires a fresh pass, including after a restart. |
| FS-12 | Restore without implicit access | Reload saved notes and steps without running Git on unapproved clones. One inaccessible clone does not hide another clone’s status. |
| FS-13 | Configure independent workspaces | Create, rename and remove workspaces. Reorder and hide widgets without losing memo text. Removing a workspace preserves workflows and runs. |
| FS-14 | Run a personal workflow | A calendar URL in notes and a free title open without issue parsing, Git widgets or placeholder task IDs. |
| FS-15 | Use existing apps | A saved HTTPS link can become a step. Only a user action opens it externally. A clipboard step copies the current notes. |
| FS-16 | Reuse reports | Accept reviewed daily drafts into notes, resume after a restart and continue without running the report again. |
| FS-17 | Understand actions | Search for an app or action. Inspect its inputs, result, external access and browser simulation status before using it. |
| FS-18 | Reuse configured actions | Save a configured step in the builder or catalog. Duplicate, edit, insert and delete it without changing existing workflows or runs. |
| FS-19 | Launch from a workspace | A pinned action opens with the correct workspace after restart. Pins reflect later edits and disappear on deletion. |
| FS-20 | Format notes | Preview title and note substitutions literally. An omitted notes token preserves previous text. Only confirmation applies the preview. |
| FS-21 | Export notes | A desktop user chooses a new text or Markdown file. Errors and cancellation keep the step open. The browser reports a download request. |
| FS-22 | Connect actions visually | Insert, duplicate and reorder steps. Connect an earlier text result by dragging, clicking or choosing its name. Undo a broken reference. Invalid connections block saving. |
| FS-23 | Reuse a specific version | Two steps can read the same result. Changing the notes leaves that result and its export preview intact. Missing results never fall back to notes. |
| FS-24 | Approve the exact text | Reopen a revision after restart, submit it for review and explicitly approve it. A connected export shows that version and waits for confirmation. |
| FS-25 | Automate local formatting | Opt in per template step. The result is available downstream, the notes stay unchanged and execution pauses for manual work or external access. |
| FS-26 | Upgrade existing workflows | Resume a 0.4 run at its saved position with the original notes and actions. Leave the old profile snapshot intact. |
| FS-27 | Reuse a local document | Select or drop one UTF-8 text or Markdown file. Invalid inputs show an error. Accepting a preview stores the result without overwriting the notes. |
| FS-28 | Draft an email | Preview the linked text and change the subject and optional recipient. The user requests the draft and confirms the handoff separately. Manual copying works for long messages. |
| FS-29 | Schedule a follow-up | Reopen an unfinished appointment after restart. Save a single calendar event with local time, duration, location and approved text. Cancelling leaves the step open. |
| FS-30 | Review a public release | Request the latest stable GitHub release for one public repository. Changing the repository clears the preview. Errors allow retry. Old runs retain accepted results offline. |
| FS-31 | Discover cross-app templates | Search by app, action or name. Open and customize a preset without changing it. The meeting follow-up uses the same approval for mail and calendar. |
| FS-32 | Preserve 0.5 sessions | Upgrade without losing a pending revision, earlier text results or pinned actions. No external action runs on restore. |

## Guardrails and later releases

- Execution is linear. Each text input has one source. No imported shell commands,
  ticket-driven execution, arbitrary web embeds, automatic commits or unattended pushes.
- Future integrations should declare which data they read and write, surface
  failures and allow the user to confirm side effects. Keep manual steps usable.
- Validate demand for authenticated integrations and richer data mappings with
  both office and development workflows before expanding the action catalog.

## Validation plan

Ask participants to build a repeatable routine with their own tools, switch
context and return to it later. Observe whether they can find the builder,
distinguish a link from an integration and resume without losing information.
For developer workflows, also check wrong-branch warnings using disposable clones.
