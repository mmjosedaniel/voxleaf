use std::sync::atomic::{AtomicBool, Ordering};

use serde::Serialize;

const SCHEMA_VERSION: u8 = 1;
const MEBIBYTE_BYTES: u64 = 1_048_576;
const MAXIMUM_LOGICAL_PROCESSORS: u64 = 1_024;
const MAXIMUM_QUANTITY_MIB: u64 = 16_777_216;

static HOST_PROBE_ACTIVE: AtomicBool = AtomicBool::new(false);

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "kebab-case")]
enum ProbeStatus {
    Complete,
    Partial,
    PermissionDenied,
    Unavailable,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "kebab-case")]
#[allow(dead_code)]
enum OperatingSystem {
    Windows,
    Linux,
    Macos,
    Other,
    Unknown,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[allow(dead_code)]
enum Architecture {
    #[serde(rename = "x86_64")]
    X86_64,
    #[serde(rename = "aarch64")]
    Aarch64,
    #[serde(rename = "other")]
    Other,
    #[serde(rename = "unknown")]
    Unknown,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "kebab-case")]
enum Availability {
    Available,
    Unknown,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "kebab-case")]
enum DeviceClass {
    Cpu,
    Unknown,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "kebab-case")]
enum Quantity {
    Known { value: u64 },
    Unknown,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
struct PlatformReport {
    operating_system: OperatingSystem,
    architecture: Architecture,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
struct ProcessorReport {
    logical_processor_count: Quantity,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
struct MemoryReport {
    total_physical_mi_b: Quantity,
    available_physical_mi_b: Quantity,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
struct StorageReport {
    application_volume_available_mi_b: Quantity,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
struct PrecisionReport {
    float32: Availability,
    float16: Availability,
    bfloat16: Availability,
    int8: Availability,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
struct ProviderReport {
    availability: Availability,
    device_class: DeviceClass,
    dedicated_memory_mi_b: Quantity,
    available_dedicated_memory_mi_b: Quantity,
    precisions: PrecisionReport,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
struct ProviderReports {
    cpu: ProviderReport,
    cuda: ProviderReport,
    directml: ProviderReport,
    rocm: ProviderReport,
    metal: ProviderReport,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "kebab-case")]
enum CudaComputeCapability {
    Unknown,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HostProfileCompatibilityReportV1 {
    cuda_compute_capability: CudaComputeCapability,
    schema_version: u8,
    probe_status: ProbeStatus,
    platform: PlatformReport,
    processor: ProcessorReport,
    memory: MemoryReport,
    storage: StorageReport,
    providers: ProviderReports,
}

#[derive(Clone, Debug, Eq, PartialEq)]
enum ProbeValue<T> {
    #[cfg_attr(
        all(not(windows), not(test)),
        expect(
            dead_code,
            reason = "Constructed by the Windows probe and synthetic tests."
        )
    )]
    Known(T),
    #[cfg_attr(
        all(not(windows), not(test)),
        expect(dead_code, reason = "Only probed on Windows.")
    )]
    Unknown,
    #[cfg_attr(
        all(not(windows), not(test)),
        expect(
            dead_code,
            reason = "Constructed by the Windows probe and synthetic tests."
        )
    )]
    PermissionDenied,
    #[cfg_attr(
        all(windows, not(test)),
        expect(
            dead_code,
            reason = "Only unsupported platforms lack the native probe."
        )
    )]
    Unavailable,
    #[cfg_attr(
        not(windows),
        expect(dead_code, reason = "Constructed only by the Windows probe.")
    )]
    Malformed,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
struct NativeMemory {
    total_bytes: u64,
    available_bytes: u64,
}

#[derive(Clone, Debug, Eq, PartialEq)]
struct NativeHostSnapshot {
    platform_supported: bool,
    platform: PlatformReport,
    logical_processor_count: ProbeValue<u64>,
    memory: ProbeValue<NativeMemory>,
    application_volume_available_bytes: ProbeValue<u64>,
}

trait HostProbePort {
    fn snapshot(&self) -> NativeHostSnapshot;
}

#[derive(Default)]
struct ProbeStatusAccumulator {
    incomplete: bool,
    permission_denied: bool,
}

