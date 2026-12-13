"""Process and GPU ownership checks for native service handoff."""

from __future__ import annotations

import ctypes
from unittest.mock import Mock

import pytest

from benchmarks.memory import (
    CpuOnlyVramSampler,
    WindowsGpuProcessMemorySampler,
    WindowsProcessResourceSampler,
    _load_windows_dll,
)


@pytest.mark.parametrize("failure", ["open", "read"])
def test_vca03_failed_windows_inspection_cannot_be_zero(
    failure: str,
) -> None:
    sampler = object.__new__(WindowsProcessResourceSampler)
    kernel = Mock()
    kernel.OpenProcess.return_value = 0 if failure == "open" else 123
    kernel.WaitForSingleObject.return_value = 258  # live, not signalled
    api = Mock()
    api.GetProcessMemoryInfo.return_value = 0
    sampler._kernel32 = kernel
    sampler._psapi = api
    with pytest.raises(RuntimeError, match="ram-unavailable"):
        sampler.process_working_set_bytes(42)
    assert kernel.CloseHandle.call_count == (0 if failure == "open" else 1)


def test_vca03_live_inspection_failure_reaches_sampling_failure(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sampler = object.__new__(WindowsProcessResourceSampler)
    kernel = Mock()
    kernel.OpenProcess.return_value = 0
    sampler._kernel32 = kernel
    sampler._vram_sampler = CpuOnlyVramSampler()
    children: dict[int, int] = {}
    monkeypatch.setattr(sampler, "_parent_by_pid", lambda: children)
    assert sampler.sample(123).process_tree_ram_bytes == 0
    children[456] = 123
    with pytest.raises(RuntimeError, match="ram-unavailable"):
        sampler.sample(123)


def test_vca03_proven_exited_process_is_zero_and_closes_handle() -> None:
    sampler = object.__new__(WindowsProcessResourceSampler)
    kernel = Mock()
    kernel.OpenProcess.return_value = 123
    kernel.WaitForSingleObject.return_value = 0
    api = Mock()
    api.GetProcessMemoryInfo.return_value = 0
    sampler._kernel32 = kernel
    sampler._psapi = api
    assert sampler.process_working_set_bytes(42) == 0
    kernel.CloseHandle.assert_called_once_with(123)


def test_windows_dll_loader_fails_closed_when_unavailable(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delattr(ctypes, "WinDLL", raising=False)
    with pytest.raises(
        RuntimeError,
        match=r"^tts-benchmark-memory:windows-required$",
    ):
        _load_windows_dll("pdh")


def test_process_tree_ids_includes_owner_and_transitive_descendants(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sampler = object.__new__(WindowsProcessResourceSampler)
    monkeypatch.setattr(
        sampler,
        "_parent_by_pid",
        lambda: {10: 1, 11: 10, 12: 11, 13: 1, 14: 12},
    )
    assert sampler.process_tree_ids(10) == frozenset((10, 11, 12, 14))


def test_maf09_wddm_counter_aggregation_sums_valid_and_new_adapter_data() -> None:
    assert WindowsGpuProcessMemorySampler._aggregate(
        (
            ("pid_123_luid_0x1_0x2_phys_0", 0, 100),
            ("pid_123_luid_0x1_0x3_phys_1", 0, 200),
            ("pid_456_luid_0x1_0x2_phys_0", 0, 400),
            ("pid_private_luid_0x1_0x2_phys_0", 0, 999),
            ("pid_123_luid_0x1_0x2_phys_0", 1, 999),
            ("pid_123_luid_0x1_0x2_phys_0", 2, 999),
            ("pid_123_luid_0x1_0x2_phys_0", 1, -1),
        )
    ) == {123: 1299, 456: 400}


def test_maf09_new_data_reaches_owned_sampling_and_unavailable_stays_unknown(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sampler = object.__new__(WindowsGpuProcessMemorySampler)
    sampler._last_collection_ns = None
    sampler._bytes_by_pid = None
    collect = Mock(
        return_value=sampler._aggregate(
            (
                ("pid_123_luid_0x1_0x2_phys_0", 0, 100),
                ("pid_123_luid_0x1_0x3_phys_1", 1, 200),
                ("pid_456_luid_0x1_0x2_phys_0", 1, 400),
                ("pid_999_luid_0x1_0x2_phys_0", 0, 900),
                ("pid_123_luid_0x1_0x2_phys_0", 2, 999),
            )
        )
    )
    monkeypatch.setattr(sampler, "_collect", collect)
    monkeypatch.setattr("benchmarks.memory.time.perf_counter_ns", lambda: 1)
    assert sampler.sample(frozenset((123, 456, 777))) == (700, 2)
    assert sampler.sample(frozenset((123,))) == (300, 1)
    collect.assert_called_once()
    sampler._last_collection_ns = None
    collect.side_effect = RuntimeError("tts-benchmark-memory:wddm-unavailable")
    assert sampler.sample(frozenset((123,))) == (None, 0)
