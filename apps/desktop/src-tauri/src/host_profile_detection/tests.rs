use std::collections::BTreeSet;

use serde_json::Value;

use super::*;

#[cfg(windows)]
#[test]
fn ncc_storage_measures_destination_not_executable_volume() {
    let destination = std::env::temp_dir();
    let executable = std::env::current_exe().unwrap();
    assert_ne!(Some(destination.as_path()), executable.parent());
    for available in [gibibytes(30), gibibytes(1)] {
        let measured = windows_probe::WindowsHostProbe {
            destination: Some(&destination),
        }
        .application_volume(|path| {
            if path == destination {
                ProbeValue::Known(available)
            } else {
                ProbeValue::Known(0)
            }
        });
        let mut snapshot = complete_snapshot();
        snapshot.application_volume_available_bytes = measured;
        assert_eq!(
            normalize_snapshot(snapshot)
                .storage
                .application_volume_available_mi_b,
            Quantity::Known {
                value: available / MEBIBYTE_BYTES
            }
        );
    }
}

#[cfg(windows)]
#[test]
fn ncc_storage_uses_existing_destination_ancestor_without_creating_leaf() {
    let ancestor = std::env::temp_dir();
    let destination = ancestor
        .join(format!("voxleaf-ncc-absent-{}", std::process::id()))
        .join("tts");
    assert!(!destination.parent().unwrap().exists());
    let measured = windows_probe::WindowsHostProbe {
        destination: Some(&destination),
    }
    .application_volume(|path| {
        assert_eq!(path, ancestor);
        ProbeValue::Known(gibibytes(30))
    });
    assert_eq!(measured, ProbeValue::Known(gibibytes(30)));
    assert!(!destination.parent().unwrap().exists());
}

#[cfg(windows)]
#[test]
fn ncc_storage_unknown_and_denied_never_fall_back_to_executable() {
    for destination in [None, Some(std::path::Path::new("relative/tts"))] {
        assert_eq!(
            windows_probe::WindowsHostProbe { destination }
                .application_volume(|_| panic!("unexpected fallback")),
            ProbeValue::Unknown
        );
    }
    let file = std::env::current_exe().unwrap();
    assert_eq!(
        windows_probe::WindowsHostProbe {
            destination: Some(&file)
        }
        .application_volume(|_| panic!("not a directory")),
        ProbeValue::Unknown
    );
    for result in [ProbeValue::Unknown, ProbeValue::PermissionDenied] {
        let destination = std::env::temp_dir();
        let measured = windows_probe::WindowsHostProbe {
            destination: Some(&destination),
        }
        .application_volume(|path| {
            assert_eq!(path, destination);
            result.clone()
        });
        let mut snapshot = complete_snapshot();
        snapshot.application_volume_available_bytes = measured;
        let report = normalize_snapshot(snapshot);
        assert_eq!(
            report.storage.application_volume_available_mi_b,
            Quantity::Unknown
        );
        assert_ne!(report.probe_status, ProbeStatus::Complete);
    }
}

fn gibibytes(value: u64) -> u64 {
    value * 1_024 * MEBIBYTE_BYTES
}

fn complete_snapshot() -> NativeHostSnapshot {
    NativeHostSnapshot {
        platform_supported: true,
        platform: PlatformReport {
            operating_system: OperatingSystem::Windows,
            architecture: Architecture::X86_64,
        },
        logical_processor_count: ProbeValue::Known(12),
        memory: ProbeValue::Known(NativeMemory {
            total_bytes: gibibytes(24),
            available_bytes: gibibytes(16),
        }),
        application_volume_available_bytes: ProbeValue::Known(gibibytes(40)),
    }
}

fn collect_keys(value: &Value, keys: &mut BTreeSet<String>) {
    match value {
        Value::Array(values) => {
            for value in values {
                collect_keys(value, keys);
            }
        }
        Value::Object(object) => {
            for (key, value) in object {
                keys.insert(key.clone());
                collect_keys(value, keys);
            }
        }
        _ => {}
    }
}