impl ProbeStatusAccumulator {
    fn observe_required<T>(&mut self, value: &ProbeValue<T>) {
        match value {
            ProbeValue::Known(_) => {}
            ProbeValue::PermissionDenied => self.permission_denied = true,
            ProbeValue::Unknown | ProbeValue::Unavailable | ProbeValue::Malformed => {
                self.incomplete = true;
            }
        }
    }

    fn mark_incomplete(&mut self) {
        self.incomplete = true;
    }

    fn finish(self) -> ProbeStatus {
        if self.permission_denied {
            ProbeStatus::PermissionDenied
        } else if self.incomplete {
            ProbeStatus::Partial
        } else {
            ProbeStatus::Complete
        }
    }
}

#[derive(Debug)]
pub(crate) struct ProbeBusy;

struct ActiveProbeGuard;

impl ActiveProbeGuard {
    fn acquire() -> Result<Self, ProbeBusy> {
        HOST_PROBE_ACTIVE
            .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
            .map(|_| Self)
            .map_err(|_| ProbeBusy)
    }
}

impl Drop for ActiveProbeGuard {
    fn drop(&mut self) {
        HOST_PROBE_ACTIVE.store(false, Ordering::Release);
    }
}

fn unknown_precisions() -> PrecisionReport {
    PrecisionReport {
        float32: Availability::Unknown,
        float16: Availability::Unknown,
        bfloat16: Availability::Unknown,
        int8: Availability::Unknown,
    }
}

fn unknown_provider() -> ProviderReport {
    ProviderReport {
        availability: Availability::Unknown,
        device_class: DeviceClass::Unknown,
        dedicated_memory_mi_b: Quantity::Unknown,
        available_dedicated_memory_mi_b: Quantity::Unknown,
        precisions: unknown_precisions(),
    }
}

fn quantity_from_bytes(bytes: u64) -> Option<Quantity> {
    let value = bytes / MEBIBYTE_BYTES;
    (value <= MAXIMUM_QUANTITY_MIB).then_some(Quantity::Known { value })
}

fn normalize_processor_count(
    value: &ProbeValue<u64>,
    status: &mut ProbeStatusAccumulator,
) -> Quantity {
    match value {
        ProbeValue::Known(value) if (1..=MAXIMUM_LOGICAL_PROCESSORS).contains(value) => {
            Quantity::Known { value: *value }
        }
        ProbeValue::Known(_) => {
            status.mark_incomplete();
            Quantity::Unknown
        }
        _ => Quantity::Unknown,
    }
}

fn normalize_memory(
    value: &ProbeValue<NativeMemory>,
    status: &mut ProbeStatusAccumulator,
) -> MemoryReport {
    let ProbeValue::Known(memory) = value else {
        return MemoryReport {
            total_physical_mi_b: Quantity::Unknown,
            available_physical_mi_b: Quantity::Unknown,
        };
    };
    let total = quantity_from_bytes(memory.total_bytes);
    let available = quantity_from_bytes(memory.available_bytes);
    if memory.total_bytes == 0 || memory.available_bytes > memory.total_bytes {
        status.mark_incomplete();
        return MemoryReport {
            total_physical_mi_b: Quantity::Unknown,
            available_physical_mi_b: Quantity::Unknown,
        };
    }
    match (total, available) {
        (Some(total), Some(available)) => MemoryReport {
            total_physical_mi_b: total,
            available_physical_mi_b: available,
        },
        _ => {
            status.mark_incomplete();
            MemoryReport {
                total_physical_mi_b: Quantity::Unknown,
                available_physical_mi_b: Quantity::Unknown,
            }
        }
    }
}

fn normalize_storage(
    value: &ProbeValue<u64>,
    status: &mut ProbeStatusAccumulator,
) -> StorageReport {
    let application_volume_available_mi_b = match value {
        ProbeValue::Known(bytes) => quantity_from_bytes(*bytes).unwrap_or_else(|| {
            status.mark_incomplete();
            Quantity::Unknown
        }),
        _ => Quantity::Unknown,
    };
    StorageReport {
        application_volume_available_mi_b,
    }
}

fn cpu_provider(logical_processor_count: Quantity) -> ProviderReport {
    match logical_processor_count {
        Quantity::Known { .. } => ProviderReport {
            availability: Availability::Available,
            device_class: DeviceClass::Cpu,
            dedicated_memory_mi_b: Quantity::Known { value: 0 },
            available_dedicated_memory_mi_b: Quantity::Known { value: 0 },
            precisions: PrecisionReport {
                float32: Availability::Available,
                float16: Availability::Unknown,
                bfloat16: Availability::Unknown,
                int8: Availability::Unknown,
            },
        },
        Quantity::Unknown => unknown_provider(),
    }
}

