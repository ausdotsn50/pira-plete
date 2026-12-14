# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues in `ausdotsn50/pira-plete`. Use the `gh` CLI for all operations.

## This repo

- Issues also carry `type: …`, `area: …` and `priority: …` labels. Pick from the labels that exist (`gh label list`). Do not make new ones.
- Issues sit on a GitHub Project board. People move its Status column by hand. Never change the board status of an issue.

## Conventions

- Create an issue: `gh issue create --title "..." --body "..."`. For a body with several lines, use a heredoc.
- Read an issue: `gh issue view <number> --json number,title,body,labels,comments`.
- List issues: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'`. Add `--label` and `--state` filters as needed.
- Make an issue a sub-issue of a parent: `gh issue create --parent <parent> ...`, or later `gh issue edit <parent> --add-sub-issue <child>`. If sub-issues are not available, put `Part of #<parent>` at the top of the child body.
- Blocking: use the native issue dependencies of GitHub, which show in the GitHub UI. Add an edge with `gh issue create --blocked-by <n>,<n> ...` or `gh issue edit <child> --add-blocked-by <blocker>`. If dependencies are not available, put a `Blocked by: #<n>, #<n>` line at the top of the child body. When every blocker is closed, the ticket is unblocked.
- Count open blockers: `gh api repos/<owner>/<repo>/issues/<n> --jq .issue_dependencies_summary.blocked_by`. A result of 0 means that work can start. `gh issue view <n> --json blockedBy` also lists closed blockers, so filter it: `--jq '[.blockedBy.nodes[] | select(.state == "OPEN")] | length'`.
- Comment on an issue: `gh issue comment <number> --body "..."`.
- Add or remove labels: `gh issue edit <number> --add-label "..."` or `--remove-label "..."`.
- Close an issue: post the explanation with `gh issue comment <number> --body "..."`, then run `gh issue close <number>`. On an issue that is already closed, `gh issue close --comment` drops the comment and still exits 0.

Inside the clone, `gh` finds the repo from `git remote -v`.

File issues only in this repo. Never file issues in `mattpocock/skills`, the source of the skills. Before the first `gh issue create` of a session, run `gh repo view --json nameWithOwner` and make sure that it prints `ausdotsn50/pira-plete`.

## Pull requests as a triage surface

PRs as a request surface: no. If this repo starts to treat outside PRs as feature requests, set this to `yes`. `/triage` reads this flag.

If the flag is `yes`, PRs go through the same labels and states as issues, with the `gh pr` commands:

- Read a PR: `gh pr view <number>`, then `gh pr view <number> --comments` for the comments, and `gh pr diff <number>` for the diff.
- List outside PRs for triage: `gh api --paginate 'repos/{owner}/{repo}/pulls?state=open' --jq '.[] | select(.author_association | IN("OWNER","MEMBER","COLLABORATOR") | not) | {number, title, author: .user.login, author_association, labels: [.labels[].name]}'`.
- Comment, label or close: `gh pr comment`, `gh pr edit --add-label` or `--remove-label`, `gh pr close`.

Issues and PRs share one number space on GitHub, so a bare `#42` can be either. Try `gh pr view 42` first, then `gh issue view 42`.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Read it as in "Read an issue" above.

## Wayfinding operations

`/wayfinder` uses these. The map is one issue, and its tickets are child issues.

- Map: one issue with the label `wayfinder:map`. Its body holds the Notes, the Decisions so far and the fog. Create it with `gh issue create --label wayfinder:map`.
- Child ticket: an issue linked to the map as a sub-issue (see "Make an issue a sub-issue of a parent"). Its label is `wayfinder:<type>`, where the type is `research`, `prototype`, `grilling` or `task`. A claimed ticket is assigned to the person who drives the map.
- Blocking: see "Blocking" under Conventions.
- Frontier query: list the open sub-issues of the map that have no assignee and no open blocker, in map order. The first one wins. `gh api --paginate repos/{owner}/{repo}/issues/<map>/sub_issues --jq '.[] | select(.state == "open" and (.assignees | length) == 0 and .issue_dependencies_summary.blocked_by == 0) | "#\(.number) \(.title)"'`.
- Claim: run `gh issue edit <n> --add-assignee @me` as the first write of the session.
- Resolve: run `gh issue comment <n> --body "<answer>"`, then `gh issue close <n>`. Then add a gist and a link under the `## Decisions so far` heading of the map.
