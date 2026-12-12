# Git workflow

Every Git mutation requires user authorization. A commit request includes
staging the accepted change. Branch operations, push, pull request, merge,
release and visibility changes each need their own authorization. The
coordinator may act directly or assign a specific operation to `git_steward`.
Keep writers idle during Git mutations.

## Review the scope

Inspect `git status --short`, `git diff`, `git diff --cached` and relevant
new files. Identify the branch, HEAD, intended paths and exact changes,
including deletions and both sides of renames. Keep unrelated work intact.

Existing edits may be the intended change. When the user includes them,
review and validate the supplied content as it stands. Distinguish staged
and unstaged hunks even within one file. If ownership or scope is unclear,
stop before mutating Git.

A stable base and the reviewed diff, including new file contents, normally
suffice. Retain exact file or blob hashes for immutable inputs, binary
artifacts or handoffs that need them. Recheck the base and reviewed content
before staging and committing. If the candidate changed, preserve the index
and reassess it. Later unstaged edits can coexist with a verified index. If
they affect checks, validate the staged version in isolation before committing.

## Authorized operations

- **Stage.** Stage only reviewed literal paths or explicitly selected hunks.
  Preserve unrelated staged work. If it prevents the requested index state,
  stop before staging. Inspect the resulting diff, names, modes, privacy
  and whitespace for the authorized changes. Stop here for staging-only requests.
- **Commit.** Reuse a reviewed index if it still matches. Inspect the full
  staged diff, including names, modes, privacy and `git diff --cached --check`.
  Commit only the exact authorized, validated change. If the index includes
  unrelated work, stop without unstaging it. Use an imperative message and
  verify HEAD and status.
  Only the coordinator may perform an explicitly requested amend.
- **Branches.** Use a clean checkout for creation, switching and separately
  authorized fast-forward updates to `main`. Verify the result before branching.
- **Push or pull request.** Verify the target, branch, commit and applicable
  [acceptance](agentic-change-review.md#acceptance-record). For a PR confirm
  the base and draft state, describe checks and limitations, and return the URL.

Never bypass hooks, signatures or protections. Report the outcome and any
remaining local changes.