fn normalize_snapshot(snapshot: NativeHostSnapshot) -> HostProfileCompatibilityReportV1 {
    if !snapshot.platform_supported {
        return HostProfileCompatibilityReportV1 {
            cuda_compute_capability: CudaComputeCapability::Unknown,
            schema_version: SCHEMA_VERSION,
            probe_status: ProbeStatus::Unavailable,
            platform: snapshot.platform,
            processor: ProcessorReport {
                logical_processor_count: Quantity::Unknown,
            },
            memory: MemoryReport {
                total_physical_mi_b: Quantity::Unknown,
                available_physical_mi_b: Quantity::Unknown,
            },
            storage: StorageReport {
                application_volume_available_mi_b: Quantity::Unknown,
            },
            providers: ProviderReports {
                cpu: unknown_provider(),
                cuda: unknown_provider(),
                directml: unknown_provider(),
                rocm: unknown_provider(),
                metal: unknown_provider(),
            },
        };
    }

    let mut status = ProbeStatusAccumulator::default();
    status.observe_required(&snapshot.logical_processor_count);
    status.observe_required(&snapshot.memory);
    status.observe_required(&snapshot.application_volume_available_bytes);

    let logical_processor_count =
        normalize_processor_count(&snapshot.logical_processor_count, &mut status);
    let memory = normalize_memory(&snapshot.memory, &mut status);
    let storage = normalize_storage(&snapshot.application_volume_available_bytes, &mut status);
    HostProfileCompatibilityReportV1 {
        cuda_compute_capability: CudaComputeCapability::Unknown,
        schema_version: SCHEMA_VERSION,
        probe_status: status.finish(),
        platform: snapshot.platform,
        processor: ProcessorReport {
            logical_processor_count,
        },
        memory,
        storage,
        providers: ProviderReports {
            cpu: cpu_provider(logical_processor_count),
            // The shared v1 report requires all providers. Piper probes only the CPU.
            cuda: unknown_provider(),
            directml: unknown_provider(),
            rocm: unknown_provider(),
            metal: unknown_provider(),
        },
    }
}

#[cfg(windows)]
mod windows_probe;

#[cfg(not(windows))]
struct UnsupportedHostProbe;

#[cfg(not(windows))]
impl HostProbePort for UnsupportedHostProbe {
    fn snapshot(&self) -> NativeHostSnapshot {
        NativeHostSnapshot {
            platform_supported: false,
            platform: PlatformReport {
                operating_system: if cfg!(target_os = "linux") {
                    OperatingSystem::Linux
                } else if cfg!(target_os = "macos") {
                    OperatingSystem::Macos
                } else {
                    OperatingSystem::Other
                },
                architecture: if cfg!(target_arch = "x86_64") {
                    Architecture::X86_64
                } else if cfg!(target_arch = "aarch64") {
                    Architecture::Aarch64
                } else {
                    Architecture::Other
                },
            },
            logical_processor_count: ProbeValue::Unavailable,
            memory: ProbeValue::Unavailable,
            application_volume_available_bytes: ProbeValue::Unavailable,
        }
    }
}

fn detect_host_profile() -> Result<HostProfileCompatibilityReportV1, ProbeBusy> {
    let _guard = ActiveProbeGuard::acquire()?;
    #[cfg(windows)]
    {
        Ok(normalize_snapshot(
            windows_probe::WindowsHostProbe {
                destination: crate::APPLICATION_DATA_ROOT
                    .get()
                    .map(|root| root.as_path()),
            }
            .snapshot(),
        ))
    }
    #[cfg(not(windows))]
    {
        Ok(normalize_snapshot(UnsupportedHostProbe.snapshot()))
    }
}

#[tauri::command]
pub async fn detect_host_profile_compatibility()
-> Result<HostProfileCompatibilityReportV1, &'static str> {
    tauri::async_runtime::spawn_blocking(detect_host_profile)
        .await
        .map_err(|_| "host-profile-probe-internal-failure")?
        .map_err(|ProbeBusy| "host-profile-probe-busy")
}

#[cfg(test)]
mod tests;
