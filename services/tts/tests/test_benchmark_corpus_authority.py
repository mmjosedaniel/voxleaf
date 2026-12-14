"""Guard private TTS outputs independently of any trial validator."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Final, NoReturn

REPOSITORY_ROOT: Final = Path(__file__).resolve().parents[3]
CORPUS_PATH: Final = REPOSITORY_ROOT / "benchmarks" / "tts" / "corpus-v1.json"
BENCHMARK_ROOT: Final = REPOSITORY_ROOT / "benchmarks" / "tts"
FORBIDDEN_TRACKED_SUFFIXES: Final = frozenset(
    {
        ".azw",
        ".azw3",
        ".ckpt",
        ".epub",
        ".flac",
        ".gguf",
        ".m4a",
        ".mobi",
        ".mp3",
        ".onnx",
        ".pcm",
        ".pdf",
        ".pt",
        ".pth",
        ".safetensors",
        ".wav",
    }
)
PRIVATE_PATH_MARKERS: Final = (
    "c:\\users\\",
    "/users/",
    "/home/",
    "file://",
)


RAW_ROOTS = ("benchmarks/results/raw/", "benchmarks/tts/raw/")
PRIVATE_RESULT_FIELDS = {
    "sourceText",
    "narrationText",
    "text",
    "privacyCanary",
    "generatedAudio",
    "waveform",
    "waveformBytes",
    "modelPath",
    "userPath",
    "commandLine",
    "environment",
    "environmentValue",
    "exception",
    "exceptionMessage",
    "scorecard",
    "randomizationKey",
    "evaluatorIdentity",
    "privateIdentity",
}


def fail(code: str, case_id: str = "corpus") -> NoReturn:
    """Raise only a fixed code and stable case identifier."""
    raise AssertionError(f"tts-corpus-authority:{code}:{case_id}") from None


def test_raw_results_are_ignored_and_tracked_benchmark_artifacts_are_content_safe() -> None:
    for root in RAW_ROOTS:
        ignored = subprocess.run(
            ["git", "check-ignore", "--quiet", root + "authority-test/session.json"],
            cwd=REPOSITORY_ROOT,
            check=False,
        )
        if ignored.returncode != 0:
            fail("raw-results-not-ignored")

    tracked = subprocess.run(
        ["git", "ls-files", "-z", "benchmarks", "services/tts/benchmarks"],
        cwd=REPOSITORY_ROOT,
        check=True,
        capture_output=True,
    ).stdout.decode("utf-8", errors="strict")
    tracked_paths = tuple(path for path in tracked.split("\0") if path)
    if any(Path(path).suffix.lower() in FORBIDDEN_TRACKED_SUFFIXES for path in tracked_paths):
        fail("forbidden-tracked-artifact")
    if any(path.startswith(RAW_ROOTS) for path in tracked_paths):
        fail("tracked-raw-result")

    # v4, v6 and v7 share synthetic passages. Keep the original v1 exclusion
    # across every other file, and screen all four corpora outside those inputs.
    sensitive: dict[Path, list[str]] = {}
    for version in (1, 4, 6, 7):
        path = BENCHMARK_ROOT / f"corpus-v{version}.json"
        try:
            corpus = json.loads(path.read_bytes())
        except OSError:
            fail("unreadable-artifact", path.name)
        except (ValueError, RecursionError):
            fail("invalid-json", path.name)
        cases = corpus["units" if version == 4 else "cases"]
        fields = (
            ("sourceText", "narrationText", "privacyCanary")
            if version == 4
            else ("text", "privacyCanary")
        )
        sensitive[path] = [case[field].casefold() for case in cases for field in fields]

    # Unlike the fixed corpus names above, discovered filenames can contain private text.
    for path in BENCHMARK_ROOT.rglob("*"):
        try:
            if not path.is_file() or "raw" in path.parts:
                continue
            result = (
                "result" in path.name and path.parent == BENCHMARK_ROOT and path.suffix == ".json"
            )
            content = path.read_text(encoding="utf-8")
            pending = [json.loads(content)] if result else []
        except OSError:
            fail("unreadable-artifact")
        except (ValueError, RecursionError):
            fail("invalid-json")
        if result:
            # Scan decoded keys and values so JSON escapes cannot conceal a path or canary.
            while pending:
                item = pending.pop()
                if isinstance(item, dict):
                    if PRIVATE_RESULT_FIELDS.intersection(item) or (
                        "source" in item and path.name != "cpu-fallback-result-v6.json"
                    ):
                        fail("private-result-field")
                    pending.extend(item.keys())
                    pending.extend(item.values())
                elif isinstance(item, list):
                    pending.extend(item)
                elif isinstance(item, str):
                    content += "\n" + item
        folded = content.casefold()
        if any(
            value in folded
            for source, values in sensitive.items()
            if path != source and (source == CORPUS_PATH or path not in sensitive)
            for value in values
        ):
            fail("sensitive-summary-content")
        if any(marker in folded for marker in PRIVATE_PATH_MARKERS):
            fail("private-path")
