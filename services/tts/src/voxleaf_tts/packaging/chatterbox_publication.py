"""Stage and roll back a closed set of Chatterbox publication records."""

from __future__ import annotations

import shutil
import stat
import tempfile
from pathlib import Path
from typing import Literal

from .chatterbox_integrity import ReleaseChatterboxError


def _restore_target(candidate: Path, target: Path, original: Path | None) -> None:
    if original is not None:
        # Keep the independent recovery copy even if this replace raises after moving.
        restore = original.with_name(f"restore-{target.name}")
        shutil.copyfile(original, restore)
        restore.replace(target)
        return
    try:
        candidate.lstat()
    except FileNotFoundError:
        # A same-volume replace consumed our staged file. Only then do we own output.
        target.unlink(missing_ok=True)


def publish_authority(
    destination: Path, payloads: tuple[tuple[str, bytes], ...], *, version: Literal["9"]
) -> None:
    if version != "9":
        raise ReleaseChatterboxError("chatterbox-package-version-invalid")
    stage = Path(tempfile.mkdtemp(prefix=f".authority-v{version}-", dir=destination))
    entries: list[tuple[Path, Path, Path | None]] = []
    attempted: list[tuple[Path, Path, Path | None]] = []
    try:
        for name, payload in payloads:
            candidate = stage / f"candidate-{name}"
            candidate.write_bytes(payload)
            if candidate.read_bytes() != payload:
                raise ReleaseChatterboxError("chatterbox-security-authority-stage-invalid")
            target = destination / name
            original: Path | None = None
            try:
                target_mode = target.lstat().st_mode
            except FileNotFoundError:
                pass
            else:
                if not stat.S_ISREG(target_mode):
                    raise ReleaseChatterboxError("chatterbox-security-authority-target-invalid")
                original = stage / f"original-{name}"
                shutil.copyfile(target, original)
            entries.append((candidate, target, original))

        for entry in entries:
            candidate, target, _original = entry
            attempted.append(entry)
            candidate.replace(target)
    except BaseException as primary:
        failures: list[BaseException] = []
        for candidate, target, original in reversed(attempted):
            try:
                _restore_target(candidate, target, original)
            except BaseException as error:
                failures.append(error)
        if not failures:
            try:
                shutil.rmtree(stage)
            except BaseException as error:
                failures.append(error)
        if failures:
            raise BaseExceptionGroup(
                f"chatterbox-security-authority-recovery:{stage.name}", [primary, *failures]
            ) from None
        raise

    try:
        shutil.rmtree(stage)
    except BaseException as error:
        error.add_note(f"chatterbox-security-authority-committed-stage-cleanup:{stage.name}")
        raise
