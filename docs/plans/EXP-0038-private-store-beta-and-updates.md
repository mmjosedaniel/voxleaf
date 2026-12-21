# ExecPlan EXP-0038 — Verify a private Store beta and automatic updates

**Open.** Start with the accepted MSIX from EXP-0036 and the approved
materials from EXP-0037 in the [release sequence](../README.md#execution-plans).
The goal is an observed Microsoft Store installation and update for a
private audience. Public release is a separate decision.

## 1. Qualify the candidate

- [ ] Review the plan, record the candidate SHA, versions, architecture,
  manifest identity and artifact hashes. Match [full CI results](../development/testing.md#request-a-full-run)
  and the [release audit and distribution checks](../development/release-security-and-distribution.md#minimum-distributable-mvp)
  to that revision. Reuse current evidence. Run only missing required checks.
- [ ] Inspect the final package, capabilities, notices and submission data.
  Run the applicable Windows App Certification Kit checks and record any
  unresolved failure separately from the Store certification decision.
- [ ] On clean Windows x64 as a standard user without developer tools, check
  launch, keyboard access and Narrator, EPUB 2 and 3 navigation, offline
  reading and both bundled voices, Stop, reopen and recovery. Check data
  retention, cleanup and error handling on the final package.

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

## 3. Certify a private release

- [ ] Obtain explicit authorization for Partner Center changes, submission,
  distribution and invitations within an agreed scope. Confirm the product
  supports a [private audience](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/visibility-options)
  before first publication. Check there is no automatic switch to public.
  Keep tester identities, credentials and private URLs outside the repository.
- [ ] Submit version N only when authorized. Record certification outcome,
  address findings and requalify changes. On approval, verify an invited
  account can install the production-identity package and an account outside
  the group cannot acquire it. Use approved test accounts only.
- [ ] Confirm installed identity, Store signature and displayed version.
  Repeat the essential clean-profile and disconnected journeys for the
  Store-delivered build. Retain anonymized results, including limitations.

## 4. Demonstrate a real update

- [ ] Prepare N+1 with the same identity, a higher version and an observable
  change. Repeat release checks and authorized private certification. Keep
  one installation on N with a synthetic library, preferences, reading
  position and distinct listening progress.
- [ ] Observe automatic N to N+1 delivery with updates enabled and the app
  closed. Check manual Store discovery on a separate baseline. Record which
  action installed each version. A local upgrade, a listing change or a manual
  update alone cannot establish automatic delivery.
- [ ] Check that a disconnected device still reads and narrates on N and
  can update after reconnection. Observe an update offered during playback,
  then close normally. Verify no lost progress, working protected file
  references, both voices and the next offline launch on N+1. Exercise a
  safe failed-update recovery in an isolated test environment.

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
  Record certification, separate delivery results, beta findings and a
  recommendation. Update user and release guidance. [Close](../../.agents/PLANS.md)
  only after real private-channel evidence. Keep missing permissions or
  observations open. Changing product status or going public needs approval.

## Execution record

Pending. This plan grants no permission to submit, publish or contact testers.
