use std::{
    collections::HashSet,
    fs::{self, File},
    io::Read,
    path::{Component, Path, PathBuf},
};

use crate::sha256_hex::encode_sha256;
use serde::Deserialize;
use sha2::{Digest, Sha256};

const PACKAGE_ID: &str = "voxleaf-piper-core-v1";
const RUNTIME_MANIFEST_NAME: &str = "runtime-manifest-v1.json";
const TRUSTED_MANIFEST: &[u8] =
    include_bytes!("../../../../services/tts/release/core/runtime-manifest-v1.json");
const PIPER_SPANISH_PROFILE_ID: &str = "piper-1-4-2-onnx-cpu-es-es-davefx-medium-v1";
const PIPER_ENGLISH_PROFILE_ID: &str = "piper-1-4-2-onnx-cpu-en-us-joe-medium-v1";

#[derive(Clone, Debug, Eq, PartialEq)]
pub(crate) struct PackagedPiperRuntime {
    pub python: PathBuf,
    pub model_root: PathBuf,
    pub site_packages: PathBuf,
    pub runtime_voice: &'static str,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub(crate) enum PackagedCoreError {
    Invalid,
    Unavailable,
    Cancelled,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct RuntimeManifest {
    schema_version: u32,
    package_id: String,
    package_version: String,
    platform: String,
    core_lock_sha256: String,
    runtime: RuntimeConfiguration,
    payload_bytes: u64,
    files: Vec<FileRecord>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct RuntimeConfiguration {
    python_path: String,
    site_packages_path: String,
    service_module: String,
    profiles: Vec<ProfileRecord>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct ProfileRecord {
    language: String,
    model_root: String,
    profile_id: String,
    runtime_voice: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct FileRecord {
    path: String,
    sha256: String,
    size_bytes: u64,
}

pub(crate) fn discover_packaged_piper_runtime(
    profile_id: &str,
    cancelled: impl Fn() -> bool,
) -> Result<Option<PackagedPiperRuntime>, PackagedCoreError> {
    check_cancellation(&cancelled)?;
    #[cfg(test)]
    if let Some(result) = tests::verify_piper_fixture(profile_id, &cancelled) {
        return result.map(Some);
    }
    let executable = std::env::current_exe().map_err(|_| PackagedCoreError::Unavailable)?;
    let executable_root = executable.parent().ok_or(PackagedCoreError::Unavailable)?;
    let package_root = executable_root
        .join("resources")
        .join("tts")
        .join(PACKAGE_ID);
    match package_root.try_exists() {
        Ok(false) => Ok(None),
        Ok(true) => {
            verify_package(&package_root, TRUSTED_MANIFEST, profile_id, &cancelled).map(Some)
        }
        Err(error) => Err(verification_io_error(error)),
    }
}

fn verification_io_error(error: std::io::Error) -> PackagedCoreError {
    use std::io::ErrorKind;
    match error.kind() {
        ErrorKind::NotFound
        | ErrorKind::NotADirectory
        | ErrorKind::IsADirectory
        | ErrorKind::InvalidInput
        | ErrorKind::InvalidFilename => PackagedCoreError::Invalid,
        _ => PackagedCoreError::Unavailable,
    }
}

fn verify_package(
    package_root: &Path,
    trusted_manifest: &[u8],
    profile_id: &str,
    cancelled: &impl Fn() -> bool,
) -> Result<PackagedPiperRuntime, PackagedCoreError> {
    check_cancellation(cancelled)?;
    let manifest_path = package_root.join(RUNTIME_MANIFEST_NAME);
    let mut installed_manifest = Vec::new();
    File::open(&manifest_path)
        .map_err(verification_io_error)?
        .take(trusted_manifest.len() as u64 + 1)
        .read_to_end(&mut installed_manifest)
        .map_err(verification_io_error)?;
    if installed_manifest != trusted_manifest {
        return Err(PackagedCoreError::Invalid);
    }
    let manifest: RuntimeManifest =
        serde_json::from_slice(trusted_manifest).map_err(|_| PackagedCoreError::Invalid)?;
    validate_manifest_authority(&manifest)?;

    let canonical_root = package_root.canonicalize().map_err(verification_io_error)?;
    let expected = manifest
        .files
        .iter()
        .map(|record| record.path.clone())
        .collect::<HashSet<_>>();
    if expected.len() != manifest.files.len() {
        return Err(PackagedCoreError::Invalid);
    }

    let mut actual = HashSet::new();
    collect_files(
        package_root,
        package_root,
        &canonical_root,
        &mut actual,
        cancelled,
    )?;
    actual.remove(RUNTIME_MANIFEST_NAME);
    if actual != expected {
        return Err(PackagedCoreError::Invalid);
    }

    let mut payload_bytes = 0_u64;
    for record in &manifest.files {
        check_cancellation(cancelled)?;
        let relative = safe_relative_path(&record.path)?;
        let path = package_root.join(relative);
        let metadata = fs::symlink_metadata(&path).map_err(verification_io_error)?;
        if !metadata.is_file() || metadata.file_type().is_symlink() {
            return Err(PackagedCoreError::Invalid);
        }
        let canonical = path.canonicalize().map_err(verification_io_error)?;
        if !canonical.starts_with(&canonical_root)
            || metadata.len() != record.size_bytes
            || sha256_file(&path, cancelled)? != record.sha256
        {
            return Err(PackagedCoreError::Invalid);
        }
        payload_bytes = payload_bytes
            .checked_add(record.size_bytes)
            .ok_or(PackagedCoreError::Invalid)?;
    }
    if payload_bytes != manifest.payload_bytes {
        return Err(PackagedCoreError::Invalid);
    }

    let profile = manifest
        .runtime
        .profiles
        .iter()
        .find(|profile| profile.profile_id == profile_id)
        .ok_or(PackagedCoreError::Unavailable)?;
    let runtime_voice = match profile_id {
        PIPER_SPANISH_PROFILE_ID if profile.runtime_voice == "davefx-es" => "davefx-es",
        PIPER_ENGLISH_PROFILE_ID if profile.runtime_voice == "joe-en" => "joe-en",
        _ => return Err(PackagedCoreError::Invalid),
    };
    let python = resolve_required_file(package_root, &manifest.runtime.python_path)?;
    let site_packages = resolve_required_directory(
        package_root,
        &manifest.runtime.site_packages_path,
        &canonical_root,
    )?;
    resolve_required_file(
        package_root,
        &format!(
            "{}/voxleaf_tts/piper_service.py",
            manifest.runtime.site_packages_path
        ),
    )?;
    let model_root =
        resolve_required_directory(package_root, &profile.model_root, &canonical_root)?;
    check_cancellation(cancelled)?;
    Ok(PackagedPiperRuntime {
        python,
        model_root,
        site_packages,
        runtime_voice,
    })
}

fn check_cancellation(cancelled: &impl Fn() -> bool) -> Result<(), PackagedCoreError> {
    if cancelled() {
        Err(PackagedCoreError::Cancelled)
    } else {
        Ok(())
    }
}

fn validate_manifest_authority(manifest: &RuntimeManifest) -> Result<(), PackagedCoreError> {
    if manifest.schema_version != 1
        || manifest.package_id != PACKAGE_ID
        || manifest.package_version != "1"
        || manifest.platform != "windows-x86_64"
        || manifest.core_lock_sha256
            != "7c1440bb5bbb1c80e6fc8486ea357b5734b089f6226a8528d7582cf2ed84726b"
        || manifest.runtime.python_path != "runtime/python.exe"
        || manifest.runtime.site_packages_path != "runtime/Lib/site-packages"
        || manifest.runtime.service_module != "voxleaf_tts.piper_service"
        || manifest.runtime.profiles.len() != 2
    {
        return Err(PackagedCoreError::Invalid);
    }
    let profiles = manifest
        .runtime
        .profiles
        .iter()
        .map(|profile| {
            (
                profile.profile_id.as_str(),
                profile.language.as_str(),
                profile.model_root.as_str(),
                profile.runtime_voice.as_str(),
            )
        })
        .collect::<HashSet<_>>();
    let expected = HashSet::from([
        (PIPER_SPANISH_PROFILE_ID, "es", "voices/es", "davefx-es"),
        (PIPER_ENGLISH_PROFILE_ID, "en", "voices/en", "joe-en"),
    ]);
    if profiles != expected {
        return Err(PackagedCoreError::Invalid);
    }
    Ok(())
}

fn safe_relative_path(value: &str) -> Result<PathBuf, PackagedCoreError> {
    if value.is_empty() || value.contains('\\') || value.contains(':') {
        return Err(PackagedCoreError::Invalid);
    }
    let path = PathBuf::from(value);
    if path.is_absolute()
        || path
            .components()
            .any(|component| !matches!(component, Component::Normal(_)))
    {
        return Err(PackagedCoreError::Invalid);
    }
    Ok(path)
}

fn collect_files(
    root: &Path,
    directory: &Path,
    canonical_root: &Path,
    files: &mut HashSet<String>,
    cancelled: &impl Fn() -> bool,
) -> Result<(), PackagedCoreError> {
    check_cancellation(cancelled)?;
    for entry in fs::read_dir(directory).map_err(verification_io_error)? {
        check_cancellation(cancelled)?;
        let entry = entry.map_err(verification_io_error)?;
        let path = entry.path();
        let metadata = fs::symlink_metadata(&path).map_err(verification_io_error)?;
        if metadata.file_type().is_symlink() {
            return Err(PackagedCoreError::Invalid);
        }
        let canonical = path.canonicalize().map_err(verification_io_error)?;
        if !canonical.starts_with(canonical_root) {
            return Err(PackagedCoreError::Invalid);
        }
        if metadata.is_dir() {
            collect_files(root, &path, canonical_root, files, cancelled)?;
        } else if metadata.is_file() {
            let relative = path
                .strip_prefix(root)
                .map_err(|_| PackagedCoreError::Invalid)?
                .to_string_lossy()
                .replace('\\', "/");
            if !files.insert(relative) {
                return Err(PackagedCoreError::Invalid);
            }
        } else {
            return Err(PackagedCoreError::Invalid);
        }
    }
    Ok(())
}

fn resolve_required_file(root: &Path, relative: &str) -> Result<PathBuf, PackagedCoreError> {
    let path = root.join(safe_relative_path(relative)?);
    if !path.metadata().map_err(verification_io_error)?.is_file() {
        return Err(PackagedCoreError::Invalid);
    }
    path.canonicalize().map_err(verification_io_error)
}

fn resolve_required_directory(
    root: &Path,
    relative: &str,
    canonical_root: &Path,
) -> Result<PathBuf, PackagedCoreError> {
    let path = root.join(safe_relative_path(relative)?);
    let canonical = path.canonicalize().map_err(verification_io_error)?;
    if !canonical
        .metadata()
        .map_err(verification_io_error)?
        .is_dir()
        || !canonical.starts_with(canonical_root)
    {
        return Err(PackagedCoreError::Invalid);
    }
    Ok(canonical)
}

fn sha256_file(path: &Path, cancelled: &impl Fn() -> bool) -> Result<String, PackagedCoreError> {
    check_cancellation(cancelled)?;
    let mut file = File::open(path).map_err(verification_io_error)?;
    let mut digest = Sha256::new();
    let mut buffer = vec![0_u8; 1024 * 1024];
    loop {
        check_cancellation(cancelled)?;
        let read = file.read(&mut buffer).map_err(verification_io_error)?;
        if read == 0 {
            break;
        }
        digest.update(&buffer[..read]);
        #[cfg(test)]
        tests::after_piper_hash_chunk();
    }
    Ok(encode_sha256(digest.finalize()))
}

#[cfg(test)]
mod tests;
#[cfg(all(test, windows))]
pub(crate) use tests::deny_piper_voice_read;
#[cfg(test)]
pub(crate) use tests::with_piper_verification_fixture;
