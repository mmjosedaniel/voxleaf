//! Explicit published-v9 diagnostics through the production command and supervisor.
use super::*;
use sha2::{Digest, Sha256};
use std::io::Read;

const MANIFEST_SHA256: &str = "dc3a35119b505b44e1ec640d9b2ae099b35cb1211b7760f247f6870dced51e76";

fn hash_file(path: &Path) -> String {
    let mut file = fs::File::open(path).unwrap();
    let mut digest = Sha256::new();
    let mut buffer = [0_u8; 65_536];
    loop {
        let count = file.read(&mut buffer).unwrap();
        if count == 0 {
            break;
        }
        digest.update(&buffer[..count]);
    }
    crate::sha256_hex::encode_sha256(digest.finalize())
}

fn package() -> PathBuf {
    let root = PathBuf::from(
        std::env::var_os("VOXLEAF_V9_RUNTIME").expect("verified published v9 root required"),
    );
    let root = root.canonicalize().unwrap();
    assert_eq!(
        hash_file(&root.join("runtime-manifest-v9.json")),
        MANIFEST_SHA256
    );
    root
}

fn verify_runtime(root: &Path) {
    let manifest: Value =
        serde_json::from_slice(&fs::read(root.join("runtime-manifest-v9.json")).unwrap()).unwrap();
    let files = manifest["files"].as_array().unwrap();
    for entry in files {
        let path = root.join(entry["path"].as_str().unwrap());
        assert_eq!(
            fs::metadata(&path).unwrap().len(),
            entry["sizeBytes"].as_u64().unwrap()
        );
        assert_eq!(hash_file(&path), entry["sha256"].as_str().unwrap());
    }
    eprintln!("native-v9: verified {} manifest-owned files", files.len());
}

fn scratch(label: &str) -> PathBuf {
    let base = PathBuf::from(
        std::env::var_os("VOXLEAF_V9_SCRATCH").expect("short disposable scratch root required"),
    );
    assert!(base.is_absolute());
    let root = base.join(format!("{label}-{}", std::process::id()));
    assert!(!root.exists(), "use a fresh diagnostic root");
    fs::create_dir_all(&root).unwrap();
    root
}

fn runtime(root: &Path, models: &Path, cache: &Path, language: &'static str) -> ExactRuntime {
    let site = root.join("runtime/Lib/site-packages");
    ExactRuntime {
        python: root.join("runtime/python.exe"),
        model_root: models.to_path_buf(),
        service_source: site.clone(),
        service_site_packages: site,
        service_module: "voxleaf_tts.chatterbox_service",
        runtime_environment: vec![("VOXLEAF_TTS_RUNTIME_CHATTERBOX_LANGUAGE", language)],
        numba_cache_root: Some(cache.to_path_buf()),
        protocol: TtsChildProtocol::V1,
    }
}

#[test]
#[ignore = "explicit verified published v9; cold private loader and controlled negatives, no models"]
#[allow(clippy::assertions_on_constants)]
fn packaged_v9_private_loader() {
    assert!(cfg!(feature = "release-locked-runtime"));
    let root = package();
    verify_runtime(&root);
    let scratch = scratch("loader");
    let exact = runtime(&root, &scratch, &scratch.join("cache"), "es");
    let output = exact
        .command()
        .unwrap()
        .arg("--loader-probe")
        .output()
        .unwrap();
    assert!(
        output.status.success(),
        "cold private dependency import failed: {:?}",
        output.status.code()
    );
    let report: Value = serde_json::from_slice(&output.stdout).unwrap();
    assert_eq!(report["torch"], "2.9.1+cu128");
    assert_eq!(report["cudaInitialized"], false);
    assert_eq!(
        report["privateDllOrigins"],
        json!([
            "vcruntime140.dll",
            "vcruntime140_1.dll",
            "Lib/site-packages/sklearn/.libs/msvcp140.dll"
        ])
    );
    eprintln!("native-v9-loader: {report}");
    for invalid in [false, true] {
        let site = scratch.join(if invalid { "invalid" } else { "missing" });
        fs::create_dir_all(site.join("sklearn/.libs")).unwrap();
        if invalid {
            fs::write(
                site.join("sklearn/.libs/msvcp140.dll"),
                b"invalid DLL fixture",
            )
            .unwrap();
        }
        let negative = ExactRuntime {
            service_source: site.clone(),
            service_site_packages: site,
            ..exact.clone()
        };
        let output = negative
            .command()
            .unwrap()
            .arg("--loader-probe")
            .output()
            .unwrap();
        assert!(!output.status.success());
        assert!(
            output.stdout.is_empty(),
            "negative must not enter service or import diagnostic"
        );
    }
    assert!(!scratch.read_dir().unwrap().any(|entry| {
        entry
            .unwrap()
            .path()
            .extension()
            .is_some_and(|ext| ext == "wav")
    }));
    fs::write(
        scratch.join("loader-result.json"),
        serde_json::to_vec_pretty(&report).unwrap(),
    )
    .unwrap();
}

