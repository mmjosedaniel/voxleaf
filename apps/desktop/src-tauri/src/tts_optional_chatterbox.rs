//! Native-owned acquisition and removal for the optional Chatterbox package.
//!
//! The renderer can request only the one reviewed profile identifier. It never
//! provides a URL, archive, hash, executable path, or installation root. The
//! runtime and six official model-data files are separate verified artifacts.

use std::{
    collections::HashSet,
    fs::{self, File},
    io::{Read, Write},
    path::{Component, Path, PathBuf},
    sync::OnceLock,
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, AtomicU64, Ordering},
    },
    time::UNIX_EPOCH,
};

use crate::sha256_hex::encode_sha256;
use crate::tts_service_protocol::TtsChildProtocol;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Manager, State};
use zip::ZipArchive;

mod download_diagnostic;
mod download_transfer;
use download_diagnostic::{
    DownloadAttempt, DownloadDiagnostic, DownloadFailureKind, DownloadStage,
};
use download_transfer::{TransferAbort, TransferResponse};

pub(crate) const PROFILE_ID: &str = "chatterbox-multilingual-v3-cuda-bf16-default-v4";
const PACKAGE_ID: &str = "voxleaf-chatterbox-v9";
const PACKAGE_VERSION: &str = "9";
const RUNTIME_MANIFEST_NAME: &str = "runtime-manifest-v9.json";
// Derive the repository from a complete published asset URL.
const FIRST_RUNTIME_PART_URL: &str = "https://github.com/mmjosedaniel/voxleaf/releases/download/chatterbox-runtime-v9/voxleaf-chatterbox-runtime-v9.zip.part-001";
const RELEASE_ASSET_PATH: &str = "/releases/download/";
// Published v2 correction identities are historical authority. Current shared
// schema generation must not change which retained v2 package can be removed.
const GENERATED_RUNTIME_FILES: [(&str, u64, &str); 2] = [
    (
        "runtime/Lib/site-packages/voxleaf_tts/generated/__init__.py",
        62,
        "17a64d50b529456f687df12500bd11c344b421ca33d87e3aedc21c1cdad14033",
    ),
    (
        "runtime/Lib/site-packages/voxleaf_tts/generated/protocol_schemas.py",
        37_039,
        "6a00feebccaf7584f8304bd796661790c90efaa30b641b96d20fcd858a5f8650",
    ),
];
const MODEL_REVISION: &str = "5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18";
const MODEL_DOWNLOAD_BASE: &str = "https://huggingface.co/ResembleAI/chatterbox/resolve/5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18/";
const CHATTERBOX_SOURCE: &str =
    "https://github.com/resemble-ai/chatterbox/tree/5de7a54aa4e5e2baadb0182dde554908b48b85c2";
const MODEL_CARD_SOURCE: &str =
    "https://huggingface.co/ResembleAI/chatterbox/tree/5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18";
const PERTH_SOURCE: &str =
    "https://github.com/resemble-ai/Perth/tree/ce86c49d029f42272c1902eccb675556b9ed2330";
const LEGACY_PERTH_SOURCE: &str =
    "https://github.com/resemble-ai/perth/tree/ce86c2b567491eef3108ed3c137bd7bf1ddda52e";
