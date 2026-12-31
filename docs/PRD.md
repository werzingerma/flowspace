# Product requirements · developer preview 0.2

## Problem

A developer may have to copy a ticket key into two repositories, remember which
branch goes with which service, switch to an editor for several hours and reconstruct
the context before review. A background automation can prepare resources. The missing
piece is a place to **see, change and resume** the work as it happens.

The first audience is an individual developer using existing local clones. A later
template should also make sense to a non-developer. No team server is required.

## Walkthrough

1. Paste a GitHub issue link, a Jira-style key and title, or plain text. Optionally
   request a public issue title from GitHub. Keep pasted text local by default.
2. Select trusted clones. A suggested match is editable. Check the planned branch
   and current base in each repository before explicitly creating a branch.
3. Open an editor or work independently. Closing Flowspace must preserve the task.
4. Resume the run, check the selected repositories and review the result of each.
   Leave a failed check unresolved until it passes or the user changes the plan.
5. Copy an editable commit suggestion. Review, commit, push and open the PR using
   existing tools in this preview. A completed run does not attest to a merge.

## Release criteria

| ID | User outcome | Acceptance test |
| --- | --- | --- |
| FS-01 | Get started offline | A first visit offers a clearly marked example. A new task works with plain text and no account. |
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

## Guardrails and later releases

- Preview scope is a linear builder with named actions. No imported shell commands,
  ticket-driven execution, arbitrary web embeds, automatic commits or unattended pushes.
- Next, map CI metadata to an allowlist of candidate checks. Show command, prerequisites,
  environment and scope before opting in. Do not copy secrets. Preserve CI as the
  authority for protected deployments.
- Distinguish missing, forbidden, unavailable and pending resources. A missing Grafana
  mapping may collapse its widget. An inaccessible required quality gate stays unresolved.
- Explore authenticated Jira/GitHub, Maven, Postman, Mend, SonarQube, Grafana,
  conditional branches, template sharing and optional local text generation after
  validating demand. External model use requires a separate data-sharing choice.

## Validation plan

Ask five developers to bring a real task spanning two disposable clones. Observe
time to first prepared workspace, wrong-repo corrections, failed resumptions and
whether they return without prompting in week two. Aim for four successful first
runs within five minutes and zero overwritten changes. Collect feedback directly,
without background analytics. Compare time spent recording context plus time to
the first correct action after an interruption with each person's usual process.
Record missed repos and incorrect branches. All targets are provisional.
