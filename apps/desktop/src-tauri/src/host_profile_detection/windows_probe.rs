use super::{
    Architecture, HostProbePort, NativeHostSnapshot, NativeMemory, OperatingSystem, PlatformReport,
    ProbeValue,
};
use std::mem::size_of;
use windows::Win32::Foundation::E_ACCESSDENIED;
use windows::Win32::System::SystemInformation::{
    GetNativeSystemInfo, GlobalMemoryStatusEx, MEMORYSTATUSEX, PROCESSOR_ARCHITECTURE_AMD64,
    PROCESSOR_ARCHITECTURE_ARM64, SYSTEM_INFO,
};
use windows::Win32::System::Threading::{ALL_PROCESSOR_GROUPS, GetActiveProcessorCount};

use std::os::windows::ffi::OsStrExt;
use std::path::Path;
use windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;
pub(super) struct WindowsHostProbe<'a> {
    pub(super) destination: Option<&'a Path>,
}

fn classify_error<T>(error: windows::core::Error) -> ProbeValue<T> {
    if error.code() == E_ACCESSDENIED {
        ProbeValue::PermissionDenied
    } else {
        ProbeValue::Unknown
    }
}

fn platform() -> PlatformReport {
    let mut information = SYSTEM_INFO::default();
    unsafe {
        GetNativeSystemInfo(&mut information);
    }
    let architecture = match unsafe { information.Anonymous.Anonymous.wProcessorArchitecture } {
        PROCESSOR_ARCHITECTURE_AMD64 => Architecture::X86_64,
        PROCESSOR_ARCHITECTURE_ARM64 => Architecture::Aarch64,
        _ => Architecture::Other,
    };
    PlatformReport {
        operating_system: OperatingSystem::Windows,
        architecture,
    }
}

fn processor_count() -> ProbeValue<u64> {
    let value = unsafe { GetActiveProcessorCount(ALL_PROCESSOR_GROUPS) };
    if value == 0 {
        ProbeValue::Malformed
    } else {
        ProbeValue::Known(u64::from(value))
    }
}

fn memory() -> ProbeValue<NativeMemory> {
    let mut memory = MEMORYSTATUSEX {
        dwLength: size_of::<MEMORYSTATUSEX>() as u32,
        ..Default::default()
    };
    match unsafe { GlobalMemoryStatusEx(&mut memory) } {
        Ok(()) => ProbeValue::Known(NativeMemory {
            total_bytes: memory.ullTotalPhys,
            available_bytes: memory.ullAvailPhys,
        }),
        Err(error) => classify_error(error),
    }
}
impl WindowsHostProbe<'_> {
    pub(super) fn application_volume(
        &self,
        free_bytes: impl Fn(&Path) -> ProbeValue<u64>,
    ) -> ProbeValue<u64> {
        let Some(mut directory) = self.destination.filter(|path| path.is_absolute()) else {
            return ProbeValue::Unknown;
        };
        loop {
            match std::fs::metadata(directory) {
                Ok(metadata) if metadata.is_dir() => return free_bytes(directory),
                Ok(_) => return ProbeValue::Unknown,
                Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
                    let Some(parent) = directory.parent() else {
                        return ProbeValue::Unknown;
                    };
                    directory = parent;
                }
                Err(error) if error.kind() == std::io::ErrorKind::PermissionDenied => {
                    return ProbeValue::PermissionDenied;
                }
                Err(_) => return ProbeValue::Unknown,
            }
        }
    }
}

fn disk_free_bytes(directory: &Path) -> ProbeValue<u64> {
    let mut wide: Vec<u16> = directory.as_os_str().encode_wide().collect();
    wide.push(0);
    let mut available = 0_u64;
    match unsafe {
        GetDiskFreeSpaceExW(
            windows::core::PCWSTR(wide.as_ptr()),
            Some(&mut available),
            None,
            None,
        )
    } {
        Ok(()) => ProbeValue::Known(available),
        Err(error) => classify_error(error),
    }
}

impl HostProbePort for WindowsHostProbe<'_> {
    fn snapshot(&self) -> NativeHostSnapshot {
        NativeHostSnapshot {
            platform_supported: true,
            platform: platform(),
            logical_processor_count: processor_count(),
            memory: memory(),
            application_volume_available_bytes: self.application_volume(disk_free_bytes),
        }
    }
}