#[test]
fn normalizes_complete_snapshot_without_identity_or_support_claims() {
    let report = normalize_snapshot(complete_snapshot());
    assert_eq!(report.schema_version, 1);
    assert_eq!(report.probe_status, ProbeStatus::Complete);
    assert_eq!(
        report.processor.logical_processor_count,
        Quantity::Known { value: 12 }
    );
    assert_eq!(report.providers.cuda, unknown_provider());
    let value = serde_json::to_value(report).expect("report should serialize");
    assert_eq!(
        value
            .as_object()
            .expect("report should be an object")
            .keys()
            .map(String::as_str)
            .collect::<BTreeSet<_>>(),
        BTreeSet::from([
            "cudaComputeCapability",
            "memory",
            "platform",
            "probeStatus",
            "processor",
            "providers",
            "schemaVersion",
            "storage",
        ])
    );
    assert_eq!(
        value["memory"]
            .as_object()
            .expect("memory should be an object")
            .keys()
            .map(String::as_str)
            .collect::<BTreeSet<_>>(),
        BTreeSet::from(["availablePhysicalMiB", "totalPhysicalMiB"])
    );
    assert_eq!(
        value["providers"]["cuda"]
            .as_object()
            .expect("provider should be an object")
            .keys()
            .map(String::as_str)
            .collect::<BTreeSet<_>>(),
        BTreeSet::from([
            "availability",
            "availableDedicatedMemoryMiB",
            "dedicatedMemoryMiB",
            "deviceClass",
            "precisions",
        ])
    );
    let mut keys = BTreeSet::new();
    collect_keys(&value, &mut keys);
    for forbidden in [
        "hostname",
        "username",
        "deviceName",
        "serialNumber",
        "vendorId",
        "deviceId",
        "adapterLuid",
        "path",
        "commandLine",
        "environment",
        "timestamp",
        "recommendation",
        "supportState",
        "bookText",
        "generatedAudio",
    ] {
        assert!(!keys.contains(forbidden), "forbidden field: {forbidden}");
    }
}

#[test]
fn distinguishes_partial_permission_denied_and_malformed_observations() {
    let mut partial = complete_snapshot();
    partial.memory = ProbeValue::Unknown;
    let partial = normalize_snapshot(partial);
    assert_eq!(partial.probe_status, ProbeStatus::Partial);
    assert_eq!(partial.memory.total_physical_mi_b, Quantity::Unknown);

    let mut denied = complete_snapshot();
    denied.memory = ProbeValue::PermissionDenied;
    let denied = normalize_snapshot(denied);
    assert_eq!(denied.probe_status, ProbeStatus::PermissionDenied);

    let mut malformed = complete_snapshot();
    malformed.memory = ProbeValue::Known(NativeMemory {
        total_bytes: gibibytes(8),
        available_bytes: gibibytes(9),
    });
    let malformed = normalize_snapshot(malformed);
    assert_eq!(malformed.probe_status, ProbeStatus::Partial);
    assert_eq!(malformed.memory.total_physical_mi_b, Quantity::Unknown);
}

#[test]
fn unsupported_platform_is_explicitly_unavailable() {
    let report = normalize_snapshot(NativeHostSnapshot {
        platform_supported: false,
        platform: PlatformReport {
            operating_system: OperatingSystem::Linux,
            architecture: Architecture::Aarch64,
        },
        logical_processor_count: ProbeValue::Unavailable,
        memory: ProbeValue::Unavailable,
        application_volume_available_bytes: ProbeValue::Unavailable,
    });
    assert_eq!(report.probe_status, ProbeStatus::Unavailable);
    assert_eq!(report.platform.operating_system, OperatingSystem::Linux);
    assert_eq!(report.providers.cpu.availability, Availability::Unknown);
}

#[cfg(windows)]
#[test]
fn production_windows_probe_emits_only_the_bounded_report() {
    let report = detect_host_profile().unwrap();
    assert_eq!(report.providers.cuda, unknown_provider());
    let value = serde_json::to_value(report).expect("report should serialize");
    assert_eq!(value.get("schemaVersion").and_then(Value::as_u64), Some(1));
    assert_eq!(
        value
            .get("providers")
            .and_then(Value::as_object)
            .map(|providers| providers.len()),
        Some(5)
    );
    assert!(value.get("recommendation").is_none());
    assert!(value.get("timestamp").is_none());
}

