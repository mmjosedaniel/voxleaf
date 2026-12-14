//! Checked-in package metadata and validation for the supported release identities.

use super::{OptionalProfileError, PACKAGE_VERSION, PROFILE_ID};
use serde::Deserialize;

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
    "../../../../../services/tts/release/optional/chatterbox/optional-package-manifest-v9.json"
);
pub(super) const MODEL_DOWNLOAD_BYTES: u64 = 3_208_951_924;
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

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct OptionalPackageManifest {
    schema_version: u8,
    pub(super) availability: String,
    pub(super) identity: OptionalIdentity,
    languages: Vec<String>,
    pub(super) layout: OptionalLayout,
    licences: OptionalLicences,
    pub(super) limits: AcquisitionLimits,
    pub(super) measurements: Option<AcquisitionMeasurements>,
    pub(super) model_artifacts: Vec<DownloadArtifact>,
    pub(super) requirements: OptionalRequirements,
    pub(super) provenance: OptionalProvenance,
    pub(super) runtime: OptionalRuntime,
    pub(super) withholding_reason: Option<String>,
    pub(super) runtime_artifact: Option<RuntimeArtifact>,
    pub(super) runtime_correction: Option<RuntimeCorrection>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct OptionalIdentity {
    profile_id: String,
    pub(super) package_version: String,
    engine_version: String,
    model_id: String,
    model_revision: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct OptionalLayout {
    root: String,
    staging: String,
    pub(super) installed: String,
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
pub(super) struct OptionalRequirements {
    platform: String,
    provider: String,
    precision: String,
    pub(super) minimum_logical_processors: u64,
    pub(super) minimum_total_ram_mi_b: u64,
    pub(super) minimum_available_ram_mi_b: u64,
    pub(super) measured_peak_dedicated_vram_mi_b: u64,
    pub(super) minimum_total_dedicated_vram_mi_b: u64,
    pub(super) minimum_available_dedicated_vram_mi_b: u64,
    pub(super) recommended_total_dedicated_vram_mi_b: u64,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct OptionalProvenance {
    chatterbox_source: String,
    model_card: String,
    perth_source: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct OptionalRuntime {
    adapter_sha256: String,
    service_sha256: String,
    torch_version: String,
    pub(super) dependency_lock: LockedDependency,
    release_tag: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct LockedDependency {
    pub(super) path: String,
    pub(super) sha256: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct AcquisitionLimits {
    maximum_concurrency: u64,
    maximum_installed_bytes: u64,
    pub(super) maximum_redirects: usize,
    pub(super) maximum_runtime_archive_bytes: u64,
    pub(super) maximum_runtime_installed_bytes: u64,
    pub(super) maximum_runtime_part_bytes: u64,
    pub(super) maximum_runtime_parts: usize,
    maximum_staging_bytes: u64,
    maximum_transfer_bytes: u64,
    maximum_user_disclosed_free_bytes: u64,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct AcquisitionMeasurements {
    pub(super) cold_start_seconds: u64,
    pub(super) download_bytes: u64,
    pub(super) installed_bytes: u64,
    pub(super) minimum_free_bytes: u64,
    pub(super) temporary_bytes: u64,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct DownloadArtifact {
    pub(super) filename: String,
    pub(super) url: String,
    pub(super) sha256: String,
    pub(super) download_bytes: u64,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct RuntimeArtifact {
    pub(super) archive_sha256: String,
    pub(super) installed_bytes: u64,
    pub(super) parts: Vec<DownloadArtifact>,
    pub(super) runtime_manifest_sha256: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct RuntimeCorrection {
    pub(super) accepted_runtime_manifest_sha256: String,
    files: Vec<RuntimeCorrectionFile>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct RuntimeCorrectionFile {
    path: String,
    sha256: String,
    size_bytes: u64,
}

pub(super) fn exact_manifest() -> Result<OptionalPackageManifest, OptionalProfileError> {
    let manifest = serde_json::from_slice::<OptionalPackageManifest>(MANIFEST_BYTES)
        .map_err(|_| OptionalProfileError::Invalid)?;
    validate_manifest(&manifest)?;
    Ok(manifest)
}

pub(super) fn validate_sha256(value: &str) -> bool {
    value.len() == 64
        && value
            .bytes()
            .all(|byte| byte.is_ascii_hexdigit() && !byte.is_ascii_uppercase())
}

pub(super) fn validate_manifest(
    manifest: &OptionalPackageManifest,
) -> Result<(), OptionalProfileError> {
    validate_manifest_version(manifest, PACKAGE_VERSION)
}

pub(super) fn validate_manifest_version(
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
