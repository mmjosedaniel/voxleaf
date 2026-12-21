# ExecPlan EXP-0038 — Verify a private Store beta and automatic updates

**Open.** Verify installation, offline reading and narration, and a real
automatic update in a private Microsoft Store beta. Public release is a
separate decision.

[EXP-0036](completed/EXP-0036-windows-versioning-and-msix.md#scope-decision-and-closure)
verified unsigned builds with a local test identity. Build the Store
candidate with the approved identity and materials from
[EXP-0037](EXP-0037-store-privacy-and-listing.md). Here N and N+1 denote
two successive private Store releases. The scratch packages from EXP-0036
cannot demonstrate Store delivery.

## 1. Qualify the candidate

- [ ] Review the plan, record the candidate SHA, versions, architecture,
  manifest identity and artifact hashes. Match [full CI results](../development/testing.md#request-a-full-run)
  and the [release audit and distribution checks](../development/release-security-and-distribution.md#minimum-distributable-mvp)
  to that revision. Reuse current evidence. Run only missing required checks.
- [ ] Check the Store identity and WebView2 prerequisites. Inspect the
  final package, capabilities, notices and submission data.
  Run the applicable Windows App Certification Kit checks and record any
  unresolved failure separately from the Store certification decision.
- [ ] Use a fresh, authorized standard-user profile on Windows x64 with
  no prior VoxLeaf Store data. Prepare WebView2, audio output and
  [synthetic books](../development/testing.md#synthetic-epubs-and-package-boundaries).
  Use one Store installation for the checks below. No separate local upgrade
  or virtual machine is required. Keep personal data and other profiles intact.

## 2. Define the update experience

- [ ] Use Microsoft Store as the only update provider for the MSIX.
  Keep About accurate, including which version is installed. Explain where
  users check for updates in the Store. If useful, link to
  [Downloads and updates](https://learn.microsoft.com/en-us/windows/apps/develop/launch/launch-store-app)
  with a fallback when Store access is unavailable.
- [ ] Respect Windows, Store and administrator settings. Avoid app-managed
  polling, GitHub downloads, Tauri updater artifacts, duplicate preferences,
  forced restarts and promises about update timing. Keep launch and playback
  independent of network access. Document manual NSIS replacement separately.

## 3. Certify and install the private release

- [ ] Obtain explicit authorization for Partner Center changes, submission,
  distribution and invitations within an agreed scope. Confirm the product
  supports a [private audience](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/visibility-options)
  before first publication. Check there is no automatic switch to public.
  Keep tester identities, credentials and private URLs outside the repository.
- [ ] Submit version N only when authorized. Record certification outcome,
  address findings and requalify changes. On approval, verify an invited
  account can install the production-identity package and an account outside
  the group cannot acquire it. Use approved test accounts only.
- [ ] Confirm the installed package identity, Store signature and version
  of N. With the test device offline before first launch, open VoxLeaf and
  check About, keyboard access, Narrator and EPUB 2 and 3 navigation.
  Listen to a passage with each bundled Piper voice. Verify that launch
  and both voices work independently of developer tools, a source checkout
  or system Python. Check Stop and confirm the bundled Python process exits
  when VoxLeaf closes.
- [ ] Save a library entry, change a setting and leave distinct reading
  and listening positions. Reopen the book offline from the library. Record
  the expected state privately for comparison after the update. Verify
  that any existing standalone profile remains separate.

## 4. Demonstrate a real update

- [ ] Prepare N+1 with the same package family, a higher version and an
  observable change. Repeat the required release checks and obtain approval
  for private submission and distribution of N+1.
- [ ] Reconnect the test device with VoxLeaf closed and Store updates
  enabled. Observe automatic delivery. Record the installed versions,
  identity and delivery method. If only a manual update is observed, leave
  automatic delivery open.
- [ ] Start N+1 offline. Confirm the version in About, saved settings,
  [library and one-click reopening](../architecture/decisions/ADR-0093-windows-library-file-access.md)
  and [separate reading and listening positions](../architecture/decisions/ADR-0011-bounded-web-storage-reader-state.md).
  Resume narration at the expected passage, check both voices and close
  normally. Record outcomes without personal identifiers or book contents.

## 5. Evaluate the beta and recovery path

- [ ] Start with a small approved cohort. Collect only consented, minimal
  feedback on setup, accessibility, narration and updates. Keep books,
  audio and personal data out of reports. Stop expansion for data loss,
  privacy failures, broken launch, blocked updates or unusable narration.
- [ ] Document how to pause distribution, support affected readers and
  deliver a corrected higher version. [Gradual rollout](https://learn.microsoft.com/en-us/windows/apps/publish/gradual-package-rollout)
  applies to eligible updates. Halting it leaves existing upgrades installed.
- [ ] Review the stable candidate against the original regression baseline
  and [independent review requirements](../development/agentic-change-review.md).
  Record certification, first installation, playback, update and retention
  results, beta findings and a recommendation. Update user and release
  guidance. [Close](../../.agents/PLANS.md)
  only after real private-channel evidence. Keep missing permissions or
  observations open. Changing product status or going public needs approval.

## Execution record

Pending. No Store installation or automatic update has been demonstrated.
This plan grants no permission to submit, publish or contact testers.

Use the actual Store journey for acceptance. Investigate observed failures.
Deliberate package corruption, simulated update failures, Windows repair
and reset exercises and a repeat of the NSIS lifecycle are outside this plan.
