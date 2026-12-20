# ADR-0092 — Keep a local catalog of opened books

## Status

Accepted for the desktop reader and browser preview.

## Context

A reader should be able to browse previously opened titles after restarting
VoxLeaf. The [checkpoint repository](ADR-0011-bounded-web-storage-reader-state.md)
stores up to 128 positions by exact book identity in recency order. Those
records contain no titles, authors or access to files. Using them as a catalog
would also remove older books whenever their checkpoints expired.

## Decision

The [desktop catalog](../../../apps/desktop/src/persistence/book-library.ts)
owns a separate IndexedDB database, `voxleaf.library`, version 1, with a
single `books` store keyed by `id`. A readable publication supplies its
existing exact-byte content ID, title and joined author names. Each display
field is limited to 1,024 Unicode code points. Replace control characters
with spaces in the display fields only. These values can reveal
reading history to anyone using the same profile. Keep them out of logs and
diagnostics. The catalog holds no file handles, paths, EPUB bytes, prose,
images, generated audio or playback state.

The [application hook](../../../apps/desktop/src/persistence/use-book-library.ts)
orders startup, admission and removal. Keep up to 4,096 entries per profile
to bound the local sort. Check capacity and existing keys in the same write
transaction. Confirm changes after commit. Keep existing books at capacity
and let the reader remove an entry before adding another. Ignore malformed
records. Opening an unsupported later database version fails without
downgrading or clearing it.

Storage is best effort. A failed save can leave a temporary entry within
the same limit. Committed entries take priority over temporary ones. An
aborted removal of a known stored book keeps the entry and permits retry.
Attempt to remove even a temporary entry from the catalog in case a failed
startup read hid an existing record. If storage remains unavailable, explain
that the temporary entry was removed for this session only. Report trouble
without exposing raw errors. Leave file selection available. Other windows
see a snapshot until they reload or reconcile after a storage error.

After a storage failure, perform at most one reconciliation read per
subsequent successful operation. Merge confirmed records with pending
temporary entries and respect session-only removals. A write alone cannot
prove that startup loaded the whole list. Clear the availability warning
after a successful read accounts for pending entries. If a saved row
displaces a temporary one at capacity, retain only the pending identity
within the session limit. Do not retry writes or deletions automatically.

The [library view](../../../apps/desktop/src/BookLibrary.tsx) orders titles
with the interface locale and numeric collation, then authors, then content
ID. Page after sorting so the result is stable across page boundaries.
Identical files share one entry even after a rename. Number indistinguishable
editions without exposing their identifiers.

**Library** closes the book, drains admitted position writes and uses
the same narration containment as replacement. **Locate EPUB** reuses the
mounted file input. The [lifecycle](../../../apps/desktop/src/publication/reader-lifecycle.ts)
checks the selected identity before publication. Reject a mismatch and
close the candidate. Use **Open a book** for a different edition. A move
or rename leaves identical content eligible for the same checkpoint.
Cancellation and failed reads preserve the listing and checkpoint. The
catalog cannot detect file deletion. Never search for the file or infer
that the reader wants to discard a listing.

### Windows retention

Extend the [uninstall choice](ADR-0047-separate-chatterbox-uninstall-retention.md)
to include the title and author history. Preserve both stores by default,
on repair and during update. The confirmation page takes precedence over
the switch. Only the explicit removal switch applies in silent or passive
mode. Explicit removal covers `Local Storage` and
`IndexedDB\http_tauri.localhost_0.indexeddb.leveldb` under the app's
`EBWebView\Default` profile. The second path is the observed store for
the packaged origin `http://tauri.localhost`. It covers that origin's
IndexedDB databases. The catalog stores bounded strings and uses no blobs.
Recheck the scope if the origin, storage layout or stored data changes.

The [NSIS hooks](../../../apps/desktop/src-tauri/windows/nsis-hooks.nsh)
validate ancestors and reject linked trees. Verify absence separately for
each target. Leave other origins' IndexedDB directories, other profiles
and EPUBs alone. Report incomplete cleanup so the reader can retry.
Removal across directories is not atomic. See the
[Windows instructions](../../user/windows-release.md#uninstall).

## Consequences and alternatives

The library starts empty for previous users. Opening an older book adds it
and can restore its [existing checkpoint](ADR-0071-reader-checkpoint-and-image-lifetime.md).
Removing an entry leaves the original file and progress alone. Profiles
are local to each app origin and can be cleared by the host.

A separate asynchronous store permits a larger, independently bounded
collection without rewriting the position envelope. Caching copies or
persistent file access would retain more private data and require new
policies for consent, removal and unavailable files. A title or filename
alone cannot establish which edition owns a saved passage.

See the [reader guide](../../product/reader-settings-and-playback-controls.md#library).
