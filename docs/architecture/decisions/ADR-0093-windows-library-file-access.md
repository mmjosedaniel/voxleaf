# ADR-0093 — Reopen one selected EPUB on Windows

## Status

Accepted for [EXP-0033](../../plans/completed/EXP-0033-local-book-library.md).
Extends [ADR-0009](ADR-0009-capability-free-local-file-ingress.md) and
[ADR-0092](ADR-0092-local-book-library.md) for Windows library access.

## Context

Readers want to reopen a saved book in one click after restarting the app.
A WebView file input gives the application a File for the current selection.
In an isolated WebView2 159 profile, a file handle obtained through a
synthetic drop and stored in IndexedDB changed from granted to prompt on
restart. Reading it failed without a new grant. A browser handle alone
cannot guarantee this workflow. A general filesystem plugin would allow
more authority than opening one selected book requires.

## Decision

Use the existing Windows bindings and a system picker for one local EPUB.
Protect its location with Windows Data Protection for the current user,
with a version and a VoxLeaf-specific purpose. The only native operations
are choosing a file, reading a previously issued reference and cancelling
a read. Never accept a path from web content or expose an unprotected
location. Limit access to a regular local EPUB and check the path on each
read. Reject network, device, linked and oversized inputs. Keep the 100 MiB
limit, stale intent protection and existing EPUB validation. Return bounded
bytes or fixed failures. Keep the browser file input for the preview.

Keep an optional opaque reference with its existing catalog row. A legacy
row or unusable reference remains locatable. A successful open of the same
identity can refresh its reference. Removing a saved row forgets the
reference. The existing explicit [Windows removal](../../user/windows-release.md#uninstall)
covers the store. No new file store, persistent content cache, directory
access, scan or external service. Never log references or locations.

A location is not a book identity. Compare the opened content with the
selected entry before restoring position or starting a reader session.
If it differs, show both sets of metadata. Only explicit confirmation
may activate that candidate under its own identity and position. Cancellation
or failed location preserves the original entry. Never assume deletion
from a failed read.

## Consequences

Access follows the Windows user and local profile. The reference is
sensitive data. Protecting it does not isolate a user from other programs
running as that same user. A lost key, a moved file or rejected access
can require selection again. The library cannot recover a deleted EPUB.
Titles and authors remain visible to people sharing the profile.
