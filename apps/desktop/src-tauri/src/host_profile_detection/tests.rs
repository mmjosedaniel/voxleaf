use std::{
    collections::BTreeSet,
    sync::{Arc, Mutex},
};

use serde_json::Value;

use super::*;

#[test]
fn chat_audit_f01_reports_actual_default_cuda_architecture() {
    let report = normalize_snapshot(complete_snapshot());
    assert_eq!(
        report.providers.cuda.precisions.bfloat16,
        Availability::Available
    );
    let value = serde_json::to_value(report).unwrap();
    assert_eq!(
        value["cudaComputeCapability"],
        serde_json::json!({"status":"known", "major":12, "minor":0})
    );
}

#[test]
fn chat_audit_f02_does_not_treat_dxgi_budget_as_free_cuda_memory() {
    let mut snapshot = complete_snapshot();
    if let ProbeValue::Known(adapters) = &mut snapshot.adapters {
        adapters[0].available_dedicated_memory_bytes = Some(gibibytes(1));
    }
    let report = normalize_snapshot(snapshot);
    // The CUDA provider observation, not this process's DXGI budget, owns free VRAM.
    assert_ne!(
        report.providers.cuda.available_dedicated_memory_mi_b,
        Quantity::Known { value: 1024 }
    );
}

#[test]
fn chat_audit_f02_unknown_free_cuda_memory_preserves_complete_cpu_facts() {
    let mut snapshot = complete_snapshot();
    if let ProbeValue::Known(devices) = &mut snapshot.cuda_devices {
        devices[0].cuda_available_memory_bytes = None;
    }
    let report = normalize_snapshot(snapshot);
    assert_eq!(report.probe_status, ProbeStatus::Complete);
    assert_eq!(report.providers.cuda.availability, Availability::Available);
    assert_eq!(
        report.providers.cuda.available_dedicated_memory_mi_b,
        Quantity::Unknown
    );
    assert_eq!(report.providers.cpu.availability, Availability::Available);
    assert!(!optional_cuda_bf16_profile_admitted_from_report(
        report, 8, 24_576, 4_096, 5_632, 4_668
    ));
}

#[test]
fn chat_audit_f01_rejects_unsupported_and_unknown_default_architectures() {
    for capability in [
        None,
        Some((8, 0)),
        Some((9, 0)),
        Some((12, 1)),
        Some((12, 0)),
    ] {
        let mut snapshot = threshold_optional_snapshot();
        if let ProbeValue::Known(devices) = &mut snapshot.cuda_devices {
            devices[0].cuda_compute_capability = capability;
        }
        assert_eq!(
            optional_profile_admitted(snapshot),
            capability == Some((12, 0))
        );
    }
}

