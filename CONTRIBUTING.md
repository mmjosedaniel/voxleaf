# Contributing to VoxLeaf

For a possible vulnerability, follow the [private reporting procedure](SECURITY.md#reporting-a-vulnerability).
For agent-assisted work, start with [AGENTS.md](AGENTS.md).

## Reproduce the problem

1. Choose the [browser preview](docs/portfolio/try-voxleaf.md#run-the-reader-locally-and-generate-the-sample)
   for reading or the [Windows desktop app](docs/development/setup.md#run-the-reader-from-source)
   for local speech. Both can open the same bilingual sample.
2. Describe what you did, what happened and what you expected. Identify
   the platform and version. Use original or clearly redistributable fixtures.
3. Check the relevant [requirements](docs/product/mvp.md) and
   [decisions](docs/architecture/decisions/README.md). Describe what should
   keep working after the change.

## Prepare a change

- Keep a focused branch and a reviewable diff. Include regression coverage
  for fixes.
- For a shipped [dependency](docs/development/dependencies.md), explain the
  purpose and alternatives, update the lockfiles and run the applicable audit.
- When ownership, trust, data flow or deployment changes, check the
  [affected boundaries](docs/architecture/system-diagram.md#component-and-trust-boundary-map).
- Run the [relevant checks](docs/development/testing.md). In the
  [pull request](.github/pull_request_template.md), state what you verified
  and any platform or test limitations.

Keep private paths, book contents, audio, weights, raw diagnostics and
credentials out of commits and issues. Follow the [evidence guidance](docs/development/evidence-retention.md).
