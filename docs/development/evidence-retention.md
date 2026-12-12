# Evidence retention

<!-- Privacy redaction. Repository account links are recorded as their original reference IDs. -->

Keep one record per result. The task or plan owns decisions. The independent
report owns its verdict, exact reviewed identities, commands, environment,
results and limits. Distinguish a failed baseline from a successful repair.
Use the [compact closeout](agentic-change-review.md#compact-closeout) and
reference unchanged evidence by verified identity.

Keep issued reports immutable and retrievable by every required reviewer.
For a standalone fix, the original report can stay in the task record or
private evidence location when the required recipients can retrieve it.
No additional Git document is needed. For shared acceptance, preserve the
portable report and its inputs. Never substitute a summary for evidence
needed for handoff or reuse. Consult history for a specific claim.

Public summaries must omit conversation excerpts, personal availability or
network ownership, private account identifiers, and local-data inventory values or
digests. Record restoration outcomes and receipt IDs publicly; retain the
underlying host-specific evidence privately. Source and distributable-artifact
identities remain public when needed to reproduce or verify the result.
An explicitly authorized privacy redaction may remove personal details from
a completed plan without changing its technical requirements or historical
outcomes. Mark the redaction, preserve the original locally, and do not link
readers to the unredacted version as an evidence shortcut. A new commit does
not remove information from earlier Git history.

## Temporary output

Prefer the command result over redirecting every run to a file. Keep needed
captures under ignored `tmp/evidence/<run>/` or in CI artifacts. Use a unique
path per attempt. Never disguise raw output by changing extensions.

- After verification, discard owned routine success logs, empty output,
  duplicate inventories and temporary helpers once no reader needs them.
  No archive, deletion report or scheduled cleanup is required.
- Keep failed diagnostics through investigation and verification of the fix.
  Retain failed receipts and required proof of the failure and correction.
  Once resolved, surplus raw copies follow the same disposal rule.
- Protect active or unknown files, original reports, proof required for reuse,
  release, security, benchmarks, hardware, recovery and historical references.
  When in doubt, keep the file. Never clean a shared directory wholesale.

Apply routine disposal to new runs. For legacy captures or protected
material require explicit scope and verified recovery. For tracked history,
verify the original commit and blob, preserve live references and leave
completed plans intact. For legacy or protected local captures, verify a
private byte-preserving archive, SHA-256, entry manifest and recovery
location before removal.

CI artifact uploads must state an explicit `retention-days` value and the
summary must record that expiry. Expired CI artifacts and local archives are
not permanent public references. This policy does not add artifact uploads or
change existing workflow YAML.

## Repository guard

`pnpm check:evidence` reads the entire NUL-delimited Git index, including ignored
files added with `git add -f`. Under `docs/plans/evidence/`, it permits only
Markdown and these four reviewed, curated identity records:

- `native-rust-test-layout/initial-inventory.json.txt`
- `linux-rust-test-repair/review-input.json.txt`
- `chatterbox-security-refresh/review-identities-01.txt`
- `chatterbox-security-refresh/integration-review-identities-01.txt`

These exceptions identify bounded review inputs; they do not authorize new raw
bundles. Fixture JSON elsewhere in the repository is outside this rule.
The scoped `.gitignore` rules discourage new raw captures; the guard catches
forced additions. `pnpm test:evidence` exercises the guard in isolated temporary
Git repositories. Both commands start `check` and `check:portable`, so existing
CI jobs run them without a workflow edit.

Before staging an authorized cleanup, the guard excludes an exact raw path
reported as deleted relative to HEAD only if its index entry still matches the
HEAD file's mode and blob. Staged additions and modifications remain rejected
when the worktree copy is removed. Git execution and index read failures stop
the check.

The same guard checks all tracked and non-ignored untracked Markdown (`.md`,
case-insensitive) for literal Windows, macOS and Linux home-directory paths.
It reads current worktree text and separately inspects staged additions and
modifications, so a local edit or deletion cannot hide private bytes already
staged. Existing HEAD files can be anonymized or deleted before staging.
Errors identify only repository-relative files, line numbers and the worktree
or staged source; they do not echo the matching personal text. Unreadable files
and Git failures stop the check. Ignored local originals remain outside its
scope unless forced into the index.

Use `<repo-root>`, `<user>`, `%USERPROFILE%` or `$HOME` instead of literal personal
paths. Only the exact historical sentence documenting the synthetic privacy
canary in `M006-001-local-tts-profile-blocker-resolution.md` is exempt; the rest
of that file is checked. Synthetic source/test fixtures are outside this
Markdown check. This is a targeted path guard, not an exhaustive secret scanner,
and it does not inspect or rewrite prior commits.

## PR #229 archive

The three new collections were archived at source commit
`5401f899e3ffabfc8f3e79873bc0b5fa45b11155`: 276 files, 5,416,967 bytes.
The cleanup retains 50 Markdown records and two identity manifests, retiring
224 raw captures. All 47 immutable Markdown receipts, both manifests, 60 older
evidence files and the two original completed plans retain their bytes.

Local recovery location:
`Documents/Codex/artifacts/voxleaf/pr-229-evidence-5401f899/original-evidence.zip`.
SHA-256: `80f9b59a9d38730f1046b01a5dac3cb5e8f3f0a599807759242a51a95ecc30fc`.
The adjacent `manifest.json` records original repository paths, sizes and hashes.
Extract selected entries to ignored scratch, verify them against the manifest,
and avoid overwriting unrelated work. This archive is local only.

Reviewers with repository access can use the original commit's
native layout collection (commit `5401f899e3ffabfc8f3e79873bc0b5fa45b11155` at `docs/plans/evidence/native-rust-test-layout`),
failed Linux comparison (commit `5401f899e3ffabfc8f3e79873bc0b5fa45b11155` at `docs/plans/evidence/linux-rust-test-comparison`),
and Linux repair collection (commit `5401f899e3ffabfc8f3e79873bc0b5fa45b11155` at `docs/plans/evidence/linux-rust-test-repair`).
The retained indexes distinguish these historical captures from current files;
local paths in unchanged reports remain historical execution provenance.