struct StopOwnedSupervisor(Arc<TtsServiceSupervisor>);
impl Drop for StopOwnedSupervisor {
    fn drop(&mut self) {
        let _ = self.0.force_stop();
        CHATTERBOX_OBSERVER.with(|slot| *slot.borrow_mut() = None);
    }
}

#[cfg(feature = "release-locked-runtime")]
#[test]
#[ignore = "explicit verified local v8, six models, and the native CUDA host"]
fn vf0114_packaged_v8_distinguishes_torch_cuda_loss_during_owned_prepare() {
    use crate::host_profile_detection::optional_cuda_bf16_profile_admitted;
    use crate::tts_optional_chatterbox::admit_exact_local_v8;

    let base = PathBuf::from(
        std::env::var_os("VOXLEAF_V8_SCRATCH").expect("short disposable v8 scratch root required"),
    );
    assert!(base.is_absolute());
    let scratch = base
        .canonicalize()
        .unwrap()
        .join(format!("prepare-{}", std::process::id()));
    fs::create_dir(&scratch).unwrap();
    struct RemoveOwnedScratch(PathBuf);
    impl Drop for RemoveOwnedScratch {
        fn drop(&mut self) {
            if self.0.is_dir() {
                let _ = fs::remove_dir_all(&self.0);
            }
        }
    }
    let _scratch_cleanup = RemoveOwnedScratch(scratch.clone());
    let package = admit_exact_local_v8(&scratch);
    let check_cuda = || {
        let _guard = crate::host_profile_detection::PROBE_TEST.lock().unwrap();
        assert!(optional_cuda_bf16_profile_admitted(0, 0, 0, 0, 0).unwrap());
    };
    check_cuda();
    let supervisor = Arc::new(TtsServiceSupervisor::with_child(ServiceChild::Unavailable));
    let _stop = StopOwnedSupervisor(Arc::clone(&supervisor));
    let empty_models = scratch.join("empty-model-control");
    fs::create_dir(&empty_models).unwrap();
    for (condition, expected) in [
        (
            "torch-cuda-hidden",
            Some(TtsNativeFailure::TorchCudaUnavailable),
        ),
        (
            "model-files-missing",
            Some(TtsNativeFailure::InternalFailure),
        ),
        ("healthy", None),
    ] {
        let mut exact = ExactRuntime::installed_chatterbox(package.clone(), "es");
        if condition == "torch-cuda-hidden" {
            exact
                .runtime_environment
                .push(("CUDA_VISIBLE_DEVICES", "-1"));
        } else if condition == "model-files-missing" {
            exact.model_root.clone_from(&empty_models);
        }
        *supervisor.child_configuration.lock().unwrap() = ServiceChild::Exact(exact);
        let start_request = format!("start:vf0114-{condition}");
        supervisor.start_owned(Some(start_request.clone())).unwrap();
        let current = supervisor.active_session().unwrap();
        let service_id = current.service_instance_id.clone();
        assert_eq!(current.protocol, TtsChildProtocol::V2);
        let prepared = supervisor.prepare_measured_for(Some(&service_id));
        if let Some(expected) = expected {
            assert_eq!(prepared.unwrap_err(), expected);
            assert!(current.process.lock().unwrap().is_none());
            assert!(supervisor.active_session().is_err());
        } else {
            verify_exact_capabilities(&prepared.unwrap().records).unwrap();
        }
        let receipt = supervisor
            .shutdown_owned(Some(&service_id), Some(&start_request))
            .unwrap();
        assert_eq!(receipt[1], state_control(&service_id, "stopped"));
        assert!(current.process.lock().unwrap().is_none());
        assert!(supervisor.active_session().is_err());
        assert!(supervisor.lifecycle.lock().unwrap().active.is_none());
        check_cuda();
        eprintln!(
            "native-v8-prepare: {condition} => {} (owned child contained; native CUDA available)",
            expected.map_or("ready", TtsNativeFailure::code)
        );
    }
    fs::remove_dir_all(&scratch).unwrap();
    assert!(!scratch.exists());
}