#[test]
fn implementation_has_no_process_network_model_or_persistence_surface() {
    // Scan the complete implementation files, including code after inline
    // tests. Exempt only the test module declaration.
    let source = [
        include_str!("../host_profile_detection.rs"),
        include_str!("windows_probe.rs"),
    ]
    .iter()
    .flat_map(|module| module.lines())
    .filter(|line| !line.trim_start().starts_with("//"))
    .collect::<Vec<_>>()
    .join("\n")
    .replace("#[cfg(test)]\nmod tests;", "");

    // Ignore wrapping and trailing import commas, preserving boundaries
    // between adjacent identifiers (for example, "use windows").
    let word = |ch: char| ch.is_alphanumeric() || ch == '_';
    let mut compact = String::new();
    for part in source.split_whitespace() {
        if compact.ends_with(word) && part.starts_with(word) {
            compact.push(' ');
        }
        compact.push_str(part);
    }
    let mut remaining = compact
        .replace(",}", "}")
        .replace("pub(crate)", "")
        .replace("pub(super)", "")
        .replace("cfg(windows)", "")
        .replace("not(windows)", "")
        .replace("all(windows,not(test))", "")
        .replace("windows::core::Error", "");

    // Review the entire import group so new parent helpers or native
    // capabilities cannot hide inside an existing dependency.
    for allowed in [
        "mod windows_probe;",
        "destination:crate::APPLICATION_DATA_ROOT.get().map(|root|root.as_path())",
        "std::fs::metadata(directory)",
        "Ok(metadata)if metadata.is_dir()",
        "use std::os::windows::ffi::OsStrExt;",
        "use windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;",
        "windows::core::PCWSTR(wide.as_ptr())",
        "use super::{Architecture,HostProbePort,NativeHostSnapshot,NativeMemory,OperatingSystem,PlatformReport,ProbeValue};",
        "use windows::Win32::Foundation::E_ACCESSDENIED;",
        "use windows::Win32::System::SystemInformation::{GetNativeSystemInfo,GlobalMemoryStatusEx,\
            MEMORYSTATUSEX,PROCESSOR_ARCHITECTURE_AMD64,PROCESSOR_ARCHITECTURE_ARM64,SYSTEM_INFO};",
        "use windows::Win32::System::Threading::{ALL_PROCESSOR_GROUPS,GetActiveProcessorCount};",
    ] {
        assert_eq!(
            remaining.matches(allowed).count(),
            1,
            "probe dependency: {allowed}"
        );
        remaining = remaining.replacen(allowed, "", 1);
    }
    // Check individual identifiers so importing or renaming a module, using
    // a grouped import or routing through another crate helper still fails.
    let identifiers = remaining
        .split(|ch: char| !ch.is_alphanumeric() && ch != '_')
        .collect::<BTreeSet<_>>();
    for forbidden in [
        "crate",
        "super",
        "mod",
        "include",
        "include_bytes",
        "include_str",
        "windows",
        "LoadLibraryExW",
        "GetProcAddress",
        "read_dir",
        "canonicalize",
        "symlink_metadata",
        "metadata",
        "exists",
        "try_exists",
        "is_file",
        "is_dir",
        "is_symlink",
        "read_link",
        "fs",
        "File",
        "OpenOptions",
        "write_all",
        "FileSystem",
        "process",
        "Command",
        "CreateProcessW",
        "net",
        "TcpStream",
        "UdpSocket",
        "reqwest",
        "Networking",
        "Registry",
        "Wmi",
        "windows_sys",
        "localStorage",
        "qwen_tts",
        "torch",
    ] {
        assert!(
            !identifiers.contains(forbidden),
            "unreviewed probe access: {forbidden}"
        );
    }
    let lower = remaining.to_ascii_lowercase();
    for forbidden in ["http://", "https://", "powershell", "nvidia-smi", "wmic"] {
        assert!(
            !lower.contains(forbidden),
            "forbidden probe surface: {forbidden}"
        );
    }
}