#[cfg(windows)]
#[test]
fn ncc_storage_measures_destination_not_executable_volume() {
    let destination = std::env::temp_dir();
    let executable = std::env::current_exe().unwrap();
    assert_ne!(Some(destination.as_path()), executable.parent());
    for available in [gibibytes(30), gibibytes(1)] {
        let measured = windows_probe::application_volume_at(Some(&destination), |path| {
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
    let measured = windows_probe::application_volume_at(Some(&destination), |path| {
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
            windows_probe::application_volume_at(destination, |_| panic!("unexpected fallback")),
            ProbeValue::Unknown
        );
    }
    let file = std::env::current_exe().unwrap();
    assert_eq!(
        windows_probe::application_volume_at(Some(&file), |_| panic!("not a directory")),
        ProbeValue::Unknown
    );
    for result in [ProbeValue::Unknown, ProbeValue::PermissionDenied] {
        let destination = std::env::temp_dir();
        let measured = windows_probe::application_volume_at(Some(&destination), |path| {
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

struct InjectedProbe(NativeHostSnapshot);

impl HostProbePort for InjectedProbe {
    fn snapshot(&self) -> NativeHostSnapshot {
        self.0.clone()
    }
}

fn gibibytes(value: u64) -> u64 {
    value * 1_024 * MEBIBYTE_BYTES
}

fn mebibytes(value: u64) -> u64 {
    value * MEBIBYTE_BYTES
}

fn directml_precisions() -> PrecisionReport {
    PrecisionReport {
        float32: Availability::Available,
        float16: Availability::Available,
        bfloat16: Availability::Unavailable,
        int8: Availability::Available,
    }
}

fn cuda_precisions() -> PrecisionReport {
    PrecisionReport {
        float32: Availability::Available,
        float16: Availability::Available,
        bfloat16: Availability::Available,
        int8: Availability::Unknown,
    }
}

#[cfg(windows)]
#[test]
fn cuda_precision_derivation_preserves_compute_capability_boundaries() {
    let float32_only = PrecisionReport {
        float32: Availability::Available,
        float16: Availability::Unavailable,
        bfloat16: Availability::Unavailable,
        int8: Availability::Unknown,
    };
    let with_float16 = PrecisionReport {
        float32: Availability::Available,
        float16: Availability::Available,
        bfloat16: Availability::Unavailable,
        int8: Availability::Unknown,
    };
    let with_bfloat16 = PrecisionReport {
        float32: Availability::Available,
        float16: Availability::Available,
        bfloat16: Availability::Available,
        int8: Availability::Unknown,
    };
    for (major, minor, expected) in [
        (1, 0, None),
        (8, -1, None),
        (2, 0, Some(float32_only)),
        (5, 2, Some(float32_only)),
        (5, 3, Some(with_float16)),
        (6, 0, Some(with_float16)),
        (7, 5, Some(with_float16)),
        (8, 0, Some(with_bfloat16)),
    ] {
        assert_eq!(
            windows_probe::cuda_precisions_for_compute_capability(major, minor),
            expected,
            "compute capability {major}.{minor}"
        );
    }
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
        adapters: ProbeValue::Known(vec![NativeAdapter {
            luid: 1,
            device_class: DeviceClass::DiscreteGpu,
            dedicated_memory_bytes: Some(gibibytes(12)),
            available_dedicated_memory_bytes: Some(gibibytes(9)),
        }]),
        cuda_devices: ProbeValue::Known(vec![NativeProviderDevice {
            cuda_compute_capability: Some((12, 0)),
            cuda_available_memory_bytes: Some(gibibytes(9)),
            luid: 1,
            precisions: cuda_precisions(),
        }]),
        directml_devices: ProbeValue::Unavailable,
    }
}

fn threshold_optional_snapshot() -> NativeHostSnapshot {
    let mut snapshot = complete_snapshot();
    snapshot.logical_processor_count = ProbeValue::Known(8);
    snapshot.memory = ProbeValue::Known(NativeMemory {
        total_bytes: mebibytes(24_576),
        available_bytes: mebibytes(4_096),
    });
    snapshot.adapters = ProbeValue::Known(vec![NativeAdapter {
        luid: 1,
        device_class: DeviceClass::DiscreteGpu,
        dedicated_memory_bytes: Some(mebibytes(5_632)),
        available_dedicated_memory_bytes: Some(mebibytes(4_668)),
    }]);
    if let ProbeValue::Known(devices) = &mut snapshot.cuda_devices {
        devices[0].cuda_available_memory_bytes = Some(mebibytes(4_668));
    }
    snapshot
}

fn optional_profile_admitted(snapshot: NativeHostSnapshot) -> bool {
    optional_cuda_bf16_profile_admitted_from_report(
        normalize_snapshot(snapshot),
        8,
        24_576,
        4_096,
        5_632,
        4_668,
    )
}

#[test]
fn nov23_optional_acquisition_requires_complete_host_observation() {
    let mut snapshot = threshold_optional_snapshot();
    for outcome in [ProbeValue::Unknown, ProbeValue::PermissionDenied] {
        snapshot.directml_devices = outcome;
        assert!(!optional_profile_admitted(snapshot.clone()));
    }
    snapshot.directml_devices = ProbeValue::Unavailable;
    assert!(optional_profile_admitted(snapshot));
}

#[test]
fn efc_06_effective_available_ram_boundaries_keep_other_gates() {
    for available in [7041, 7042] {
        let mut snapshot = threshold_optional_snapshot();
        snapshot.memory = ProbeValue::Known(NativeMemory {
            total_bytes: mebibytes(24_576),
            available_bytes: mebibytes(available),
        });
        assert_eq!(
            optional_cuda_bf16_profile_admitted_from_report(
                normalize_snapshot(snapshot),
                8,
                24_576,
                7042,
                5_632,
                4_668
            ),
            available >= 7042
        );
    }
    let mut snapshot = threshold_optional_snapshot();
    snapshot.memory = ProbeValue::Unknown;
    assert!(!optional_cuda_bf16_profile_admitted_from_report(
        normalize_snapshot(snapshot),
        8,
        24_576,
        7042,
        5_632,
        4_668
    ));
}

#[test]
fn optional_download_gate_rejects_one_below_every_numeric_threshold() {
    let mut insufficient = threshold_optional_snapshot();
    insufficient.logical_processor_count = ProbeValue::Known(7);
    assert!(!optional_profile_admitted(insufficient));

    let mut insufficient = threshold_optional_snapshot();
    insufficient.memory = ProbeValue::Known(NativeMemory {
        total_bytes: mebibytes(24_575),
        available_bytes: mebibytes(4_096),
    });
    assert!(!optional_profile_admitted(insufficient));

    let mut insufficient = threshold_optional_snapshot();
    insufficient.memory = ProbeValue::Known(NativeMemory {
        total_bytes: mebibytes(24_576),
        available_bytes: mebibytes(4_095),
    });
    assert!(!optional_profile_admitted(insufficient));

    let mut insufficient = threshold_optional_snapshot();
    insufficient.adapters = ProbeValue::Known(vec![NativeAdapter {
        luid: 1,
        device_class: DeviceClass::DiscreteGpu,
        dedicated_memory_bytes: Some(mebibytes(5_631)),
        available_dedicated_memory_bytes: Some(mebibytes(4_668)),
    }]);
    assert!(!optional_profile_admitted(insufficient));

    let mut insufficient = threshold_optional_snapshot();
    insufficient.adapters = ProbeValue::Known(vec![NativeAdapter {
        luid: 1,
        device_class: DeviceClass::DiscreteGpu,
        dedicated_memory_bytes: Some(mebibytes(5_632)),
        available_dedicated_memory_bytes: Some(mebibytes(4_667)),
    }]);
    if let ProbeValue::Known(devices) = &mut insufficient.cuda_devices {
        devices[0].cuda_available_memory_bytes = Some(mebibytes(4_667));
    }
    assert!(!optional_profile_admitted(insufficient));
}

#[test]
fn optional_download_gate_fails_closed_for_each_unknown_capacity() {
    let mut unknown = threshold_optional_snapshot();
    unknown.logical_processor_count = ProbeValue::Unknown;
    assert!(!optional_profile_admitted(unknown));

    let mut unknown = threshold_optional_snapshot();
    unknown.memory = ProbeValue::Unknown;
    assert!(!optional_profile_admitted(unknown));

    let mut unknown = threshold_optional_snapshot();
    unknown.adapters = ProbeValue::Known(vec![NativeAdapter {
        luid: 1,
        device_class: DeviceClass::DiscreteGpu,
        dedicated_memory_bytes: None,
        available_dedicated_memory_bytes: Some(mebibytes(4_668)),
    }]);
    assert!(!optional_profile_admitted(unknown));

    let mut unknown = threshold_optional_snapshot();
    unknown.adapters = ProbeValue::Known(vec![NativeAdapter {
        luid: 1,
        device_class: DeviceClass::DiscreteGpu,
        dedicated_memory_bytes: Some(mebibytes(5_632)),
        available_dedicated_memory_bytes: None,
    }]);
    if let ProbeValue::Known(devices) = &mut unknown.cuda_devices {
        devices[0].cuda_available_memory_bytes = None;
    }
    assert!(!optional_profile_admitted(unknown));
}

#[test]
fn optional_download_gate_requires_the_closed_platform_cuda_and_bfloat16_facts() {
    assert!(optional_profile_admitted(threshold_optional_snapshot()));

    let mut unsupported = threshold_optional_snapshot();
    unsupported.platform.operating_system = OperatingSystem::Other;
    assert!(!optional_profile_admitted(unsupported));

    let mut unsupported = threshold_optional_snapshot();
    unsupported.platform.architecture = Architecture::Aarch64;
    assert!(!optional_profile_admitted(unsupported));

    let mut unsupported = threshold_optional_snapshot();
    if let ProbeValue::Known(adapters) = &mut unsupported.adapters {
        adapters[0].device_class = DeviceClass::IntegratedGpu;
    }
    assert!(!optional_profile_admitted(unsupported));

    let mut unsupported = threshold_optional_snapshot();
    if let ProbeValue::Known(devices) = &mut unsupported.cuda_devices {
        devices[0].precisions.bfloat16 = Availability::Unavailable;
    }
    assert!(!optional_profile_admitted(unsupported));

    let mut unknown = threshold_optional_snapshot();
    unknown.cuda_devices = ProbeValue::Unknown;
    assert!(!optional_profile_admitted(unknown));
}

fn report(snapshot: NativeHostSnapshot) -> HostProfileCompatibilityReportV1 {
    normalize_snapshot(InjectedProbe(snapshot).snapshot())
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
    let report = report(complete_snapshot());
    assert_eq!(report.schema_version, 1);
    assert_eq!(report.probe_status, ProbeStatus::Complete);
    assert_eq!(
        report.processor.logical_processor_count,
        Quantity::Known { value: 12 }
    );
    assert_eq!(
        report.providers.cuda.available_dedicated_memory_mi_b,
        Quantity::Known { value: 9_216 }
    );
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
    let partial = report(partial);
    assert_eq!(partial.probe_status, ProbeStatus::Partial);
    assert_eq!(partial.memory.total_physical_mi_b, Quantity::Unknown);

    let mut denied = complete_snapshot();
    denied.application_volume_available_bytes = ProbeValue::PermissionDenied;
    let denied = report(denied);
    assert_eq!(denied.probe_status, ProbeStatus::PermissionDenied);
    assert_eq!(
        denied.storage.application_volume_available_mi_b,
        Quantity::Unknown
    );

    let mut malformed = complete_snapshot();
    malformed.memory = ProbeValue::Known(NativeMemory {
        total_bytes: gibibytes(8),
        available_bytes: gibibytes(9),
    });
    let malformed = report(malformed);
    assert_eq!(malformed.probe_status, ProbeStatus::Partial);
    assert_eq!(malformed.memory.total_physical_mi_b, Quantity::Unknown);
}

#[test]
fn selects_default_cuda_and_best_directml_candidate() {
    let mut snapshot = complete_snapshot();
    snapshot.adapters = ProbeValue::Known(vec![
        NativeAdapter {
            luid: 1,
            device_class: DeviceClass::DiscreteGpu,
            dedicated_memory_bytes: Some(gibibytes(12)),
            available_dedicated_memory_bytes: Some(gibibytes(6)),
        },
        NativeAdapter {
            luid: 2,
            device_class: DeviceClass::DiscreteGpu,
            dedicated_memory_bytes: Some(gibibytes(10)),
            available_dedicated_memory_bytes: Some(gibibytes(8)),
        },
    ]);
    snapshot.cuda_devices = ProbeValue::Known(vec![
        NativeProviderDevice {
            cuda_compute_capability: Some((12, 0)),
            cuda_available_memory_bytes: Some(gibibytes(6)),
            luid: 1,
            precisions: cuda_precisions(),
        },
        NativeProviderDevice {
            cuda_compute_capability: Some((12, 0)),
            cuda_available_memory_bytes: Some(gibibytes(9)),
            luid: 2,
            precisions: cuda_precisions(),
        },
    ]);
    snapshot.directml_devices = snapshot.cuda_devices.clone();
    let report = report(snapshot.clone());
    assert_eq!(report.probe_status, ProbeStatus::Complete);
    assert_eq!(
        report.providers.cuda.dedicated_memory_mi_b,
        Quantity::Known { value: 12_288 }
    );
    assert_eq!(
        report.providers.cuda.available_dedicated_memory_mi_b,
        Quantity::Known { value: 6_144 }
    );
    assert_eq!(
        report.providers.directml.available_dedicated_memory_mi_b,
        Quantity::Known { value: 8_192 }
    );
    assert!(optional_profile_admitted(snapshot));
}

#[test]
fn nlc04_rejects_insufficient_or_unmapped_default_even_with_eligible_secondary() {
    for default_kind in [
        "insufficient",
        "unmapped",
        "ambiguous",
        "unknown-memory",
        "unusable",
    ] {
        let mut snapshot = complete_snapshot();
        let ProbeValue::Known(adapters) = &mut snapshot.adapters else {
            unreachable!()
        };
        let mut secondary = adapters[0];
        secondary.luid = 2;
        adapters.push(secondary);
        let mut default = NativeProviderDevice {
            cuda_compute_capability: Some((12, 0)),
            cuda_available_memory_bytes: Some(gibibytes(9)),
            luid: 1,
            precisions: cuda_precisions(),
        };
        match default_kind {
            "insufficient" => default.cuda_available_memory_bytes = Some(gibibytes(1)),
            "unmapped" => default.luid = 99,
            "ambiguous" => adapters.push(adapters[0]),
            "unknown-memory" => default.cuda_available_memory_bytes = None,
            "unusable" => default.precisions = unavailable_precisions(),
            _ => unreachable!(),
        }
        snapshot.cuda_devices = ProbeValue::Known(vec![
            default,
            NativeProviderDevice {
                cuda_compute_capability: Some((12, 0)),
                cuda_available_memory_bytes: Some(gibibytes(9)),
                luid: 2,
                precisions: cuda_precisions(),
            },
        ]);
        assert!(!optional_profile_admitted(snapshot), "{default_kind}");
    }
}

#[test]
fn discarded_unusable_adapter_does_not_poison_a_known_provider() {
    let mut snapshot = complete_snapshot();
    snapshot.adapters = ProbeValue::Known(vec![
        NativeAdapter {
            luid: 1,
            device_class: DeviceClass::DiscreteGpu,
            dedicated_memory_bytes: Some(gibibytes(12)),
            available_dedicated_memory_bytes: Some(gibibytes(9)),
        },
        NativeAdapter {
            luid: 2,
            device_class: DeviceClass::Software,
            dedicated_memory_bytes: None,
            available_dedicated_memory_bytes: None,
        },
    ]);
    snapshot.directml_devices = ProbeValue::Known(vec![
        NativeProviderDevice {
            cuda_compute_capability: Some((12, 0)),
            cuda_available_memory_bytes: Some(gibibytes(9)),
            luid: 1,
            precisions: directml_precisions(),
        },
        NativeProviderDevice {
            cuda_compute_capability: Some((12, 0)),
            cuda_available_memory_bytes: Some(gibibytes(9)),
            luid: 2,
            precisions: directml_precisions(),
        },
    ]);

    let report = report(snapshot);

    assert_eq!(report.probe_status, ProbeStatus::Complete);
    assert_eq!(
        report.providers.directml.dedicated_memory_mi_b,
        Quantity::Known { value: 12_288 }
    );
}

#[test]
fn selected_provider_with_unknown_memory_remains_partial() {
    let mut snapshot = complete_snapshot();
    snapshot.adapters = ProbeValue::Known(vec![NativeAdapter {
        luid: 1,
        device_class: DeviceClass::DiscreteGpu,
        dedicated_memory_bytes: None,
        available_dedicated_memory_bytes: None,
    }]);

    let report = report(snapshot);

    assert_eq!(report.probe_status, ProbeStatus::Partial);
    assert_eq!(
        report.providers.cuda.dedicated_memory_mi_b,
        Quantity::Unknown
    );
}

#[test]
fn preserves_integrated_only_low_memory_and_no_provider_scenarios() {
    let mut integrated = complete_snapshot();
    integrated.memory = ProbeValue::Known(NativeMemory {
        total_bytes: gibibytes(4),
        available_bytes: gibibytes(1),
    });
    integrated.adapters = ProbeValue::Known(vec![NativeAdapter {
        luid: 3,
        device_class: DeviceClass::IntegratedGpu,
        dedicated_memory_bytes: Some(0),
        available_dedicated_memory_bytes: Some(0),
    }]);
    integrated.cuda_devices = ProbeValue::Unavailable;
    integrated.directml_devices = ProbeValue::Known(vec![NativeProviderDevice {
        cuda_compute_capability: Some((12, 0)),
        cuda_available_memory_bytes: Some(gibibytes(9)),
        luid: 3,
        precisions: directml_precisions(),
    }]);
    let integrated = report(integrated);
    assert_eq!(integrated.probe_status, ProbeStatus::Complete);
    assert_eq!(
        integrated.memory.available_physical_mi_b,
        Quantity::Known { value: 1_024 }
    );
    assert_eq!(
        integrated.providers.directml.device_class,
        DeviceClass::IntegratedGpu
    );
    assert_eq!(
        integrated.providers.directml.dedicated_memory_mi_b,
        Quantity::Known { value: 0 }
    );

    let mut no_provider = complete_snapshot();
    no_provider.adapters = ProbeValue::Known(Vec::new());
    no_provider.cuda_devices = ProbeValue::Unavailable;
    no_provider.directml_devices = ProbeValue::Unavailable;
    let no_provider = report(no_provider);
    assert_eq!(no_provider.probe_status, ProbeStatus::Complete);
    assert_eq!(
        no_provider.providers.cuda.availability,
        Availability::Unavailable
    );
    assert_eq!(
        no_provider.providers.directml.availability,
        Availability::Unavailable
    );
}

#[test]
fn fails_closed_for_unknown_provider_and_ambiguous_exact_tie() {
    let mut unknown = complete_snapshot();
    unknown.cuda_devices = ProbeValue::Unknown;
    let unknown = report(unknown);
    assert_eq!(unknown.probe_status, ProbeStatus::Partial);
    assert_eq!(unknown.providers.cuda.availability, Availability::Unknown);

    let mut tied = complete_snapshot();
    tied.adapters = ProbeValue::Known(vec![
        NativeAdapter {
            luid: 4,
            device_class: DeviceClass::DiscreteGpu,
            dedicated_memory_bytes: Some(gibibytes(8)),
            available_dedicated_memory_bytes: Some(gibibytes(6)),
        },
        NativeAdapter {
            luid: 5,
            device_class: DeviceClass::DiscreteGpu,
            dedicated_memory_bytes: Some(gibibytes(8)),
            available_dedicated_memory_bytes: Some(gibibytes(6)),
        },
    ]);
    tied.cuda_devices = ProbeValue::Unavailable;
    tied.directml_devices = ProbeValue::Known(vec![
        NativeProviderDevice {
            cuda_compute_capability: Some((12, 0)),
            cuda_available_memory_bytes: Some(gibibytes(9)),
            luid: 4,
            precisions: cuda_precisions(),
        },
        NativeProviderDevice {
            cuda_compute_capability: Some((12, 0)),
            cuda_available_memory_bytes: Some(gibibytes(9)),
            luid: 5,
            precisions: PrecisionReport {
                bfloat16: Availability::Unavailable,
                ..cuda_precisions()
            },
        },
    ]);
    let tied = report(tied);
    assert_eq!(tied.probe_status, ProbeStatus::Partial);
    assert_eq!(tied.providers.directml.availability, Availability::Unknown);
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
        adapters: ProbeValue::Unavailable,
        cuda_devices: ProbeValue::Unknown,
        directml_devices: ProbeValue::Unknown,
    });
    assert_eq!(report.probe_status, ProbeStatus::Unavailable);
    assert_eq!(report.platform.operating_system, OperatingSystem::Linux);
    assert_eq!(report.providers.cpu.availability, Availability::Unknown);
}

// Tauri runs the UI probe on its own blocking thread. Serialize only the
// synthetic commands and the Windows observations using that boundary.
type SyntheticProbe = Arc<dyn Fn() -> bool + Send + Sync>;
static SYNTHETIC_PROBE: Mutex<Option<SyntheticProbe>> = Mutex::new(None);

pub(crate) fn synthetic_host(probe: impl Fn() -> bool + Send + Sync + 'static) -> impl Drop {
    struct Reset {
        _guard: std::sync::MutexGuard<'static, ()>,
    }
    impl Drop for Reset {
        fn drop(&mut self) {
            SYNTHETIC_PROBE.lock().unwrap().take();
        }
    }
    let guard = Reset {
        _guard: PROBE_TEST.lock().unwrap(),
    };
    *SYNTHETIC_PROBE.lock().unwrap() = Some(Arc::new(probe));
    guard
}

pub(super) fn synthetic_snapshot() -> Option<NativeHostSnapshot> {
    let probe = SYNTHETIC_PROBE.lock().unwrap().clone()?;
    let mut snapshot = complete_snapshot();
    if !probe() {
        snapshot.logical_processor_count = ProbeValue::Known(1);
    }
    Some(snapshot)
}

#[test]
fn implementation_has_no_process_network_model_or_persistence_surface() {
    // Scan the complete implementation files, including code after inline
    // tests. Exempt only the two test module declarations and their import.
    let source = [
        include_str!("../host_profile_detection.rs"),
        include_str!("windows_probe.rs"),
    ]
    .iter()
    .flat_map(|module| module.lines())
    .filter(|line| !line.trim_start().starts_with("//"))
    .collect::<Vec<_>>()
    .join("\n")
    .replace("#[cfg(test)]\nmod tests;", "")
    .replace("#[cfg(test)]\nmod tests {\n    use super::*;", "");

    // NCC-04 permits one read of directory metadata and one lookup outside
    // these modules. Follow that lookup into the optional package manager.
    let manager = include_str!("../tts_optional_chatterbox.rs");
    let (_, lookup) = manager
        .split_once("fn profile_root_for()")
        .expect("profile root");
    let (_, body) = lookup.split_once('{').unwrap();
    let (body, _) = body.split_once('}').unwrap();
    assert_eq!(
        body.split_whitespace().collect::<String>(),
        "APPLICATION_DATA_ROOT.get().ok_or(OptionalProfileError::Unavailable)"
    );
    assert!(manager.contains("static APPLICATION_DATA_ROOT: OnceLock<PathBuf>"));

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
        .replace("windows::core::Error", "");

    // Review the entire import group so new parent helpers or native
    // capabilities cannot hide inside an existing dependency.
    for allowed in [
        "mod windows_probe;",
        "use super::{Architecture,Availability,DeviceClass,HostProbePort,MAXIMUM_NATIVE_ADAPTERS,\
            NativeAdapter,NativeHostSnapshot,NativeMemory,NativeProviderDevice,OperatingSystem,\
            PlatformReport,PrecisionReport,ProbeValue};",
        "crate::tts_optional_chatterbox::OptionalChatterboxManager::profile_root_for()",
        "std::fs::metadata(directory)",
        "Ok(metadata)if metadata.is_dir()",
        "use std::os::windows::ffi::OsStrExt;",
        "use windows::Win32::AI::MachineLearning::DirectML::{DML_CREATE_DEVICE_FLAG_NONE,\
            DML_FEATURE_DATA_TENSOR_DATA_TYPE_SUPPORT,DML_FEATURE_QUERY_TENSOR_DATA_TYPE_SUPPORT,\
            DML_FEATURE_TENSOR_DATA_TYPE_SUPPORT,DML_TENSOR_DATA_TYPE,DML_TENSOR_DATA_TYPE_FLOAT16,\
            DML_TENSOR_DATA_TYPE_FLOAT32,DML_TENSOR_DATA_TYPE_INT8,DMLCreateDevice,IDMLDevice};",
        "use windows::Win32::Foundation::{E_ACCESSDENIED,FreeLibrary,HMODULE};",
        "use windows::Win32::Graphics::Direct3D::D3D_FEATURE_LEVEL_11_0;",
        "use windows::Win32::Graphics::Direct3D12::{D3D12CreateDevice,ID3D12Device};",
        "use windows::Win32::Graphics::Dxgi::{CreateDXGIFactory1,DXGI_ADAPTER_FLAG_SOFTWARE,\
            DXGI_ERROR_NOT_FOUND,IDXGIAdapter1,IDXGIFactory1};",
        "use windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;",
        "use windows::Win32::System::LibraryLoader::{GetProcAddress,LOAD_LIBRARY_SEARCH_SYSTEM32,LoadLibraryExW};",
        "use windows::Win32::System::SystemInformation::{GetNativeSystemInfo,GlobalMemoryStatusEx,\
            MEMORYSTATUSEX,PROCESSOR_ARCHITECTURE_AMD64,PROCESSOR_ARCHITECTURE_ARM64,SYSTEM_INFO};",
        "use windows::Win32::System::Threading::{ALL_PROCESSOR_GROUPS,GetActiveProcessorCount};",
        "use windows::core::{PCSTR,w};",
        "windows::core::PCWSTR(wide.as_ptr())",
        "windows::Win32::Foundation::LUID",
        r#"LoadLibraryExW(w!("nvcuda.dll"),None,LOAD_LIBRARY_SEARCH_SYSTEM32)"#,
        "GetProcAddress(self.0,name)",
    ] {
        assert_eq!(
            remaining.matches(allowed).count(),
            1,
            "probe dependency: {allowed}"
        );
        remaining = remaining.replacen(allowed, "", 1);
    }
    for (signature, symbol) in [
        ("CuInit", "cuInit"),
        ("CuDeviceGetCount", "cuDeviceGetCount"),
        ("CuDeviceGet", "cuDeviceGet"),
        ("CuDeviceComputeCapability", "cuDeviceComputeCapability"),
        ("CuDeviceGetLuid", "cuDeviceGetLuid"),
        ("CuPrimaryCtxRetain", "cuDevicePrimaryCtxRetain"),
        ("CuCtxPushCurrent", "cuCtxPushCurrent_v2"),
        ("CuMemGetInfo", "cuMemGetInfo_v2"),
        ("CuCtxPopCurrent", "cuCtxPopCurrent_v2"),
        ("CuPrimaryCtxRelease", "cuDevicePrimaryCtxRelease_v2"),
    ] {
        let binding = format!(r#"library.procedure::<{signature}>(windows::core::s!("{symbol}"))"#);
        assert_eq!(remaining.matches(&binding).count(), 1, "{symbol}");
        remaining = remaining.replacen(&binding, "", 1);
    }
    assert!(!remaining.contains(".procedure") && !remaining.contains("::procedure"));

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

#[cfg(windows)]
#[test]
fn production_windows_probe_emits_only_the_bounded_report() {
    let _guard = PROBE_TEST.lock().unwrap();
    let report = detect_host_profile().unwrap();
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