#[test]
#[ignore = "explicit published v9 and exact models; sequential real supervised ES/EN, no downloads"]
#[allow(clippy::assertions_on_constants)]
fn packaged_v9_supervised_bilingual() {
    assert!(cfg!(feature = "release-locked-runtime"));
    let root = package();
    let models = PathBuf::from(
        std::env::var_os("VOXLEAF_V9_MODELS").expect("six verified existing model files required"),
    )
    .canonicalize()
    .unwrap();
    let scratch = scratch("bilingual");
    let observer = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../../scripts/test-chatterbox-runtime-smoke.py")
        .canonicalize()
        .unwrap();
    let supervisor = Arc::new(TtsServiceSupervisor::with_child(ServiceChild::Unavailable));
    let _cleanup = StopOwnedSupervisor(Arc::clone(&supervisor));
    let mut receipts = Vec::new();
    let mut previous_id = None;
    for language in ["es", "en"] {
        let exact = runtime(&root, &models, &scratch.join("cache"), language);
        let observed_path = scratch.join(format!("{language}-observation.json"));
        CHATTERBOX_OBSERVER.with(|slot| {
            *slot.borrow_mut() = Some((
                exact.python.clone(),
                observer.clone(),
                observed_path.clone(),
            ))
        });
        *supervisor.child_configuration.lock().unwrap() = ServiceChild::Exact(exact);
        let started = Instant::now();
        supervisor.start().unwrap();
        let id = supervisor
            .active_session()
            .unwrap()
            .service_instance_id
            .clone();
        assert_ne!(previous_id.as_ref(), Some(&id));
        let prepared = supervisor.prepare_measured().unwrap();
        verify_exact_capabilities(&prepared.records).unwrap();
        let mut segment = fixture_segment();
        segment["text"] = json!(if language == "es" {
            "La prueba conserva 0.25 % y 12:14:30 sin guardar audio."
        } else {
            "This test preserves 0.25 % and 12:14:30 without saving audio."
        });
        let audio = supervisor.synthesize(segment.clone()).unwrap();
        host_diagnostics::verify_exact_audio(&audio).unwrap();
        assert!(
            audio
                .chunks_exact(4)
                .all(|sample| f32::from_le_bytes(sample.try_into().unwrap()).is_finite())
        );
        assert!(
            audio
                .chunks_exact(4)
                .any(|sample| f32::from_le_bytes(sample.try_into().unwrap()).abs() > 0.00001)
        );
        let pcm_bytes = audio.len();
        drop(audio);
        supervisor.health().unwrap();
        let generation = Arc::clone(&supervisor);
        let worker = thread::spawn(move || generation.synthesize(segment));
        let deadline = Instant::now() + HANDSHAKE_TIMEOUT;
        let active = loop {
            let lifecycle = supervisor.lifecycle.lock().unwrap();
            if lifecycle.state == "generating"
                && let Some(active) = &lifecycle.active
            {
                break active.clone();
            }
            drop(lifecycle);
            assert!(
                Instant::now() < deadline,
                "in-flight generation not observed"
            );
            thread::sleep(POLL_INTERVAL);
        };
        let cancel_started = Instant::now();
        supervisor
            .cancel(CancelScope {
                session_id: active.session_id,
                generation_id: active.generation_id,
                segment_id: active.segment_id,
            })
            .unwrap();
        assert_eq!(worker.join().unwrap(), Err(TtsNativeFailure::Cancelled));
        let cancel_ms = cancel_started.elapsed().as_millis();
        assert!(cancel_ms <= TERMINATION_TIMEOUT.as_millis());
        assert!(supervisor.session.lock().unwrap().is_none());
        assert!(supervisor.lifecycle.lock().unwrap().active.is_none());
        let observation: Value = serde_json::from_slice(&fs::read(observed_path).unwrap()).unwrap();
        assert_eq!(observation["networkAttempts"], 0);
        assert_eq!(observation["audioFilesWritten"], 0);
        assert_eq!(observation["cudaCapability"], json!([12, 0]));
        assert!(
            observation["activationDtypes"].is_array(),
            "effective activation dtype must be observed"
        );
        let receipt = json!({"language":language,"pcmBytes":pcm_bytes,"cancelMs":cancel_ms,"elapsedMs":started.elapsed().as_millis(),"loadMs":prepared.load_elapsed.as_millis(),"warmMs":prepared.warm_elapsed.as_millis(),"observation":observation});
        eprintln!("native-v9-supervisor: {receipt}");
        receipts.push(receipt);
        previous_id = Some(id);
    }
    supervisor.force_stop().unwrap();
    verify_runtime(&root);
    fs::write(
        scratch.join("bilingual-result.json"),
        serde_json::to_vec_pretty(&receipts).unwrap(),
    )
    .unwrap();
}
