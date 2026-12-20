# ADR-0041: Simplify empty and ready reader chrome

## Status

Accepted on 2026-07-31.

[ADR-0092](ADR-0092-local-book-library.md) adds a library at startup and
a way to return to it while keeping the file picker mounted.

## Context

The M010.2 reader-first shell retained too much development and lifecycle
detail in its fixed application bar. With no publication open, a localized
native file input, compatibility summary, Settings action, and manual raster
probe competed with the primary action and could overflow the bounded card.
With a publication open, Open/Replace wording, the native selected-file text,
routine lifecycle status, and an explicit Close EPUB action crowded the same
row.

The manual raster probe was not the authority for EPUB image safety. Packaged
native startup already opens a repository-authored synthetic EPUB, decodes a
real bounded raster through the production path, requires a local object URL,
and verifies release. Deterministic raster policy, source-manager, loader, and
semantic-image suites own the exact limits and failure cases.

## Decision

The [application bar](../../../apps/desktop/src/AppPresentation.tsx) uses
one **Open a book** action in both states. The same transparent native file
input stays mounted to preserve keyboard focus, use the operating system
picker and keep localized filename text out of the bar.

- Without a ready book, the reader shows its identity, the open action,
  privacy information and actionable opening or failure messages. Settings
  and compatibility summaries stay hidden.
- With a ready book, the bar adds Settings. Routine status remains
  available to assistive technology. A new selection invalidates prior
  work before bounded cleanup. Application exit closes publication,
  narration, object URL and persistence resources.

The packaged reader exercises raster loading through actual publication
content. The production interface has no separate synthetic image probe.

This decision refines only the shell-presentation subset of the frozen
reader-settings authority. It does not alter EPUB ingestion, stable locators,
reader state, narration, compatibility decisions, buffering, playback,
persistence, privacy, or process boundaries.

## Consequences

- The empty and ready bars remain bounded at narrow and wide sizes.
- Users see one consistent book-opening verb and no host-localized selected-
  filename placeholder.
- Settings cannot be opened without a ready publication.
- Closing the window or opening another book replaces the removed explicit
  Close EPUB workflow without weakening cleanup ownership.
- Raster safety continues to be validated through the real publication path,
  without exposing a development probe in the portfolio interface.

## Alternatives considered

- **Keep the native file input visible.** Rejected because its label, selected-
  file placeholder, and intrinsic width vary with the operating-system locale
  and caused the reported overflow.
- **Keep Settings and compatibility visible when empty.** Rejected because
  those controls are meaningful only in the reading workflow and displaced
  the primary action.
- **Keep Close EPUB.** Rejected because book replacement and application exit
  already own cleanup, while the extra action crowded the ready bar.
- **Move the raster probe behind another development toggle.** Rejected
  because the packaged production-path proof is stronger and the isolated UI
  adapter had no remaining product or validation responsibility.