const MANIFEST_BYTES: &[u8] = include_bytes!(
    "../../../../services/tts/release/optional/chatterbox/optional-package-manifest-v9.json"
);
const COPY_BUFFER_BYTES: usize = 1024 * 1024;
const MODEL_DOWNLOAD_BYTES: u64 = 3_208_951_924;
const MODEL_FILES: [(&str, u64, &str); 6] = [
    (
        "t3_mtl23ls_v3.safetensors",
        2_143_989_928,
        "5abca8321ede76f8e61f1cc0d19aea6c946b28871017ce8726f8a69203f05953",
    ),
    (
        "s3gen.pt",
        1_057_165_844,
        "9b9ff07e60b20c136e2b1b3d7563a24604e8d2c4c267888d1ee929dd0151d2a3",
    ),
    (
        "ve.pt",
        5_698_626,
        "4b16d836bc598509860f6fa068165a8bb5e9ac84f05582dfcf278a5a372879f1",
    ),
    (
        "conds.pt",
        107_374,
        "6552d70568833628ba019c6b03459e77fe71ca197d5c560cef9411bee9d87f4e",
    ),
    (
        "grapheme_mtl_merged_expanded_v1.json",
        69_989,
        "69632f47220a788a52ce2661d096453c5655e9bf25289d89a8d832c46ee07dbf",
    ),
    (
        "Cangjie5_TC.json",
        1_920_163,
        "7073fd9de919443ae88e0bd2449917a65fe54898a4413ed1edcc4b67f28bce8c",
    ),
];
static APPLICATION_DATA_ROOT: OnceLock<PathBuf> = OnceLock::new();

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum OptionalProfileState {
    Absent,
    Confirming,
    Downloading,
    Verifying,
    Installed,
    Failed,
    Removing,
    Withheld,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct OptionalProfileSnapshot {
    pub profile_id: &'static str,
    pub state: OptionalProfileState,
    pub download_bytes: Option<u64>,
    pub downloaded_bytes: u64,
    pub installed_bytes: Option<u64>,
    pub temporary_bytes: Option<u64>,
    pub minimum_free_bytes: Option<u64>,
    pub cold_start_seconds: Option<u64>,
    pub minimum_logical_processors: u64,
    pub minimum_total_ram_mi_b: u64,
    pub minimum_available_ram_mi_b: u64,
    pub measured_peak_dedicated_vram_mi_b: u64,
    pub minimum_total_dedicated_vram_mi_b: u64,
    pub minimum_available_dedicated_vram_mi_b: u64,
    pub recommended_total_dedicated_vram_mi_b: u64,
    pub license_summary: &'static str,
    pub failure: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub removal_supported: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub confirmation_id: Option<String>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct OptionalPackageManifest {
    schema_version: u8,
    availability: String,
    identity: OptionalIdentity,
    languages: Vec<String>,
    layout: OptionalLayout,
    licences: OptionalLicences,
    limits: AcquisitionLimits,
    measurements: Option<AcquisitionMeasurements>,
    model_artifacts: Vec<ModelArtifact>,
    requirements: OptionalRequirements,
    provenance: OptionalProvenance,
    runtime: OptionalRuntime,
    withholding_reason: Option<String>,
    runtime_artifact: Option<RuntimeArtifact>,
    runtime_correction: Option<RuntimeCorrection>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct OptionalIdentity {
    profile_id: String,
    package_version: String,
    engine_version: String,
    model_id: String,
    model_revision: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct OptionalLayout {
    root: String,
    staging: String,
    installed: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct OptionalLicences {
    chatterbox: String,
    model: String,
    default_conditioning: String,
    perth: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct OptionalRequirements {
    platform: String,
    provider: String,
    precision: String,
    minimum_logical_processors: u64,
    minimum_total_ram_mi_b: u64,
    minimum_available_ram_mi_b: u64,
    measured_peak_dedicated_vram_mi_b: u64,
    minimum_total_dedicated_vram_mi_b: u64,
    minimum_available_dedicated_vram_mi_b: u64,
    recommended_total_dedicated_vram_mi_b: u64,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct OptionalProvenance {
    chatterbox_source: String,
    model_card: String,
    perth_source: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct OptionalRuntime {
    adapter_sha256: String,
    service_sha256: String,
    torch_version: String,
    dependency_lock: LockedDependency,
    release_tag: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct LockedDependency {
    path: String,
    sha256: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct AcquisitionLimits {
    maximum_concurrency: u64,
    maximum_installed_bytes: u64,
    maximum_redirects: usize,
    maximum_runtime_archive_bytes: u64,
    maximum_runtime_installed_bytes: u64,
    maximum_runtime_part_bytes: u64,
    maximum_runtime_parts: usize,
    maximum_staging_bytes: u64,
    maximum_transfer_bytes: u64,
    maximum_user_disclosed_free_bytes: u64,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct AcquisitionMeasurements {
    cold_start_seconds: u64,
    download_bytes: u64,
    installed_bytes: u64,
    minimum_free_bytes: u64,
    temporary_bytes: u64,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct ModelArtifact {
    filename: String,
    url: String,
    sha256: String,
    download_bytes: u64,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct RuntimePart {
    filename: String,
    url: String,
    sha256: String,
    download_bytes: u64,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct RuntimeArtifact {
    archive_sha256: String,
    installed_bytes: u64,
    parts: Vec<RuntimePart>,
    runtime_manifest_sha256: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct RuntimeCorrection {
    accepted_runtime_manifest_sha256: String,
    files: Vec<RuntimeCorrectionFile>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct RuntimeCorrectionFile {
    path: String,
    sha256: String,
    size_bytes: u64,
}

trait DownloadIdentity {
    fn url(&self) -> &str;
    fn sha256(&self) -> &str;
    fn download_bytes(&self) -> u64;
}

impl DownloadIdentity for ModelArtifact {
    fn url(&self) -> &str {
        &self.url
    }

    fn sha256(&self) -> &str {
        &self.sha256
    }

    fn download_bytes(&self) -> u64 {
        self.download_bytes
    }
}

impl DownloadIdentity for RuntimePart {
    fn url(&self) -> &str {
        &self.url
    }

    fn sha256(&self) -> &str {
        &self.sha256
    }

    fn download_bytes(&self) -> u64 {
        self.download_bytes
    }
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct InstalledRuntimeManifest {
    schema_version: u8,
    package_id: String,
    package_version: String,
    profile_id: String,
    python_path: String,
    site_packages_path: String,
    model_root: String,
    service_module: String,
    files: Vec<RuntimeFile>,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct RuntimeFile {
    path: String,
    sha256: String,
    size_bytes: u64,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub(crate) struct InstalledChatterboxRuntime {
    pub python: PathBuf,
    pub model_root: PathBuf,
    pub site_packages: PathBuf,
    pub numba_cache_root: PathBuf,
    pub protocol: TtsChildProtocol,
}

#[derive(Clone, Debug, Eq, PartialEq)]
struct VerifiedRuntimeReceipt {
    canonical_root: PathBuf,
    authority_key: String,
    tree_stamp: String,
    runtime: InstalledChatterboxRuntime,
}

static VERIFIED_RUNTIME_RECEIPT: OnceLock<Mutex<Option<VerifiedRuntimeReceipt>>> = OnceLock::new();
static INSTALLED_RUNTIME_LOCK: OnceLock<Mutex<()>> = OnceLock::new();

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub(crate) enum OptionalProfileError {
    Invalid,
    Unavailable,
    Busy,
    Cancelled,
    InsufficientSpace,
    IncompatibleHost,
    DownloadFailed,
    VerificationFailed,
    CleanupFailed,
}

impl OptionalProfileError {
    fn code(self) -> &'static str {
        match self {
            Self::Invalid | Self::VerificationFailed => "tts-optional-profile-invalid",
            Self::Unavailable => "tts-optional-profile-unavailable",
            Self::Busy => "tts-optional-profile-busy",
            Self::Cancelled => "tts-optional-profile-cancelled",
            Self::InsufficientSpace => "tts-optional-profile-insufficient-space",
            Self::IncompatibleHost => "tts-optional-profile-incompatible-host",
            Self::DownloadFailed => "tts-optional-profile-download-failed",
            Self::CleanupFailed => "tts-optional-profile-cleanup-failed",
        }
    }
}

// Current application policy (ADR-0068), above the immutable package floor.
// Parity with the renderer registry/authority is asserted by EFC-06 tests.
const CHATTERBOX_MEASURED_PEAK_RAM_MIB: u64 = 4_994;
const RAM_RESERVE_MINIMUM_MIB: u64 = 2_048;
const RAM_RESERVE_PERCENT: u64 = 25;

fn effective_available_ram_mib(requirements: &OptionalRequirements) -> u64 {
    let reserve = RAM_RESERVE_MINIMUM_MIB
        .max((CHATTERBOX_MEASURED_PEAK_RAM_MIB * RAM_RESERVE_PERCENT).div_ceil(100));
    requirements
        .minimum_available_ram_mi_b
        .max(CHATTERBOX_MEASURED_PEAK_RAM_MIB + reserve)
}

fn host_is_admitted(manifest: &OptionalPackageManifest) -> Result<bool, OptionalProfileError> {
    let requirements = &manifest.requirements;
    crate::host_profile_detection::optional_cuda_bf16_profile_admitted(
        requirements.minimum_logical_processors,
        requirements.minimum_total_ram_mi_b,
        effective_available_ram_mib(requirements),
        requirements.minimum_total_dedicated_vram_mi_b,
        requirements.minimum_available_dedicated_vram_mi_b,
    )
    .map_err(|_| OptionalProfileError::Busy)
}

#[derive(Default)]
struct Operation {
    worker_active: bool,
    state: Option<OptionalProfileState>,
    downloaded_bytes: u64,
    failure: Option<&'static str>,
    cancellation: Option<Arc<AtomicBool>>,
    confirmation_id: Option<String>,
    post_commit_cleanup: Option<(PathBuf, String)>,
    installed_verified: bool,
    staging_reconciliation_failed: bool,
}

#[derive(Default)]
pub(crate) struct OptionalChatterboxManager {
    operation: Mutex<Operation>,
    confirmation_counter: AtomicU64,
    last_download_error: Mutex<Option<DownloadDiagnostic>>,
    transfer_abort: TransferAbort,
}

fn exact_manifest() -> Result<OptionalPackageManifest, OptionalProfileError> {
    let manifest = serde_json::from_slice::<OptionalPackageManifest>(MANIFEST_BYTES)
        .map_err(|_| OptionalProfileError::Invalid)?;
    validate_manifest(&manifest)?;
    Ok(manifest)
}

fn validate_sha256(value: &str) -> bool {
    value.len() == 64
        && value
            .bytes()
            .all(|byte| byte.is_ascii_hexdigit() && !byte.is_ascii_uppercase())
}

fn validate_manifest(manifest: &OptionalPackageManifest) -> Result<(), OptionalProfileError> {
    validate_manifest_version(manifest, PACKAGE_VERSION)
}

fn validate_manifest_version(
    manifest: &OptionalPackageManifest,
    version: &str,
) -> Result<(), OptionalProfileError> {
    let identity = &manifest.identity;
    let requirements = &manifest.requirements;
    let runtime = &manifest.runtime;
    let limits = &manifest.limits;
    let (perth, lock_path, lock_hash) = match version {
        "2" => (
            LEGACY_PERTH_SOURCE,
            "services/tts/release/profiles/chatterbox/requirements.lock",
            "a0dedaff6d4a0548d59dc5b1a7d0c1940f9f9bb4afeb556deba90eee481a393a",
        ),
        // This authority is only a source for the isolated v8 candidate.
        "7" => (
            LEGACY_PERTH_SOURCE,
            "services/tts/release/profiles/chatterbox-v7/requirements.lock",
            "f9f3f707ae6ccb5d4a93919fad4265be70ed69dc2d93064f2384ba4f78565aed",
        ),
        PACKAGE_VERSION => (
            PERTH_SOURCE,
            "services/tts/release/profiles/chatterbox-v9/requirements.lock",
            "9e8384b06fe11075d463e5bd8058478648634cb66fff38111caebe40452843b1",
        ),
        _ => return Err(OptionalProfileError::Invalid),
    };
    if manifest.schema_version != 2
        || !matches!(manifest.availability.as_str(), "withheld" | "downloadable")
        || identity.profile_id != PROFILE_ID
        || identity.package_version != version
        || identity.engine_version != "0.1.7"
        || identity.model_id != "ResembleAI/chatterbox"
        || identity.model_revision != MODEL_REVISION
        || manifest.languages.as_slice() != ["en".to_owned(), "es".to_owned()]
        || manifest.layout.root != "app-local-data/tts"
        || manifest.layout.staging != format!("staging/{PROFILE_ID}/operation")
        || manifest.layout.installed != format!("cb/{version}")
        || ![
            &manifest.licences.chatterbox,
            &manifest.licences.model,
            &manifest.licences.default_conditioning,
            &manifest.licences.perth,
        ]
        .iter()
        .all(|licence| licence.as_str() == "MIT")
        || requirements.platform != "windows-x86_64"
        || requirements.provider != "cuda"
        || requirements.precision != "bfloat16"
        || requirements.minimum_logical_processors != 8
        || requirements.minimum_total_ram_mi_b != 24_576
        || requirements.minimum_available_ram_mi_b != 4_096
        || requirements.measured_peak_dedicated_vram_mi_b != 3_644
        || requirements.minimum_total_dedicated_vram_mi_b != 5_632
        || requirements.minimum_available_dedicated_vram_mi_b != 4_668
        || requirements.recommended_total_dedicated_vram_mi_b != 7_680
        || manifest.provenance.chatterbox_source != CHATTERBOX_SOURCE
        || manifest.provenance.model_card != MODEL_CARD_SOURCE
        || manifest.provenance.perth_source != perth
        || !validate_sha256(&runtime.adapter_sha256)
        || !validate_sha256(&runtime.service_sha256)
        || runtime.torch_version != "2.9.1+cu128"
        || runtime.release_tag != format!("chatterbox-runtime-v{version}")
        || runtime.dependency_lock.path != lock_path
        || runtime.dependency_lock.sha256 != lock_hash
        || limits.maximum_concurrency != 1
        || limits.maximum_redirects != 2
        || limits.maximum_runtime_part_bytes != 1_900_000_000
        || limits.maximum_runtime_parts != 4
        || limits.maximum_runtime_archive_bytes != 5_500_000_000
        || limits.maximum_runtime_installed_bytes != 5_500_000_000
        || limits.maximum_transfer_bytes != 9_000_000_000
        || limits.maximum_installed_bytes != 9_000_000_000
        || limits.maximum_staging_bytes != 15_000_000_000
        || limits.maximum_user_disclosed_free_bytes != 20_000_000_000
        || !match (version, &manifest.runtime_correction) {
            ("7" | PACKAGE_VERSION, None) => true,
            ("2", Some(correction)) => validate_runtime_correction(correction),
            _ => false,
        }
    {
        return Err(OptionalProfileError::Invalid);
    }
    if manifest.model_artifacts.len() != MODEL_FILES.len() {
        return Err(OptionalProfileError::Invalid);
    }
    for (artifact, (filename, bytes, sha256)) in manifest.model_artifacts.iter().zip(MODEL_FILES) {
        if artifact.filename != filename
            || artifact.download_bytes != bytes
            || artifact.sha256 != sha256
            || artifact.url != format!("{MODEL_DOWNLOAD_BASE}{filename}")
        {
            return Err(OptionalProfileError::Invalid);
        }
    }
    match (
        &manifest.availability[..],
        &manifest.runtime_artifact,
        &manifest.measurements,
        &manifest.withholding_reason,
    ) {
        ("withheld", None, None, Some(reason)) if reason == "runtime-artifacts-not-published" => {
            Ok(())
        }
        ("withheld", Some(runtime_artifact), None, Some(reason))
            if reason == "clean-host-validation-pending"
                && validate_runtime_artifact(runtime_artifact, limits, version) =>
        {
            Ok(())
        }
        ("downloadable", Some(runtime_artifact), Some(measurements), None)
            if validate_runtime_artifact(runtime_artifact, limits, version)
                && validate_measurements(manifest, runtime_artifact, measurements) =>
        {
            Ok(())
        }
        _ => Err(OptionalProfileError::Invalid),
    }
}

fn validate_runtime_correction(correction: &RuntimeCorrection) -> bool {
    correction.accepted_runtime_manifest_sha256
        == "cb5055580a28a0c97e50535a8317ea506081230b70e0099d8fe0194591e1c635"
        && correction.files.len() == GENERATED_RUNTIME_FILES.len()
        && correction.files.iter().zip(GENERATED_RUNTIME_FILES).all(
            |(record, (path, size, sha256))| {
                record.path == path && record.size_bytes == size && record.sha256 == sha256
            },
        )
}

fn validate_runtime_artifact(
    artifact: &RuntimeArtifact,
    limits: &AcquisitionLimits,
    version: &str,
) -> bool {
    if artifact.parts.is_empty()
        || artifact.parts.len() > limits.maximum_runtime_parts
        || artifact.installed_bytes == 0
        || artifact.installed_bytes > limits.maximum_runtime_installed_bytes
        || !validate_sha256(&artifact.archive_sha256)
        || !validate_sha256(&artifact.runtime_manifest_sha256)
    {
        return false;
    }
    let Some((expected_repository, _)) = FIRST_RUNTIME_PART_URL.split_once(RELEASE_ASSET_PATH)
    else {
        return false;
    };
    let expected_release = format!("chatterbox-runtime-v{version}");
    let mut total = 0_u64;
    for (index, part) in artifact.parts.iter().enumerate() {
        let expected_filename = format!(
            "voxleaf-chatterbox-runtime-v{version}.zip.part-{:03}",
            index + 1
        );
        let (repository, asset_path) = part.url.split_once(RELEASE_ASSET_PATH).unwrap_or_default();
        let (release, filename) = asset_path.split_once('/').unwrap_or_default();
        if part.filename != expected_filename
            || repository != expected_repository
            || release != expected_release
            || filename != expected_filename
            || part.download_bytes == 0
            || part.download_bytes > limits.maximum_runtime_part_bytes
            || !validate_sha256(&part.sha256)
        {
            return false;
        }
        total = match total.checked_add(part.download_bytes) {
            Some(value) => value,
            None => return false,
        };
    }
    total <= limits.maximum_runtime_archive_bytes
}

fn validate_measurements(
    manifest: &OptionalPackageManifest,
    runtime: &RuntimeArtifact,
    measurements: &AcquisitionMeasurements,
) -> bool {
    let runtime_download = runtime
        .parts
        .iter()
        .map(|part| part.download_bytes)
        .sum::<u64>();
    measurements.download_bytes == runtime_download + MODEL_DOWNLOAD_BYTES
        && measurements.download_bytes <= manifest.limits.maximum_transfer_bytes
        && measurements.installed_bytes == runtime.installed_bytes + MODEL_DOWNLOAD_BYTES
        && measurements.installed_bytes <= manifest.limits.maximum_installed_bytes
        && measurements.temporary_bytes >= measurements.download_bytes
        && measurements.temporary_bytes <= manifest.limits.maximum_staging_bytes
        && measurements.minimum_free_bytes >= measurements.temporary_bytes
        && measurements.minimum_free_bytes <= manifest.limits.maximum_user_disclosed_free_bytes
        && measurements.cold_start_seconds > 0
}

fn snapshot_from(
    manifest: &OptionalPackageManifest,
    state: OptionalProfileState,
    downloaded_bytes: u64,
    failure: Option<&'static str>,
) -> OptionalProfileSnapshot {
    let measurements = manifest.measurements.as_ref();
    let requirements = &manifest.requirements;
    let installed_bytes = (state != OptionalProfileState::Failed)
        .then(|| measurements.map(|value| value.installed_bytes))
        .flatten();
    OptionalProfileSnapshot {
        profile_id: PROFILE_ID,
        state,
        download_bytes: measurements.map(|value| value.download_bytes),
        downloaded_bytes,
        installed_bytes,
        temporary_bytes: measurements.map(|value| value.temporary_bytes),
        minimum_free_bytes: measurements.map(|value| value.minimum_free_bytes),
        cold_start_seconds: measurements.map(|value| value.cold_start_seconds),
        minimum_logical_processors: requirements.minimum_logical_processors,
        minimum_total_ram_mi_b: requirements.minimum_total_ram_mi_b,
        minimum_available_ram_mi_b: effective_available_ram_mib(requirements),
        measured_peak_dedicated_vram_mi_b: requirements.measured_peak_dedicated_vram_mi_b,
        minimum_total_dedicated_vram_mi_b: requirements.minimum_total_dedicated_vram_mi_b,
        minimum_available_dedicated_vram_mi_b: requirements.minimum_available_dedicated_vram_mi_b,
        recommended_total_dedicated_vram_mi_b: requirements.recommended_total_dedicated_vram_mi_b,
        license_summary: "Chatterbox, its reviewed model/default conditioning, and PerTh are MIT-licensed.",
        failure,
        removal_supported: None,
        confirmation_id: None,
    }
}

fn safe_relative_path(value: &str) -> Result<PathBuf, OptionalProfileError> {
    if value.is_empty() || value.contains('\\') || value.contains(':') {
        return Err(OptionalProfileError::Invalid);
    }
    let path = PathBuf::from(value);
    if path.is_absolute()
        || path
            .components()
            .any(|component| !matches!(component, Component::Normal(_)))
    {
        return Err(OptionalProfileError::Invalid);
    }
    Ok(path)
}

fn copy_buffer() -> Vec<u8> {
    vec![0_u8; COPY_BUFFER_BYTES]
}

fn sha256_file(path: &Path) -> Result<String, OptionalProfileError> {
    #[cfg(test)]
    tests::run_hash_hook();
    let mut file = File::open(path).map_err(|_| OptionalProfileError::VerificationFailed)?;
    let mut digest = Sha256::new();
    let mut buffer = copy_buffer();
    loop {
        let read = file
            .read(&mut buffer)
            .map_err(|_| OptionalProfileError::VerificationFailed)?;
        if read == 0 {
            return Ok(encode_sha256(digest.finalize()));
        }
        digest.update(&buffer[..read]);
    }
}

fn sha256_file_cancelled(
    path: &Path,
    cancelled: &AtomicBool,
) -> Result<String, OptionalProfileError> {
    #[cfg(test)]
    tests::run_hash_hook();
    let mut file = File::open(path).map_err(|_| OptionalProfileError::VerificationFailed)?;
    let mut digest = Sha256::new();
    let mut buffer = copy_buffer();
    loop {
        if cancelled.load(Ordering::Acquire) {
            return Err(OptionalProfileError::Cancelled);
        }
        let read = file
            .read(&mut buffer)
            .map_err(|_| OptionalProfileError::VerificationFailed)?;
        if read == 0 {
            return Ok(encode_sha256(digest.finalize()));
        }
        digest.update(&buffer[..read]);
    }
}

fn profile_root(root: &Path) -> PathBuf {
    root.join("cb")
}

fn package_root(root: &Path) -> PathBuf {
    profile_root(root).join(PACKAGE_VERSION)
}

fn legacy_package_root(root: &Path) -> PathBuf {
    root.join("profiles").join(PROFILE_ID).join("2")
}

fn retained_package_root(root: &Path) -> PathBuf {
    profile_root(root).join("2")
}

fn retained_v3_package_root(root: &Path) -> PathBuf {
    profile_root(root).join("3")
}

fn retained_v5_package_root(root: &Path) -> PathBuf {
    profile_root(root).join("5")
}

fn retained_v6_package_root(root: &Path) -> PathBuf {
    profile_root(root).join("6")
}

fn retained_v7_package_root(root: &Path) -> PathBuf {
    profile_root(root).join("7")
}

fn promotion_backup_root(root: &Path) -> PathBuf {
    profile_root(root).join(".previous")
}

// Only an explicit NotFound proves absence; inaccessible or dangling entries
// must remain discoverable and must fail closed during removal.
fn owned_path_metadata(path: &Path) -> std::io::Result<fs::Metadata> {
    #[cfg(test)]
    {
        tests::owned_path_metadata(path)
    }
    #[cfg(not(test))]
    {
        fs::symlink_metadata(path)
    }
}

fn owned_path_present(path: &Path) -> bool {
    !matches!(owned_path_metadata(path), Err(error) if error.kind() == std::io::ErrorKind::NotFound)
}

fn retained_package_exists(root: &Path) -> bool {
    owned_path_present(&promotion_backup_root(root))
        || owned_path_present(&profile_root(root).join("cache"))
        || owned_path_present(&retained_v7_package_root(root))
        || owned_path_present(&retained_v6_package_root(root))
        || owned_path_present(&retained_v5_package_root(root))
        || owned_path_present(&retained_v3_package_root(root))
        || owned_path_present(&retained_package_root(root))
        || owned_path_present(&legacy_package_root(root))
}

fn runtime_manifest_name(manifest: &OptionalPackageManifest) -> String {
    if manifest.identity.package_version == PACKAGE_VERSION {
        RUNTIME_MANIFEST_NAME.to_owned()
    } else {
        format!(
            "runtime-manifest-v{}.json",
            manifest.identity.package_version
        )
    }
}

fn staging_root(root: &Path) -> PathBuf {
    root.join("staging").join(PROFILE_ID)
}

fn canonical_managed_root(root: &Path) -> Result<PathBuf, OptionalProfileError> {
    let metadata =
        fs::symlink_metadata(root).map_err(|_| OptionalProfileError::VerificationFailed)?;
    if is_symlink_or_reparse_point(&metadata) || !metadata.is_dir() {
        return Err(OptionalProfileError::VerificationFailed);
    }
    root.canonicalize()
        .map_err(|_| OptionalProfileError::VerificationFailed)
}

fn canonical_contained_directory(
    root: &Path,
    directory: &Path,
) -> Result<PathBuf, OptionalProfileError> {
    let canonical_root = canonical_managed_root(root)?;
    let metadata =
        fs::symlink_metadata(directory).map_err(|_| OptionalProfileError::VerificationFailed)?;
    if is_symlink_or_reparse_point(&metadata) || !metadata.is_dir() {
        return Err(OptionalProfileError::VerificationFailed);
    }
    let canonical = directory
        .canonicalize()
        .map_err(|_| OptionalProfileError::VerificationFailed)?;
    if !canonical.starts_with(canonical_root) {
        return Err(OptionalProfileError::VerificationFailed);
    }
    Ok(canonical)
}

fn remove_contained_directory(root: &Path, directory: &Path) -> Result<(), OptionalProfileError> {
    if !owned_path_present(directory) {
        return Ok(());
    }
    canonical_contained_directory(root, directory)?;
    fs::remove_dir_all(directory).map_err(|_| OptionalProfileError::CleanupFailed)
}

fn verify_owned_removal_chain(root: &Path, directory: &Path) -> Result<bool, OptionalProfileError> {
    let relative = directory
        .strip_prefix(root)
        .map_err(|_| OptionalProfileError::VerificationFailed)?;
    let mut components = relative.components();
    let mut current = root.to_path_buf();
    loop {
        match owned_path_metadata(&current) {
            Ok(metadata) if metadata.is_dir() && !is_symlink_or_reparse_point(&metadata) => {}
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(false),
            _ => return Err(OptionalProfileError::VerificationFailed),
        }
        match components.next() {
            Some(std::path::Component::Normal(name)) => current.push(name),
            None => break,
            _ => return Err(OptionalProfileError::VerificationFailed),
        }
    }
    canonical_contained_directory(root, directory)?;
    Ok(true)
}

fn clean_staging(root: &Path) -> Result<(), OptionalProfileError> {
    let staging = staging_root(root);
    if verify_owned_removal_chain(root, &staging)? {
        fs::remove_dir_all(staging).map_err(|_| OptionalProfileError::CleanupFailed)?;
    }
    Ok(())
}

fn validate_backup_tree(directory: &Path, depth: usize) -> Result<(), OptionalProfileError> {
    if depth > 128 {
        return Err(OptionalProfileError::VerificationFailed);
    }
    for entry in fs::read_dir(directory).map_err(|_| OptionalProfileError::VerificationFailed)? {
        let path = entry
            .map_err(|_| OptionalProfileError::VerificationFailed)?
            .path();
        let metadata =
            fs::symlink_metadata(&path).map_err(|_| OptionalProfileError::VerificationFailed)?;
        if is_symlink_or_reparse_point(&metadata) {
            return Err(OptionalProfileError::VerificationFailed);
        }
        if metadata.is_dir() {
            validate_backup_tree(&path, depth + 1)?;
        } else if !metadata.is_file() {
            return Err(OptionalProfileError::VerificationFailed);
        }
    }
    Ok(())
}

fn remove_promotion_backup(root: &Path) -> Result<(), OptionalProfileError> {
    let backup = promotion_backup_root(root);
    if !owned_path_present(&backup) {
        return Ok(());
    }
    canonical_contained_directory(root, &profile_root(root))?;
    canonical_contained_directory(root, &backup)?;
    validate_backup_tree(&backup, 0)?;
    fs::remove_dir_all(&backup).map_err(|_| OptionalProfileError::CleanupFailed)
}

fn is_symlink_or_reparse_point(metadata: &fs::Metadata) -> bool {
    if metadata.file_type().is_symlink() {
        return true;
    }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x0400;
        metadata.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0
    }
    #[cfg(not(windows))]
    false
}

fn collect_files(
    root: &Path,
    directory: &Path,
    canonical_root: &Path,
    files: &mut HashSet<String>,
    cancellation: Option<&AtomicBool>,
) -> Result<(), OptionalProfileError> {
    for entry in fs::read_dir(directory).map_err(|_| OptionalProfileError::VerificationFailed)? {
        check_acquisition_cancellation(cancellation)?;
        let entry = entry.map_err(|_| OptionalProfileError::VerificationFailed)?;
        let path = entry.path();
        let metadata =
            fs::symlink_metadata(&path).map_err(|_| OptionalProfileError::VerificationFailed)?;
        if is_symlink_or_reparse_point(&metadata) {
            return Err(OptionalProfileError::VerificationFailed);
        }
        let canonical = path
            .canonicalize()
            .map_err(|_| OptionalProfileError::VerificationFailed)?;
        if !canonical.starts_with(canonical_root) {
            return Err(OptionalProfileError::VerificationFailed);
        }
        if metadata.is_dir() {
            collect_files(root, &path, canonical_root, files, cancellation)?;
        } else if metadata.is_file() {
            let relative = path
                .strip_prefix(root)
                .map_err(|_| OptionalProfileError::VerificationFailed)?
                .to_string_lossy()
                .replace('\\', "/");
            if !files.insert(relative) {
                return Err(OptionalProfileError::VerificationFailed);
            }
        } else {
            return Err(OptionalProfileError::VerificationFailed);
        }
    }
    Ok(())
}

fn verified_runtime_receipt() -> &'static Mutex<Option<VerifiedRuntimeReceipt>> {
    VERIFIED_RUNTIME_RECEIPT.get_or_init(|| Mutex::new(None))
}

fn with_installed_runtime_lock<T>(
    operation: impl FnOnce() -> Result<T, OptionalProfileError>,
) -> Result<T, OptionalProfileError> {
    let _guard = lock_installed_runtime(None)?;
    operation()
}

fn lock_installed_runtime(
    cancellation: Option<&AtomicBool>,
) -> Result<std::sync::MutexGuard<'static, ()>, OptionalProfileError> {
    let lock = INSTALLED_RUNTIME_LOCK.get_or_init(|| Mutex::new(()));
    if cancellation.is_none() {
        return lock.lock().map_err(|_| OptionalProfileError::Unavailable);
    }

    // An owned start must be able to release supervisor admission while
    // installation or another discovery still owns the package.
    loop {
        check_acquisition_cancellation(cancellation)?;
        match lock.try_lock() {
            Ok(guard) => {
                check_acquisition_cancellation(cancellation)?;
                return Ok(guard);
            }
            Err(std::sync::TryLockError::WouldBlock) => {
                #[cfg(test)]
                tests::notify_lock_wait();
                std::thread::sleep(std::time::Duration::from_millis(10));
            }
            Err(std::sync::TryLockError::Poisoned(_)) => {
                return Err(OptionalProfileError::Unavailable);
            }
        }
    }
}

fn invalidate_verified_runtime_receipt() {
    if let Ok(mut receipt) = verified_runtime_receipt().lock() {
        *receipt = None;
    }
}

fn update_receipt_hash(hasher: &mut Sha256, value: &[u8]) {
    hasher.update((value.len() as u64).to_le_bytes());
    hasher.update(value);
}

fn runtime_authority_key(
    manifest_authority: &OptionalPackageManifest,
) -> Result<String, OptionalProfileError> {
    let runtime_authority = manifest_authority
        .runtime_artifact
        .as_ref()
        .ok_or(OptionalProfileError::VerificationFailed)?;
    let mut hasher = Sha256::new();
    for value in [
        PACKAGE_ID,
        PACKAGE_VERSION,
        PROFILE_ID,
        runtime_authority.runtime_manifest_sha256.as_str(),
    ] {
        update_receipt_hash(&mut hasher, value.as_bytes());
    }
    for artifact in &manifest_authority.model_artifacts {
        update_receipt_hash(&mut hasher, artifact.filename.as_bytes());
        update_receipt_hash(&mut hasher, artifact.sha256.as_bytes());
        update_receipt_hash(&mut hasher, &artifact.download_bytes.to_le_bytes());
    }
    Ok(encode_sha256(hasher.finalize()))
}

fn collect_runtime_tree_stamp(
    root: &Path,
    directory: &Path,
    canonical_root: &Path,
    records: &mut Vec<(String, u64, u64, u32)>,
    cancellation: Option<&AtomicBool>,
) -> Result<(), OptionalProfileError> {
    for entry in fs::read_dir(directory).map_err(|_| OptionalProfileError::VerificationFailed)? {
        check_acquisition_cancellation(cancellation)?;
        let entry = entry.map_err(|_| OptionalProfileError::VerificationFailed)?;
        let path = entry.path();
        let metadata =
            fs::symlink_metadata(&path).map_err(|_| OptionalProfileError::VerificationFailed)?;
        if is_symlink_or_reparse_point(&metadata) {
            return Err(OptionalProfileError::VerificationFailed);
        }
        let canonical = path
            .canonicalize()
            .map_err(|_| OptionalProfileError::VerificationFailed)?;
        if !canonical.starts_with(canonical_root) {
            return Err(OptionalProfileError::VerificationFailed);
        }
        if metadata.is_dir() {
            collect_runtime_tree_stamp(root, &path, canonical_root, records, cancellation)?;
        } else if metadata.is_file() {
            let relative = path
                .strip_prefix(root)
                .map_err(|_| OptionalProfileError::VerificationFailed)?
                .to_string_lossy()
                .replace('\\', "/");
            let modified = metadata
                .modified()
                .map_err(|_| OptionalProfileError::VerificationFailed)?
                .duration_since(UNIX_EPOCH)
                .map_err(|_| OptionalProfileError::VerificationFailed)?;
            records.push((
                relative,
                metadata.len(),
                modified.as_secs(),
                modified.subsec_nanos(),
            ));
        } else {
            return Err(OptionalProfileError::VerificationFailed);
        }
    }
    Ok(())
}

fn runtime_tree_stamp(
    root: &Path,
    canonical_root: &Path,
    cancellation: Option<&AtomicBool>,
) -> Result<String, OptionalProfileError> {
    let mut records = Vec::new();
    collect_runtime_tree_stamp(root, root, canonical_root, &mut records, cancellation)?;
    check_acquisition_cancellation(cancellation)?;
    records.sort_by(|left, right| left.0.cmp(&right.0));
    let mut hasher = Sha256::new();
    for (relative, size, seconds, nanos) in records {
        check_acquisition_cancellation(cancellation)?;
        update_receipt_hash(&mut hasher, relative.as_bytes());
        update_receipt_hash(&mut hasher, &size.to_le_bytes());
        update_receipt_hash(&mut hasher, &seconds.to_le_bytes());
        update_receipt_hash(&mut hasher, &nanos.to_le_bytes());
    }
    Ok(encode_sha256(hasher.finalize()))
}

fn resolve_directory(
    root: &Path,
    value: &str,
    canonical_root: &Path,
) -> Result<PathBuf, OptionalProfileError> {
    let path = root.join(safe_relative_path(value)?);
    let canonical = path
        .canonicalize()
        .map_err(|_| OptionalProfileError::VerificationFailed)?;
    if !canonical.is_dir() || !canonical.starts_with(canonical_root) {
        return Err(OptionalProfileError::VerificationFailed);
    }
    Ok(canonical)
}

fn resolve_file(root: &Path, value: &str) -> Result<PathBuf, OptionalProfileError> {
    let path = root.join(safe_relative_path(value)?);
    if !path.is_file() {
        return Err(OptionalProfileError::VerificationFailed);
    }
    path.canonicalize()
        .map_err(|_| OptionalProfileError::VerificationFailed)
}

fn validate_installed_runtime_identity(
    runtime: &InstalledRuntimeManifest,
    manifest: &OptionalPackageManifest,
) -> Result<(), OptionalProfileError> {
    if runtime.schema_version != 2
        || runtime.package_id
            != format!("voxleaf-chatterbox-v{}", manifest.identity.package_version)
        || runtime.package_version != manifest.identity.package_version
        || runtime.profile_id != PROFILE_ID
        || runtime.service_module != installed_contract(manifest).1
        || runtime.files.is_empty()
    {
        return Err(OptionalProfileError::VerificationFailed);
    }
    Ok(())
}

fn installed_contract(manifest: &OptionalPackageManifest) -> (TtsChildProtocol, &'static str) {
    match manifest.identity.package_version.as_str() {
        #[cfg(any(
            feature = "local-chatterbox-v8-candidate",
            all(test, feature = "release-locked-runtime")
        ))]
        "8" => (TtsChildProtocol::V2, "voxleaf_tts.chatterbox_service_v2"),
        _ => (TtsChildProtocol::V1, "voxleaf_tts.chatterbox_service"),
    }
}

#[cfg(test)]
fn verify_runtime(
    root: &Path,
    manifest_authority: &OptionalPackageManifest,
) -> Result<InstalledChatterboxRuntime, OptionalProfileError> {
    verify_runtime_cancellable(root, manifest_authority, None)
}

fn check_acquisition_cancellation(
    cancellation: Option<&AtomicBool>,
) -> Result<(), OptionalProfileError> {
    if cancellation.is_some_and(|signal| signal.load(Ordering::Acquire)) {
        return Err(OptionalProfileError::Cancelled);
    }
    Ok(())
}

fn verification_hash(
    path: &Path,
    cancellation: Option<&AtomicBool>,
) -> Result<String, OptionalProfileError> {
    match cancellation {
        Some(signal) => sha256_file_cancelled(path, signal),
        None => sha256_file(path),
    }
}

// Exact length of the published v9 runtime manifest, including its final newline.
const MAXIMUM_RUNTIME_MANIFEST_BYTES: u64 = 2_671_690;

fn read_runtime_manifest(
    path: &Path,
    cancellation: Option<&AtomicBool>,
) -> Result<Vec<u8>, OptionalProfileError> {
    read_bounded_runtime_manifest(path, cancellation, MAXIMUM_RUNTIME_MANIFEST_BYTES)
}

fn read_bounded_runtime_manifest(
    path: &Path,
    cancellation: Option<&AtomicBool>,
    maximum_bytes: u64,
) -> Result<Vec<u8>, OptionalProfileError> {
    check_acquisition_cancellation(cancellation)?;
    let mut bytes = Vec::new();
    File::open(path)
        .map_err(|_| OptionalProfileError::VerificationFailed)?
        .take(maximum_bytes + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| OptionalProfileError::VerificationFailed)?;
    check_acquisition_cancellation(cancellation)?;
    if bytes.len() as u64 > maximum_bytes {
        return Err(OptionalProfileError::VerificationFailed);
    }
    Ok(bytes)
}

fn verify_runtime_cancellable(
    root: &Path,
    manifest_authority: &OptionalPackageManifest,
    cancellation: Option<&AtomicBool>,
) -> Result<InstalledChatterboxRuntime, OptionalProfileError> {
    check_acquisition_cancellation(cancellation)?;
    let manifest_name = runtime_manifest_name(manifest_authority);
    let runtime_authority = manifest_authority
        .runtime_artifact
        .as_ref()
        .ok_or(OptionalProfileError::VerificationFailed)?;
    let manifest_path = root.join(&manifest_name);
    let manifest_bytes = if installed_contract(manifest_authority).0 == TtsChildProtocol::V2 {
        // Preserve the local v8 bound independently of the published package.
        read_bounded_runtime_manifest(&manifest_path, cancellation, 2_662_009 + 4096)?
    } else {
        read_runtime_manifest(&manifest_path, cancellation)?
    };
    let manifest_hash = encode_sha256(Sha256::digest(&manifest_bytes));
    if manifest_hash != runtime_authority.runtime_manifest_sha256 {
        return Err(OptionalProfileError::VerificationFailed);
    }
    let manifest = serde_json::from_slice::<InstalledRuntimeManifest>(&manifest_bytes)
        .map_err(|_| OptionalProfileError::VerificationFailed)?;
    validate_installed_runtime_identity(&manifest, manifest_authority)?;
    let canonical_root = root
        .canonicalize()
        .map_err(|_| OptionalProfileError::VerificationFailed)?;
    let expected = manifest
        .files
        .iter()
        .map(|record| record.path.clone())
        .collect::<HashSet<_>>();
    if expected.len() != manifest.files.len() || expected.contains(&manifest_name) {
        return Err(OptionalProfileError::VerificationFailed);
    }
    let mut actual = HashSet::new();
    collect_files(root, root, &canonical_root, &mut actual, cancellation)?;
    actual.remove(&manifest_name);
    for artifact in &manifest_authority.model_artifacts {
        check_acquisition_cancellation(cancellation)?;
        let relative = format!("models/{}", artifact.filename);
        let model = root.join(&relative);
        let metadata =
            fs::symlink_metadata(&model).map_err(|_| OptionalProfileError::VerificationFailed)?;
        if !metadata.is_file()
            || is_symlink_or_reparse_point(&metadata)
            || metadata.len() != artifact.download_bytes
            || verification_hash(&model, cancellation)? != artifact.sha256
            || !actual.remove(&relative)
        {
            return Err(OptionalProfileError::VerificationFailed);
        }
    }
    if actual != expected {
        return Err(OptionalProfileError::VerificationFailed);
    }
    for record in &manifest.files {
        check_acquisition_cancellation(cancellation)?;
        let path = root.join(safe_relative_path(&record.path)?);
        let metadata =
            fs::symlink_metadata(&path).map_err(|_| OptionalProfileError::VerificationFailed)?;
        if !metadata.is_file()
            || is_symlink_or_reparse_point(&metadata)
            || metadata.len() != record.size_bytes
            || !validate_sha256(&record.sha256)
            || verification_hash(&path, cancellation)? != record.sha256
        {
            return Err(OptionalProfileError::VerificationFailed);
        }
    }
    let python = resolve_file(root, &manifest.python_path)?;
    let site_packages = resolve_directory(root, &manifest.site_packages_path, &canonical_root)?;
    let service_path = manifest.service_module.replace('.', "/");
    resolve_file(
        root,
        &format!("{}/{service_path}.py", manifest.site_packages_path),
    )?;
    let model_root = resolve_directory(root, &manifest.model_root, &canonical_root)?;
    Ok(InstalledChatterboxRuntime {
        python,
        model_root,
        site_packages,
        numba_cache_root: root
            .parent()
            .ok_or(OptionalProfileError::VerificationFailed)?
            .join("cache"),
        protocol: installed_contract(manifest_authority).0,
    })
}

fn verify_runtime_cached(
    root: &Path,
    manifest_authority: &OptionalPackageManifest,
    cancellation: Option<&AtomicBool>,
) -> Result<InstalledChatterboxRuntime, OptionalProfileError> {
    let canonical_root = root
        .canonicalize()
        .map_err(|_| OptionalProfileError::VerificationFailed)?;
    let authority_key = runtime_authority_key(manifest_authority)?;
    let before = runtime_tree_stamp(root, &canonical_root, cancellation)?;

    if let Ok(receipt) = verified_runtime_receipt().lock()
        && let Some(receipt) = receipt.as_ref()
        && receipt.canonical_root == canonical_root
        && receipt.authority_key == authority_key
        && receipt.tree_stamp == before
    {
        check_acquisition_cancellation(cancellation)?;
        return Ok(receipt.runtime.clone());
    }

    let runtime = verify_runtime_cancellable(root, manifest_authority, cancellation)?;
    check_acquisition_cancellation(cancellation)?;
    let after = runtime_tree_stamp(root, &canonical_root, cancellation)?;
    if before != after {
        return Err(OptionalProfileError::VerificationFailed);
    }
    if let Ok(mut receipt) = verified_runtime_receipt().lock() {
        check_acquisition_cancellation(cancellation)?;
        *receipt = Some(VerifiedRuntimeReceipt {
            canonical_root,
            authority_key,
            tree_stamp: after,
            runtime: runtime.clone(),
        });
    }
    Ok(runtime)
}

fn runtime_manifest_for_bytecode_cleanup(
    root: &Path,
    manifest_authority: &OptionalPackageManifest,
    cancellation: Option<&AtomicBool>,
) -> Result<InstalledRuntimeManifest, OptionalProfileError> {
    let manifest_name = runtime_manifest_name(manifest_authority);
    let runtime_authority = manifest_authority
        .runtime_artifact
        .as_ref()
        .ok_or(OptionalProfileError::VerificationFailed)?;
    let bytes = read_runtime_manifest(&root.join(&manifest_name), cancellation)?;
    let hash = encode_sha256(Sha256::digest(&bytes));
    if hash != runtime_authority.runtime_manifest_sha256
        && !manifest_authority
            .runtime_correction
            .as_ref()
            .is_some_and(|correction| hash == correction.accepted_runtime_manifest_sha256)
    {
        return Err(OptionalProfileError::VerificationFailed);
    }
    let manifest = serde_json::from_slice::<InstalledRuntimeManifest>(&bytes)
        .map_err(|_| OptionalProfileError::VerificationFailed)?;
    validate_installed_runtime_identity(&manifest, manifest_authority)?;
    Ok(manifest)
}

fn clean_unmanifested_python_bytecode_in(
    root: &Path,
    directory: &Path,
    canonical_root: &Path,
    inside_python_cache: bool,
    expected: &HashSet<String>,
    invalidated: &mut bool,
    cancellation: Option<&AtomicBool>,
) -> Result<(), OptionalProfileError> {
    for entry in fs::read_dir(directory).map_err(|_| OptionalProfileError::CleanupFailed)? {
        check_acquisition_cancellation(cancellation)?;
        let entry = entry.map_err(|_| OptionalProfileError::CleanupFailed)?;
        let path = entry.path();
        let metadata =
            fs::symlink_metadata(&path).map_err(|_| OptionalProfileError::CleanupFailed)?;
        if is_symlink_or_reparse_point(&metadata) {
            return Err(OptionalProfileError::VerificationFailed);
        }
        let canonical = path
            .canonicalize()
            .map_err(|_| OptionalProfileError::VerificationFailed)?;
        if !canonical.starts_with(canonical_root) {
            return Err(OptionalProfileError::VerificationFailed);
        }
        if metadata.is_dir() {
            let is_python_cache = inside_python_cache
                || path.file_name().and_then(|name| name.to_str()) == Some("__pycache__");
            clean_unmanifested_python_bytecode_in(
                root,
                &path,
                canonical_root,
                is_python_cache,
                expected,
                invalidated,
                cancellation,
            )?;
        } else if metadata.is_file() {
            let relative = path
                .strip_prefix(root)
                .map_err(|_| OptionalProfileError::VerificationFailed)?
                .to_string_lossy()
                .replace('\\', "/");
            if inside_python_cache
                && path.extension().and_then(|value| value.to_str()) == Some("pyc")
                && !expected.contains(&relative)
            {
                if !*invalidated {
                    invalidate_verified_runtime_receipt();
                    *invalidated = true;
                }
                fs::remove_file(&path).map_err(|_| OptionalProfileError::CleanupFailed)?;
            }
        } else {
            return Err(OptionalProfileError::VerificationFailed);
        }
    }
    Ok(())
}

fn remove_unmanifested_python_bytecode(
    root: &Path,
    manifest_authority: &OptionalPackageManifest,
    cancellation: Option<&AtomicBool>,
) -> Result<(), OptionalProfileError> {
    let runtime = root.join("runtime");
    if !runtime.exists() {
        return Ok(());
    }
    let manifest = runtime_manifest_for_bytecode_cleanup(root, manifest_authority, cancellation)?;
    let expected = manifest
        .files
        .iter()
        .map(|record| record.path.clone())
        .collect::<HashSet<_>>();
    if expected.len() != manifest.files.len() {
        return Err(OptionalProfileError::VerificationFailed);
    }
    let canonical_root = root
        .canonicalize()
        .map_err(|_| OptionalProfileError::VerificationFailed)?;
    let canonical_runtime = runtime
        .canonicalize()
        .map_err(|_| OptionalProfileError::VerificationFailed)?;
    if !canonical_runtime.is_dir() || !canonical_runtime.starts_with(&canonical_root) {
        return Err(OptionalProfileError::VerificationFailed);
    }
    let mut invalidated = false;
    clean_unmanifested_python_bytecode_in(
        root,
        &runtime,
        &canonical_root,
        false,
        &expected,
        &mut invalidated,
        cancellation,
    )
}

fn remove_transient_numba_cache_files(
    root: &Path,
    cancellation: Option<&AtomicBool>,
) -> Result<(), OptionalProfileError> {
    let cache = root.join("runtime/Lib/site-packages/librosa/core/__pycache__");
    if !cache.exists() {
        return Ok(());
    }
    let canonical_root = root
        .canonicalize()
        .map_err(|_| OptionalProfileError::VerificationFailed)?;
    let cache_metadata =
        fs::symlink_metadata(&cache).map_err(|_| OptionalProfileError::VerificationFailed)?;
    if is_symlink_or_reparse_point(&cache_metadata) || !cache_metadata.is_dir() {
        return Err(OptionalProfileError::VerificationFailed);
    }
    let canonical_cache = cache
        .canonicalize()
        .map_err(|_| OptionalProfileError::VerificationFailed)?;
    if !canonical_cache.starts_with(&canonical_root) {
        return Err(OptionalProfileError::VerificationFailed);
    }
    let mut invalidated = false;
    for entry in fs::read_dir(&cache).map_err(|_| OptionalProfileError::CleanupFailed)? {
        check_acquisition_cancellation(cancellation)?;
        let entry = entry.map_err(|_| OptionalProfileError::CleanupFailed)?;
        let path = entry.path();
        let metadata =
            fs::symlink_metadata(&path).map_err(|_| OptionalProfileError::CleanupFailed)?;
        if is_symlink_or_reparse_point(&metadata) || !metadata.is_file() {
            return Err(OptionalProfileError::VerificationFailed);
        }
        let canonical = path
            .canonicalize()
            .map_err(|_| OptionalProfileError::VerificationFailed)?;
        if !canonical.starts_with(&canonical_cache) || !canonical.starts_with(&canonical_root) {
            return Err(OptionalProfileError::VerificationFailed);
        }
        if matches!(
            path.extension().and_then(|value| value.to_str()),
            Some("nbc" | "nbi")
        ) {
            if !invalidated {
                invalidate_verified_runtime_receipt();
                invalidated = true;
            }
            fs::remove_file(path).map_err(|_| OptionalProfileError::CleanupFailed)?;
        }
    }
    Ok(())
}

fn prepare_installed_runtime(
    root: &Path,
    manifest_authority: &OptionalPackageManifest,
    cancellation: Option<&AtomicBool>,
) -> Result<(), OptionalProfileError> {
    let package = package_root(root);
    if package.exists() {
        canonical_contained_directory(root, &package)?;
        remove_transient_numba_cache_files(&package, cancellation)?;
        remove_unmanifested_python_bytecode(&package, manifest_authority, cancellation)?;
    }
    Ok(())
}

fn prepare_and_verify_installed_runtime(
    root: &Path,
    manifest_authority: &OptionalPackageManifest,
    cancellation: Option<&AtomicBool>,
) -> Result<InstalledChatterboxRuntime, OptionalProfileError> {
    let _guard = lock_installed_runtime(cancellation)?;
    prepare_installed_runtime(root, manifest_authority, cancellation)?;
    verify_runtime_cached(&package_root(root), manifest_authority, cancellation)
}

fn extract_archive(
    archive_path: &Path,
    target: &Path,
    maximum_bytes: u64,
    cancelled: &AtomicBool,
) -> Result<(), OptionalProfileError> {
    extract_versioned_archive(archive_path, target, maximum_bytes, cancelled, PACKAGE_ID)
}

fn manifest_for_discovery() -> Result<OptionalPackageManifest, OptionalProfileError> {
    #[cfg(feature = "local-chatterbox-v8-candidate")]
    {
        exact_local_successor::local_authority()
    }
    #[cfg(not(feature = "local-chatterbox-v8-candidate"))]
    {
        exact_manifest()
    }
}

fn verify_discovered_runtime(
    root: &Path,
    manifest: &OptionalPackageManifest,
    cancellation: Option<&AtomicBool>,
) -> Result<InstalledChatterboxRuntime, OptionalProfileError> {
    #[cfg(feature = "local-chatterbox-v8-candidate")]
    if manifest.identity.package_version == "8" {
        return exact_local_successor::verify_candidate(root, manifest, cancellation);
    }
    prepare_and_verify_installed_runtime(root, manifest, cancellation)
}

fn extract_versioned_archive(
    archive_path: &Path,
    target: &Path,
    maximum_bytes: u64,
    cancelled: &AtomicBool,
    package_id: &str,
) -> Result<(), OptionalProfileError> {
    let file = File::open(archive_path).map_err(|_| OptionalProfileError::VerificationFailed)?;
    let mut archive =
        ZipArchive::new(file).map_err(|_| OptionalProfileError::VerificationFailed)?;
    let prefix = format!("{package_id}/");
    let mut extracted = 0_u64;
    for index in 0..archive.len() {
        if cancelled.load(Ordering::Acquire) {
            return Err(OptionalProfileError::Cancelled);
        }
        let mut entry = archive
            .by_index(index)
            .map_err(|_| OptionalProfileError::VerificationFailed)?;
        if entry.is_dir() {
            continue;
        }
        if entry
            .unix_mode()
            .is_some_and(|mode| mode & 0o170000 == 0o120000)
        {
            return Err(OptionalProfileError::VerificationFailed);
        }
        let name = entry
            .name()
            .map_err(|_| OptionalProfileError::VerificationFailed)?;
        let relative = name
            .strip_prefix(&prefix)
            .ok_or(OptionalProfileError::VerificationFailed)?;
        let relative = safe_relative_path(relative)?;
        let declared = entry.size();
        extracted = extracted
            .checked_add(declared)
            .filter(|value| *value <= maximum_bytes)
            .ok_or(OptionalProfileError::VerificationFailed)?;
        let destination = target.join(relative);
        destination
            .parent()
            .ok_or(OptionalProfileError::VerificationFailed)?
            .try_exists()
            .map_err(|_| OptionalProfileError::VerificationFailed)?;
        fs::create_dir_all(
            destination
                .parent()
                .ok_or(OptionalProfileError::VerificationFailed)?,
        )
        .map_err(|_| OptionalProfileError::VerificationFailed)?;
        let mut output =
            File::create(destination).map_err(|_| OptionalProfileError::VerificationFailed)?;
        let mut copied = 0_u64;
        let mut buffer = copy_buffer();
        loop {
            if cancelled.load(Ordering::Acquire) {
                return Err(OptionalProfileError::Cancelled);
            }
            let read = entry
                .read(&mut buffer)
                .map_err(|_| OptionalProfileError::VerificationFailed)?;
            if read == 0 {
                break;
            }
            copied = copied
                .checked_add(read as u64)
                .filter(|value| *value <= declared)
                .ok_or(OptionalProfileError::VerificationFailed)?;
            output
                .write_all(&buffer[..read])
                .map_err(|_| OptionalProfileError::VerificationFailed)?;
        }
        if copied != declared {
            return Err(OptionalProfileError::VerificationFailed);
        }
    }
    Ok(())
}

fn promote(
    root: &Path,
    staging: &Path,
    manifest: &OptionalPackageManifest,
    acquisition: Option<(&OptionalChatterboxManager, &AtomicBool)>,
) -> Result<(), OptionalProfileError> {
    let cancellation = acquisition.map(|(_, signal)| signal);
    check_acquisition_cancellation(cancellation)?;
    canonical_contained_directory(root, staging)?;
    let destination = package_root(root);
    let parent = destination.parent().ok_or(OptionalProfileError::Invalid)?;
    canonical_managed_root(root)?;
    if parent.exists() {
        canonical_contained_directory(root, parent)?;
    }
    fs::create_dir_all(parent).map_err(|_| OptionalProfileError::CleanupFailed)?;
    canonical_contained_directory(root, parent)?;
    verify_runtime_cancellable(staging, manifest, cancellation)?;
    let cleanup_identity = (
        canonical_managed_root(root)?,
        runtime_authority_key(manifest)?,
    );
    #[cfg(test)]
    tests::run_before_commit_hook();
    // No hash or long verification holds this mutex. It serializes accepted
    // cancellation with the two renames and publication of the installed state.
    let mut operation = match acquisition {
        Some((manager, _)) => Some(
            manager
                .operation
                .lock()
                .map_err(|_| OptionalProfileError::Busy)?,
        ),
        None => None,
    };
    check_acquisition_cancellation(cancellation)?;
    let backup = promotion_backup_root(root);
    // An interrupted promotion may leave the only recoverable install here.
    // Explicit removal remains available; acquisition never activates it.
    if !owned_path_present(&destination) && owned_path_present(&backup) {
        return Err(OptionalProfileError::CleanupFailed);
    }
    remove_promotion_backup(root)?;
    invalidate_verified_runtime_receipt();
    let moved_previous = if destination.exists() {
        fs::rename(&destination, &backup).map_err(|_| OptionalProfileError::CleanupFailed)?;
        true
    } else {
        false
    };
    let promoted = fs::rename(staging, &destination);
    if promoted.is_err() {
        if moved_previous && !destination.exists() {
            let _ = fs::rename(&backup, &destination);
        }
        return Err(OptionalProfileError::CleanupFailed);
    }
    if let Some(operation) = operation.as_mut() {
        operation.state = Some(OptionalProfileState::Installed);
        operation.cancellation = None;
        operation.worker_active = true;
        operation.post_commit_cleanup = Some(cleanup_identity);
        operation.installed_verified = true;
    }
    drop(operation);
    #[cfg(test)]
    tests::run_after_commit_hook();
    if moved_previous {
        remove_promotion_backup(root)?;
    }
    invalidate_verified_runtime_receipt();
    Ok(())
}

fn available_space(root: &Path) -> Result<u64, OptionalProfileError> {
    #[cfg(test)]
    if let Some(result) = tests::caf_space_probe(root) {
        return result;
    }
    #[cfg(windows)]
    {
        use std::os::windows::ffi::OsStrExt;
        use windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;
        use windows::core::PCWSTR;
        let mut input = root.as_os_str().encode_wide().collect::<Vec<_>>();
        input.push(0);
        let mut available = 0_u64;
        unsafe {
            GetDiskFreeSpaceExW(PCWSTR(input.as_ptr()), Some(&mut available), None, None)
                .map_err(|_| OptionalProfileError::InsufficientSpace)?;
        }
        Ok(available)
    }
    #[cfg(not(windows))]
    {
        let _ = root;
        Err(OptionalProfileError::Unavailable)
    }
}

#[derive(Clone, Copy)]
enum DownloadSource {
    GithubRelease,
    HuggingFace,
}

fn redirect_host_allowed(source: DownloadSource, url: &reqwest::Url) -> bool {
    if url.scheme() != "https" || !url.username().is_empty() || url.password().is_some() {
        return false;
    }
    let Some(host) = url.host_str() else {
        return false;
    };
    match source {
        DownloadSource::GithubRelease => matches!(
            host,
            "github.com" | "release-assets.githubusercontent.com" | "objects.githubusercontent.com"
        ),
        DownloadSource::HuggingFace => {
            host == "huggingface.co"
                || host == "cdn-lfs.huggingface.co"
                || host.ends_with(".cdn.hf.co")
                || host.ends_with(".xethub.hf.co")
        }
    }
}

fn redirect_allowed(
    source: DownloadSource,
    url: &reqwest::Url,
    redirects: usize,
    maximum_redirects: usize,
) -> bool {
    redirects <= maximum_redirects && redirect_host_allowed(source, url) && url.fragment().is_none()
}

fn download_artifact(
    artifact: &impl DownloadIdentity,
    source: DownloadSource,
    maximum_redirects: usize,
    destination: &Path,
    transfer: (&AtomicBool, &TransferAbort),
    on_progress: impl Fn(u64),
    diagnostic: DownloadAttempt<'_>,
) -> Result<(), OptionalProfileError> {
    let (cancelled, transfer_abort) = transfer;
    #[cfg(test)]
    if let Some(result) = tests::run_download_hook(destination, cancelled) {
        return result;
    }
    let initial = reqwest::Url::parse(artifact.url()).map_err(|error| {
        diagnostic.fail(
            DownloadStage::Request,
            DownloadFailureKind::InvalidUrl,
            Some(&error),
        )
    })?;
    if !redirect_allowed(source, &initial, 0, maximum_redirects) {
        return Err(diagnostic.fail(
            DownloadStage::Request,
            DownloadFailureKind::RedirectRejected,
            None,
        ));
    }
    let client = reqwest::Client::builder()
        .connect_timeout(std::time::Duration::from_secs(30))
        .read_timeout(std::time::Duration::from_secs(30))
        .redirect(reqwest::redirect::Policy::custom(move |attempt| {
            if !redirect_allowed(
                source,
                attempt.url(),
                attempt.previous().len(),
                maximum_redirects,
            ) {
                attempt.error("optional-profile-redirect-rejected")
            } else {
                attempt.follow()
            }
        }))
        .no_proxy()
        .build()
        .map_err(|error| {
            diagnostic.fail(
                DownloadStage::Request,
                DownloadFailureKind::Request,
                Some(&error),
            )
        })?;
    let response = send_download_request(
        client
            .get(artifact.url())
            .header(reqwest::header::USER_AGENT, "VoxLeaf-optional-profile/2"),
        cancelled,
        &diagnostic,
        transfer_abort,
    )?;
    copy_download_response(
        artifact,
        response,
        destination,
        cancelled,
        on_progress,
        diagnostic,
    )
}

fn send_download_request<'a>(
    request: reqwest::RequestBuilder,
    cancelled: &AtomicBool,
    diagnostic: &DownloadAttempt<'_>,
    transfer_abort: &'a TransferAbort,
) -> Result<TransferResponse<'a>, OptionalProfileError> {
    download_transfer::start(request, cancelled, transfer_abort, diagnostic)
}

fn copy_download_response(
    artifact: &impl DownloadIdentity,
    mut response: TransferResponse<'_>,
    destination: &Path,
    cancelled: &AtomicBool,
    on_progress: impl Fn(u64),
    mut diagnostic: DownloadAttempt<'_>,
) -> Result<(), OptionalProfileError> {
    check_acquisition_cancellation(Some(cancelled))?;
    diagnostic.response(response.status(), response.content_length())?;
    let filename = destination
        .file_name()
        .and_then(|value| value.to_str())
        .ok_or_else(|| diagnostic.fail(DownloadStage::CreateFile, DownloadFailureKind::Io, None))?;
    let partial = destination.with_file_name(format!(".{filename}.partial"));
    let _ = fs::remove_file(&partial);
    let mut output = File::create(&partial).map_err(|error| {
        diagnostic.fail(
            DownloadStage::CreateFile,
            DownloadFailureKind::Io,
            Some(&error),
        )
    })?;
    let mut buffer = copy_buffer();
    let mut downloaded = 0_u64;
    loop {
        if cancelled.load(Ordering::Acquire) {
            return Err(OptionalProfileError::Cancelled);
        }
        let read = response.read(&mut buffer).map_err(|error| {
            if cancelled.load(Ordering::Acquire) {
                OptionalProfileError::Cancelled
            } else {
                diagnostic.fail(DownloadStage::Read, DownloadFailureKind::Io, Some(&error))
            }
        })?;
        if read == 0 {
            break;
        }
        downloaded = downloaded
            .checked_add(read as u64)
            .filter(|value| *value <= artifact.download_bytes())
            .ok_or_else(|| {
                diagnostic.fail(DownloadStage::Read, DownloadFailureKind::SizeLimit, None)
            })?;
        diagnostic.received(downloaded);
        output.write_all(&buffer[..read]).map_err(|error| {
            diagnostic.fail(DownloadStage::Write, DownloadFailureKind::Io, Some(&error))
        })?;
        on_progress(downloaded);
    }
    output.flush().map_err(|error| {
        diagnostic.fail(DownloadStage::Flush, DownloadFailureKind::Io, Some(&error))
    })?;
    drop(output);
    if downloaded != artifact.download_bytes() {
        let _ = fs::remove_file(&partial);
        return Err(diagnostic.fail(DownloadStage::Verify, DownloadFailureKind::Incomplete, None));
    }
    if let Err(error) = verify_downloaded_artifact(artifact, &partial, cancelled) {
        let _ = fs::remove_file(&partial);
        if error != OptionalProfileError::Cancelled {
            diagnostic.fail(DownloadStage::Verify, DownloadFailureKind::Integrity, None);
        }
        return Err(error);
    }
    fs::rename(&partial, destination).map_err(|error| {
        diagnostic.fail(DownloadStage::Rename, DownloadFailureKind::Io, Some(&error))
    })?;
    Ok(())
}

fn verify_downloaded_artifact(
    artifact: &impl DownloadIdentity,
    path: &Path,
    cancelled: &AtomicBool,
) -> Result<(), OptionalProfileError> {
    let metadata =
        fs::symlink_metadata(path).map_err(|_| OptionalProfileError::VerificationFailed)?;
    if !metadata.is_file()
        || is_symlink_or_reparse_point(&metadata)
        || metadata.len() != artifact.download_bytes()
        || sha256_file_cancelled(path, cancelled)? != artifact.sha256()
    {
        return Err(OptionalProfileError::VerificationFailed);
    }
    Ok(())
}

fn sufficient_space(available: u64, required: u64) -> bool {
    available >= required
}

fn reassemble_runtime(
    directory: &Path,
    artifact: &RuntimeArtifact,
    maximum_bytes: u64,
    destination: &Path,
    cancelled: &AtomicBool,
) -> Result<(), OptionalProfileError> {
    let mut output =
        File::create(destination).map_err(|_| OptionalProfileError::VerificationFailed)?;
    let mut digest = Sha256::new();
    let mut written = 0_u64;
    let mut buffer = copy_buffer();
    for part in &artifact.parts {
        if cancelled.load(Ordering::Acquire) {
            return Err(OptionalProfileError::Cancelled);
        }
        let mut input = File::open(directory.join(&part.filename))
            .map_err(|_| OptionalProfileError::VerificationFailed)?;
        loop {
            if cancelled.load(Ordering::Acquire) {
                return Err(OptionalProfileError::Cancelled);
            }
            let read = input
                .read(&mut buffer)
                .map_err(|_| OptionalProfileError::VerificationFailed)?;
            if read == 0 {
                break;
            }
            written = written
                .checked_add(read as u64)
                .filter(|value| *value <= maximum_bytes)
                .ok_or(OptionalProfileError::VerificationFailed)?;
            output
                .write_all(&buffer[..read])
                .map_err(|_| OptionalProfileError::VerificationFailed)?;
            digest.update(&buffer[..read]);
        }
    }
    output
        .flush()
        .map_err(|_| OptionalProfileError::VerificationFailed)?;
    if encode_sha256(digest.finalize()) != artifact.archive_sha256 {
        return Err(OptionalProfileError::VerificationFailed);
    }
    Ok(())
}

fn discard_verified_runtime_parts(parts_root: &Path) -> Result<(), OptionalProfileError> {
    fs::remove_dir_all(parts_root).map_err(|_| OptionalProfileError::CleanupFailed)
}

impl OptionalChatterboxManager {
    pub(crate) fn profile_root_for() -> Result<&'static PathBuf, OptionalProfileError> {
        APPLICATION_DATA_ROOT
            .get()
            .ok_or(OptionalProfileError::Unavailable)
    }

    fn operation_snapshot(
        &self,
        manifest: &OptionalPackageManifest,
    ) -> Option<OptionalProfileSnapshot> {
        let operation = self.operation.lock().ok()?;
        operation
            .state
            .as_ref()
            .map(|_| Self::snapshot_operation(manifest, &operation))
    }

    fn snapshot_operation(
        manifest: &OptionalPackageManifest,
        operation: &Operation,
    ) -> OptionalProfileSnapshot {
        let mut snapshot = snapshot_from(
            manifest,
            operation
                .state
                .clone()
                .unwrap_or(OptionalProfileState::Absent),
            operation.downloaded_bytes,
            operation.failure,
        );
        if snapshot.state == OptionalProfileState::Confirming {
            snapshot.confirmation_id = operation.confirmation_id.clone();
        }
        if snapshot.state == OptionalProfileState::Failed
            && operation.post_commit_cleanup.is_some()
            && operation.installed_verified
        {
            snapshot.installed_bytes = manifest
                .measurements
                .as_ref()
                .map(|value| value.installed_bytes);
        }
        snapshot
    }

    fn set_operation(
        &self,
        state: OptionalProfileState,
        downloaded_bytes: u64,
        failure: Option<&'static str>,
        cancellation: Option<Arc<AtomicBool>>,
    ) {
        if let Ok(mut operation) = self.operation.lock() {
            let post_commit_cleanup = if state == OptionalProfileState::Failed
                && failure == Some(OptionalProfileError::CleanupFailed.code())
            {
                operation.post_commit_cleanup.take()
            } else {
                None
            };
            let installed_verified = post_commit_cleanup.is_some() && operation.installed_verified;
            *operation = Operation {
                worker_active: cancellation.is_some(),
                state: Some(state),
                downloaded_bytes,
                failure,
                cancellation,
                confirmation_id: None,
                post_commit_cleanup,
                installed_verified,
                staging_reconciliation_failed: false,
            };
        }
    }

    fn clear_operation(&self) {
        if let Ok(mut operation) = self.operation.lock() {
            *operation = Operation::default();
        }
    }

    fn snapshot_at(&self, root: &Path) -> Result<OptionalProfileSnapshot, OptionalProfileError> {
        let manifest = exact_manifest()?;
        self.snapshot_with_manifest(root, &manifest)
    }

    fn retry_cleanup(
        &self,
        root: &Path,
        manifest: &OptionalPackageManifest,
    ) -> Result<OptionalProfileSnapshot, OptionalProfileError> {
        with_installed_runtime_lock(|| {
            let mut operation = self
                .operation
                .lock()
                .map_err(|_| OptionalProfileError::Busy)?;
            if operation.worker_active {
                return Ok(());
            }
            if operation.post_commit_cleanup.is_none() {
                return Self::reconcile_staging_locked(root, &mut operation);
            }
            if operation.state != Some(OptionalProfileState::Failed) {
                return Ok(());
            }
            let expected = (
                canonical_managed_root(root)?,
                runtime_authority_key(manifest)?,
            );
            if operation.post_commit_cleanup.as_ref() != Some(&expected) {
                return Ok(());
            }
            // Hold the operation admission lock throughout this explicit retry.
            // No replacement can take ownership of the recorded paths.
            operation.installed_verified = false;
            if verify_runtime_cached(&package_root(root), manifest, None).is_err() {
                operation.failure = Some("installed-package-invalid");
                return Ok(());
            }
            operation.installed_verified = true;
            if verify_owned_removal_chain(root, &staging_root(root)).is_err() {
                // Preserve the installed bytes and retry action. The recorded
                // cleanup cannot touch staging until it is verified as owned.
                operation.failure = Some(OptionalProfileError::CleanupFailed.code());
                return Ok(());
            }
            let result: Result<(), OptionalProfileError> = (|| {
                remove_promotion_backup(root)?;
                clean_staging(root)?;
                operation.installed_verified = false;
                verify_runtime_cached(&package_root(root), manifest, None)?;
                operation.installed_verified = true;
                Ok(())
            })();
            match result {
                Ok(()) => *operation = Operation::default(),
                Err(error) => {
                    if !operation.installed_verified {
                        operation.failure = Some("installed-package-invalid");
                        return Ok(());
                    }
                    operation.failure = Some(error.code());
                    return Err(error);
                }
            }
            Ok(())
        })?;
        self.snapshot_with_manifest(root, manifest)
    }

    fn reconcile_staging_locked(
        root: &Path,
        operation: &mut Operation,
    ) -> Result<(), OptionalProfileError> {
        if operation.worker_active
            || operation.post_commit_cleanup.is_some()
            || !matches!(operation.state, None | Some(OptionalProfileState::Failed))
        {
            return Ok(());
        }
        let staging = staging_root(root);
        let result: Result<bool, OptionalProfileError> = (|| {
            if !verify_owned_removal_chain(root, &staging)? {
                return Ok(false);
            }
            fs::remove_dir_all(&staging).map_err(|_| OptionalProfileError::CleanupFailed)?;
            Ok(true)
        })();
        match result {
            Ok(true) => *operation = Operation::default(),
            Ok(false) if operation.staging_reconciliation_failed => {
                *operation = Operation::default();
            }
            Ok(false) => {}
            Err(_) => {
                *operation = Operation {
                    state: Some(OptionalProfileState::Failed),
                    failure: Some(OptionalProfileError::CleanupFailed.code()),
                    staging_reconciliation_failed: true,
                    ..Operation::default()
                };
            }
        }
        Ok(())
    }

    fn reconcile_staging_at(&self, root: &Path) -> Result<(), OptionalProfileError> {
        with_installed_runtime_lock(|| {
            let mut operation = self
                .operation
                .lock()
                .map_err(|_| OptionalProfileError::Busy)?;
            Self::reconcile_staging_locked(root, &mut operation)
        })
    }

    fn snapshot_with_manifest(
        &self,
        root: &Path,
        manifest: &OptionalPackageManifest,
    ) -> Result<OptionalProfileSnapshot, OptionalProfileError> {
        if let Some(snapshot) = self.operation_snapshot(manifest) {
            return Ok(snapshot);
        }
        #[cfg(test)]
        tests::run_snapshot_idle_hook();
        // Lock order matches promotion: installed runtime, then operation.
        // Admission cannot create staging until this cleanup releases operation;
        // neither lock on admission is held across transfer or package hashing.
        let admitted = with_installed_runtime_lock(|| {
            let operation = self
                .operation
                .lock()
                .map_err(|_| OptionalProfileError::Busy)?;
            if operation.state.is_some() {
                return Ok(Some(Self::snapshot_operation(manifest, &operation)));
            }
            let active_exists = owned_path_present(&package_root(root));
            let retained_exists =
                retained_package_exists(root) || owned_path_present(&staging_root(root));
            if (!active_exists && retained_exists)
                || (manifest.availability == "withheld" && (active_exists || retained_exists))
            {
                let snapshot = snapshot_from(
                    manifest,
                    OptionalProfileState::Failed,
                    0,
                    Some("tts-optional-profile-unavailable"),
                );
                return Ok(Some(snapshot));
            }
            if manifest.availability == "withheld" {
                return Ok(Some(snapshot_from(
                    manifest,
                    OptionalProfileState::Withheld,
                    0,
                    None,
                )));
            }
            Ok(None)
        })?;
        if let Some(snapshot) = admitted {
            return Ok(snapshot);
        }
        let active_exists = owned_path_present(&package_root(root));
        let _runtime_artifact = manifest
            .runtime_artifact
            .as_ref()
            .ok_or(OptionalProfileError::Invalid)?;
        match with_installed_runtime_lock(|| {
            verify_runtime_cached(&package_root(root), manifest, None)
        }) {
            Ok(_) => Ok(snapshot_from(
                manifest,
                OptionalProfileState::Installed,
                0,
                None,
            )),
            Err(OptionalProfileError::VerificationFailed) if active_exists => Ok(snapshot_from(
                manifest,
                OptionalProfileState::Failed,
                0,
                Some("installed-package-invalid"),
            )),
            Err(OptionalProfileError::VerificationFailed) => Ok(snapshot_from(
                manifest,
                OptionalProfileState::Absent,
                0,
                None,
            )),
            Err(error) => Err(error),
        }
    }

    fn select_at(&self, root: &Path) -> Result<OptionalProfileSnapshot, OptionalProfileError> {
        let manifest = exact_manifest()?;
        if manifest.availability == "withheld" {
            with_installed_runtime_lock(|| clean_staging(root))?;
            return Ok(snapshot_from(
                &manifest,
                OptionalProfileState::Withheld,
                0,
                None,
            ));
        }
        let current = self.snapshot_at(root)?;
        if matches!(
            current.state,
            OptionalProfileState::Installed
                | OptionalProfileState::Confirming
                | OptionalProfileState::Downloading
                | OptionalProfileState::Verifying
                | OptionalProfileState::Removing
        ) {
            return Ok(current);
        }
        // Verification above can overlap another command. Recheck admission
        // while replacing the operation so a confirmation token or active worker stays owned.
        let mut operation = self
            .operation
            .lock()
            .map_err(|_| OptionalProfileError::Busy)?;
        if operation.post_commit_cleanup.is_some() {
            return Ok(Self::snapshot_operation(&manifest, &operation));
        }
        if let Some(
            OptionalProfileState::Confirming
            | OptionalProfileState::Downloading
            | OptionalProfileState::Verifying
            | OptionalProfileState::Installed
            | OptionalProfileState::Removing,
        ) = &operation.state
        {
            return Ok(Self::snapshot_operation(&manifest, &operation));
        }
        let previous = self
            .confirmation_counter
            .fetch_update(Ordering::Relaxed, Ordering::Relaxed, |value| {
                value.checked_add(1)
            })
            .map_err(|_| OptionalProfileError::Unavailable)?;
        *operation = Operation {
            state: Some(OptionalProfileState::Confirming),
            cancellation: Some(Arc::new(AtomicBool::new(false))),
            confirmation_id: Some((previous + 1).to_string()),
            ..Operation::default()
        };
        Ok(Self::snapshot_operation(&manifest, &operation))
    }

    fn download_attempt_for(
        &self,
        confirmation_id: &str,
    ) -> Result<Arc<AtomicBool>, OptionalProfileError> {
        let operation = self
            .operation
            .lock()
            .map_err(|_| OptionalProfileError::Busy)?;
        if !matches!(operation.state, Some(OptionalProfileState::Confirming))
            || operation.confirmation_id.as_deref() != Some(confirmation_id)
        {
            return Err(OptionalProfileError::Cancelled);
        }
        operation
            .cancellation
            .clone()
            .ok_or(OptionalProfileError::Invalid)
    }

    #[cfg(test)]
    fn download_attempt(&self) -> Result<Arc<AtomicBool>, OptionalProfileError> {
        let id = self.current_confirmation_id();
        self.download_attempt_for(&id)
    }

    #[cfg(test)]
    fn current_confirmation_id(&self) -> String {
        self.operation
            .lock()
            .unwrap()
            .confirmation_id
            .clone()
            .unwrap_or_default()
    }

    #[cfg(test)]
    fn download_at(&self, root: &Path) -> Result<OptionalProfileSnapshot, OptionalProfileError> {
        self.download_for_attempt(root, self.download_attempt()?)
    }

    fn download_for_attempt(
        &self,
        root: &Path,
        cancellation: Arc<AtomicBool>,
    ) -> Result<OptionalProfileSnapshot, OptionalProfileError> {
        let manifest = exact_manifest()?;
        let runtime_artifact = manifest
            .runtime_artifact
            .as_ref()
            .ok_or(OptionalProfileError::Unavailable)?;
        let measurements = manifest
            .measurements
            .as_ref()
            .ok_or(OptionalProfileError::Unavailable)?;
        if manifest.availability != "downloadable" {
            return Err(OptionalProfileError::Unavailable);
        }
        let mut operation = self
            .operation
            .lock()
            .map_err(|_| OptionalProfileError::Busy)?;
        if cancellation.load(Ordering::Acquire)
            || !matches!(operation.state, Some(OptionalProfileState::Confirming))
            || !operation
                .cancellation
                .as_ref()
                .is_some_and(|current| Arc::ptr_eq(current, &cancellation))
        {
            return Err(OptionalProfileError::Cancelled);
        }
        operation.state = Some(OptionalProfileState::Downloading);
        operation.downloaded_bytes = 0;
        operation.failure = None;
        operation.cancellation = Some(Arc::clone(&cancellation));
        operation.worker_active = true;
        drop(operation);

        let result = (|| {
            fs::create_dir_all(root).map_err(|_| OptionalProfileError::CleanupFailed)?;
            canonical_managed_root(root)?;
            clean_staging(root)?;
            if !sufficient_space(available_space(root)?, measurements.minimum_free_bytes) {
                return Err(OptionalProfileError::InsufficientSpace);
            }
            let staging = staging_root(root).join("operation");
            fs::create_dir_all(&staging).map_err(|_| OptionalProfileError::CleanupFailed)?;
            let downloads = staging.join("downloads");
            let runtime_downloads = downloads.join("runtime");
            let model_downloads = downloads.join("models");
            fs::create_dir_all(&runtime_downloads)
                .and_then(|_| fs::create_dir_all(&model_downloads))
                .map_err(|_| OptionalProfileError::CleanupFailed)?;
            let mut downloaded_base = 0_u64;
            for (index, part) in runtime_artifact.parts.iter().enumerate() {
                if cancellation.load(Ordering::Acquire) {
                    return Err(OptionalProfileError::Cancelled);
                }
                let base = downloaded_base;
                download_artifact(
                    part,
                    DownloadSource::GithubRelease,
                    manifest.limits.maximum_redirects,
                    &runtime_downloads.join(&part.filename),
                    (&cancellation, &self.transfer_abort),
                    |downloaded| {
                        self.set_operation(
                            OptionalProfileState::Downloading,
                            base + downloaded,
                            None,
                            Some(Arc::clone(&cancellation)),
                        );
                    },
                    DownloadAttempt::new(
                        &self.last_download_error,
                        DownloadSource::GithubRelease,
                        (index + 1) as u8,
                        part.download_bytes(),
                    ),
                )?;
                downloaded_base += part.download_bytes;
            }
            for (index, model) in manifest.model_artifacts.iter().enumerate() {
                if cancellation.load(Ordering::Acquire) {
                    return Err(OptionalProfileError::Cancelled);
                }
                let base = downloaded_base;
                download_artifact(
                    model,
                    DownloadSource::HuggingFace,
                    manifest.limits.maximum_redirects,
                    &model_downloads.join(&model.filename),
                    (&cancellation, &self.transfer_abort),
                    |downloaded| {
                        self.set_operation(
                            OptionalProfileState::Downloading,
                            base + downloaded,
                            None,
                            Some(Arc::clone(&cancellation)),
                        );
                    },
                    DownloadAttempt::new(
                        &self.last_download_error,
                        DownloadSource::HuggingFace,
                        (index + 1) as u8,
                        model.download_bytes(),
                    ),
                )?;
                downloaded_base += model.download_bytes;
            }
            self.set_operation(
                OptionalProfileState::Verifying,
                measurements.download_bytes,
                None,
                Some(Arc::clone(&cancellation)),
            );
            if cancellation.load(Ordering::Acquire) {
                return Err(OptionalProfileError::Cancelled);
            }
            let archive = staging.join("runtime.zip");
            reassemble_runtime(
                &runtime_downloads,
                runtime_artifact,
                manifest.limits.maximum_runtime_archive_bytes,
                &archive,
                &cancellation,
            )?;
            // The verified archive is now authoritative. Remove its source
            // parts before extraction so the operation stays below the frozen
            // 15 GB staging ceiling even while model files remain staged.
            discard_verified_runtime_parts(&runtime_downloads)?;
            let extracted = staging.join("package");
            extract_archive(
                &archive,
                &extracted,
                runtime_artifact.installed_bytes,
                &cancellation,
            )?;
            let models = extracted.join("models");
            fs::create_dir_all(&models).map_err(|_| OptionalProfileError::VerificationFailed)?;
            for model in &manifest.model_artifacts {
                if cancellation.load(Ordering::Acquire) {
                    return Err(OptionalProfileError::Cancelled);
                }
                fs::rename(
                    model_downloads.join(&model.filename),
                    models.join(&model.filename),
                )
                .map_err(|_| OptionalProfileError::VerificationFailed)?;
            }
            with_installed_runtime_lock(|| {
                promote(root, &extracted, &manifest, Some((self, &cancellation)))
            })?;
            clean_staging(root)?;
            Ok(())
        })();
        match result {
            Ok(()) => {
                self.clear_operation();
                Ok(snapshot_from(
                    &manifest,
                    OptionalProfileState::Installed,
                    measurements.download_bytes,
                    None,
                ))
            }
            Err(OptionalProfileError::Cancelled) => {
                if let Err(error) = clean_staging(root) {
                    self.set_operation(OptionalProfileState::Failed, 0, Some(error.code()), None);
                    return Err(error);
                }
                self.clear_operation();
                self.snapshot_with_manifest(root, &manifest)
            }
            Err(error) => {
                let error = clean_staging(root).err().unwrap_or(error);
                self.set_operation(OptionalProfileState::Failed, 0, Some(error.code()), None);
                Err(error)
            }
        }
    }

    fn cancel_at(&self, root: &Path) -> Result<OptionalProfileSnapshot, OptionalProfileError> {
        let manifest = exact_manifest()?;
        let state = {
            let mut operation = self
                .operation
                .lock()
                .map_err(|_| OptionalProfileError::Busy)?;
            let Some(state) = operation.state.clone() else {
                drop(operation);
                return self.snapshot_at(root);
            };
            if let Some(cancellation) = &operation.cancellation {
                cancellation.store(true, Ordering::Release);
                if let Some(abort) = self
                    .transfer_abort
                    .lock()
                    .map_err(|_| OptionalProfileError::CleanupFailed)?
                    .as_ref()
                {
                    abort();
                }
            }
            // Claim cleanup before releasing command admission. A concurrent
            // Download must not acquire the Confirming operation being cancelled.
            if state == OptionalProfileState::Confirming {
                operation.state = Some(OptionalProfileState::Removing);
                operation.worker_active = true;
            }
            state
        };
        if state == OptionalProfileState::Confirming {
            if let Err(error) = with_installed_runtime_lock(|| clean_staging(root)) {
                self.set_operation(OptionalProfileState::Failed, 0, Some(error.code()), None);
                return Err(error);
            }
            self.clear_operation();
            return self.snapshot_with_manifest(root, &manifest);
        }
        if state == OptionalProfileState::Installed {
            return Ok(snapshot_from(&manifest, state, 0, None));
        }
        if !matches!(
            state,
            OptionalProfileState::Downloading | OptionalProfileState::Verifying
        ) {
            return Err(OptionalProfileError::Invalid);
        }
        Ok(self
            .operation_snapshot(&manifest)
            .unwrap_or_else(|| snapshot_from(&manifest, state, 0, None)))
    }

    #[cfg(test)]
    fn remove_at(&self, root: &Path) -> Result<OptionalProfileSnapshot, OptionalProfileError> {
        let manifest = exact_manifest()?;
        self.remove_with_manifest(root, &manifest)
    }

    fn remove_after_service_stop(
        &self,
        root: &Path,
        supervisor: &crate::tts_service_supervisor::TtsServiceSupervisor,
    ) -> Result<OptionalProfileSnapshot, OptionalProfileError> {
        let manifest = exact_manifest()?;
        let previous = self.reserve_removal()?;
        let _admission = match supervisor.stop_for_optional_removal() {
            Ok(admission) => admission,
            Err(_) => {
                *self
                    .operation
                    .lock()
                    .map_err(|_| OptionalProfileError::CleanupFailed)? = previous;
                return Err(OptionalProfileError::CleanupFailed);
            }
        };
        #[cfg(test)]
        tests::maf_after_service_stop();
        self.remove_reserved(root, &manifest)
    }

    #[cfg(test)]
    fn remove_with_manifest(
        &self,
        root: &Path,
        manifest: &OptionalPackageManifest,
    ) -> Result<OptionalProfileSnapshot, OptionalProfileError> {
        self.reserve_removal()?;
        self.remove_reserved(root, manifest)
    }

    fn reserve_removal(&self) -> Result<Operation, OptionalProfileError> {
        let mut operation = self
            .operation
            .lock()
            .map_err(|_| OptionalProfileError::Busy)?;
        if operation.worker_active
            || matches!(
                operation.state,
                Some(
                    OptionalProfileState::Confirming
                        | OptionalProfileState::Downloading
                        | OptionalProfileState::Verifying
                        | OptionalProfileState::Removing
                )
            )
        {
            return Err(OptionalProfileError::Busy);
        }
        Ok(std::mem::replace(
            &mut *operation,
            Operation {
                state: Some(OptionalProfileState::Removing),
                ..Operation::default()
            },
        ))
    }

    fn remove_reserved(
        &self,
        root: &Path,
        manifest: &OptionalPackageManifest,
    ) -> Result<OptionalProfileSnapshot, OptionalProfileError> {
        let result = with_installed_runtime_lock(|| {
            invalidate_verified_runtime_receipt();
            let backup = promotion_backup_root(root);
            let candidates = [
                package_root(root),
                backup.clone(),
                retained_v7_package_root(root),
                retained_v6_package_root(root),
                retained_v5_package_root(root),
                retained_v3_package_root(root),
                retained_package_root(root),
                legacy_package_root(root),
                profile_root(root).join("cache"),
                staging_root(root),
            ];
            let mut verified = Vec::with_capacity(candidates.len());
            // Validate every managed chain before removing even the first package.
            for directory in candidates {
                if verify_owned_removal_chain(root, &directory)? {
                    if directory == backup {
                        validate_backup_tree(&directory, 0)?;
                    }
                    verified.push(directory);
                }
            }
            for directory in verified {
                remove_contained_directory(root, &directory)?;
            }
            invalidate_verified_runtime_receipt();
            Ok(())
        });
        if let Err(error) = result {
            self.set_operation(OptionalProfileState::Failed, 0, Some(error.code()), None);
            return Err(error);
        }
        self.clear_operation();
        Ok(snapshot_from(
            manifest,
            if manifest.availability == "withheld" {
                OptionalProfileState::Withheld
            } else {
                OptionalProfileState::Absent
            },
            0,
            None,
        ))
    }
}

pub(crate) fn discover_installed_chatterbox_runtime(
    cancellation: Option<&AtomicBool>,
) -> Result<Option<InstalledChatterboxRuntime>, OptionalProfileError> {
    #[cfg(test)]
    if let Some((root, manifest)) = tests::maf_discovery_inputs() {
        return prepare_and_verify_installed_runtime(&root, &manifest, cancellation).map(Some);
    }
    check_acquisition_cancellation(cancellation)?;
    let manifest = manifest_for_discovery()?;
    if !cfg!(feature = "local-chatterbox-v8-candidate") && manifest.availability != "downloadable" {
        return Ok(None);
    }
    let root = OptionalChatterboxManager::profile_root_for()?;
    match verify_discovered_runtime(root, &manifest, cancellation) {
        Ok(runtime) => Ok(Some(runtime)),
        Err(OptionalProfileError::VerificationFailed) => Ok(None),
        Err(error) => Err(error),
    }
}

pub(crate) fn configure_application_data_root(app: &AppHandle) -> Result<(), OptionalProfileError> {
    if cfg!(feature = "local-chatterbox-v8-candidate")
        && app.config().identifier != "com.voxleaf.chatterboxcandidate"
    {
        return Err(OptionalProfileError::Unavailable);
    }
    let root = app
        .path()
        .app_local_data_dir()
        .map(|path| path.join("tts"))
        .map_err(|_| OptionalProfileError::Unavailable)?;
    if !cfg!(feature = "local-chatterbox-v8-candidate") {
        let manager = app.state::<Arc<OptionalChatterboxManager>>();
        manager.reconcile_staging_at(&root)?;
    }
    APPLICATION_DATA_ROOT
        .set(root)
        .map_err(|_| OptionalProfileError::Unavailable)
}

fn select_at_if_host_admitted(
    manager: &OptionalChatterboxManager,
    root: &Path,
    admitted: bool,
) -> Result<OptionalProfileSnapshot, OptionalProfileError> {
    if !admitted {
        return Err(OptionalProfileError::IncompatibleHost);
    }
    manager.select_at(root)
}

fn select_profile_at(
    manager: &OptionalChatterboxManager,
    root: &Path,
    manifest: &OptionalPackageManifest,
    admitted: bool,
) -> Result<OptionalProfileSnapshot, OptionalProfileError> {
    if cfg!(feature = "local-chatterbox-v8-candidate") && manifest.identity.package_version == "8" {
        #[cfg(feature = "local-chatterbox-v8-candidate")]
        {
            if !admitted {
                return Err(OptionalProfileError::IncompatibleHost);
            }
            let snapshot = exact_local_successor::candidate_snapshot(root, manifest)?;
            return if snapshot.state == OptionalProfileState::Installed {
                Ok(snapshot)
            } else {
                Err(OptionalProfileError::Unavailable)
            };
        }
    }
    select_at_if_host_admitted(manager, root, admitted)
}

fn download_at_if_host_admitted(
    manager: &OptionalChatterboxManager,
    root: &Path,
    confirmation_id: &str,
    admitted: impl FnOnce() -> Result<bool, OptionalProfileError>,
) -> Result<OptionalProfileSnapshot, OptionalProfileError> {
    // Bind before the potentially slow host probe. Cancellation/reselection
    // replaces this identity; it can never grant consent to the old command.
    let attempt = manager.download_attempt_for(confirmation_id)?;
    if !admitted()? {
        return Err(OptionalProfileError::IncompatibleHost);
    }
    manager.download_for_attempt(root, attempt)
}

#[tauri::command]
pub fn optional_chatterbox_download_diagnostic(
    manager: State<'_, Arc<OptionalChatterboxManager>>,
) -> Result<Option<DownloadDiagnostic>, &'static str> {
    manager
        .last_download_error
        .lock()
        .map(|last| *last)
        .map_err(|_| OptionalProfileError::Unavailable.code())
}

#[tauri::command]
pub async fn optional_chatterbox_snapshot(
    manager: State<'_, Arc<OptionalChatterboxManager>>,
    retry_cleanup: Option<bool>,
) -> Result<OptionalProfileSnapshot, &'static str> {
    let manager = Arc::clone(manager.inner());
    tauri::async_runtime::spawn_blocking(move || {
        let root = OptionalChatterboxManager::profile_root_for()?;
        if cfg!(feature = "local-chatterbox-v8-candidate") {
            #[cfg(feature = "local-chatterbox-v8-candidate")]
            return exact_local_successor::candidate_snapshot(root, &manifest_for_discovery()?);
        }
        if retry_cleanup == Some(true) {
            manager.retry_cleanup(root, &exact_manifest()?)
        } else {
            manager.snapshot_at(root)
        }
    })
    .await
    .map_err(|_| OptionalProfileError::Unavailable.code())?
    .map_err(OptionalProfileError::code)
}

#[tauri::command]
pub async fn select_optional_chatterbox(
    manager: State<'_, Arc<OptionalChatterboxManager>>,
    profile_id: String,
) -> Result<OptionalProfileSnapshot, &'static str> {
    if profile_id != PROFILE_ID {
        return Err(OptionalProfileError::Invalid.code());
    }
    let manager = Arc::clone(manager.inner());
    tauri::async_runtime::spawn_blocking(move || {
        let manifest = manifest_for_discovery()?;
        let root = OptionalChatterboxManager::profile_root_for()?;
        select_profile_at(&manager, root, &manifest, host_is_admitted(&manifest)?)
    })
    .await
    .map_err(|_| OptionalProfileError::Unavailable.code())?
    .map_err(OptionalProfileError::code)
}

#[tauri::command]
pub async fn download_optional_chatterbox(
    manager: State<'_, Arc<OptionalChatterboxManager>>,
    profile_id: String,
    confirmation_id: String,
) -> Result<OptionalProfileSnapshot, &'static str> {
    if cfg!(feature = "local-chatterbox-v8-candidate") {
        return Err(OptionalProfileError::Unavailable.code());
    }
    if profile_id != PROFILE_ID {
        return Err(OptionalProfileError::Invalid.code());
    }
    let manager = Arc::clone(manager.inner());
    tauri::async_runtime::spawn_blocking(move || {
        let manifest = exact_manifest()?;
        let root = OptionalChatterboxManager::profile_root_for()?;
        download_at_if_host_admitted(&manager, root, &confirmation_id, || {
            host_is_admitted(&manifest)
        })
    })
    .await
    .map_err(|_| OptionalProfileError::Unavailable.code())?
    .map_err(OptionalProfileError::code)
}

#[tauri::command]
pub async fn cancel_optional_chatterbox(
    manager: State<'_, Arc<OptionalChatterboxManager>>,
    profile_id: String,
) -> Result<OptionalProfileSnapshot, &'static str> {
    if cfg!(feature = "local-chatterbox-v8-candidate") {
        return Err(OptionalProfileError::Unavailable.code());
    }
    if profile_id != PROFILE_ID {
        return Err(OptionalProfileError::Invalid.code());
    }
    let manager = Arc::clone(manager.inner());
    tauri::async_runtime::spawn_blocking(move || {
        let root = OptionalChatterboxManager::profile_root_for()?;
        manager.cancel_at(root)
    })
    .await
    .map_err(|_| OptionalProfileError::Unavailable.code())?
    .map_err(OptionalProfileError::code)
}

#[tauri::command]
pub async fn remove_optional_chatterbox(
    manager: State<'_, Arc<OptionalChatterboxManager>>,
    supervisor: State<'_, Arc<crate::tts_service_supervisor::TtsServiceSupervisor>>,
    profile_id: String,
) -> Result<OptionalProfileSnapshot, &'static str> {
    if cfg!(feature = "local-chatterbox-v8-candidate") {
        return Err(OptionalProfileError::Unavailable.code());
    }
    if profile_id != PROFILE_ID {
        return Err(OptionalProfileError::Invalid.code());
    }
    // The renderer performs identity-first player/scheduler cleanup before
    // invoking removal. Native still terminates an owned child as the final
    // containment guard before the exact package tree can be deleted.
    let manager = Arc::clone(manager.inner());
    let supervisor = Arc::clone(supervisor.inner());
    tauri::async_runtime::spawn_blocking(move || {
        let root = OptionalChatterboxManager::profile_root_for()?;
        manager.remove_after_service_stop(root, &supervisor)
    })
    .await
    .map_err(|_| OptionalProfileError::Unavailable.code())?
    .map_err(OptionalProfileError::code)
}

#[cfg(test)]
mod tests;

#[cfg(test)]
pub(crate) use tests::InstalledTestTree;

#[cfg(any(
    feature = "local-chatterbox-v8-candidate",
    all(test, windows, feature = "release-locked-runtime")
))]
mod exact_local_successor;

#[cfg(all(test, windows, feature = "release-locked-runtime"))]
pub(crate) use exact_local_successor::admit_exact_local_v8;
