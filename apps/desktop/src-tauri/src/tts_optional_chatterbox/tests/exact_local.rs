//! Opt-in admission of the exact published parts; never touches user app data.

use super::*;
use std::{cell::RefCell, collections::HashMap, rc::Rc};

type LocalSources = Rc<HashMap<PathBuf, (PathBuf, RuntimePart)>>;

fn arm_local_download(sources: LocalSources, seen: Rc<RefCell<HashSet<PathBuf>>>) {
    DOWNLOAD_HOOK.with(|slot| {
        *slot.borrow_mut() = Some(Box::new(move |destination, cancelled| {
            // Re-arm even after the ninth request: an extra request must fail,
            // never fall through to the real HTTP downloader.
            arm_local_download(Rc::clone(&sources), Rc::clone(&seen));
            let (source, identity) = sources
                .get(destination)
                .ok_or(OptionalProfileError::VerificationFailed)?;
            if !seen.borrow_mut().insert(destination.to_path_buf()) {
                return Err(OptionalProfileError::VerificationFailed);
            }
            if cancelled.load(Ordering::Acquire) {
                return Err(OptionalProfileError::Cancelled);
            }
            fs::copy(source, destination).map_err(|_| OptionalProfileError::DownloadFailed)?;
            verify_downloaded_artifact(identity, destination, cancelled)?;
            eprintln!("exact-local: verified artifact {}", seen.borrow().len());
            Ok(())
        }));
    });
}

struct ClearDownloadHook;

impl Drop for ClearDownloadHook {
    fn drop(&mut self) {
        DOWNLOAD_HOOK.with(|slot| *slot.borrow_mut() = None);
    }
}

#[test]
#[ignore = "explicit exact local artifacts and models; no HTTP or user installation"]
fn optional_v9_exact_local_acquisition_replay() {
    exact_local_acquisition_replay(true);
}

#[test]
#[ignore = "explicit exact local artifacts and models; admission only, no inference or HTTP"]
fn optional_v9_exact_local_admission_replay() {
    exact_local_acquisition_replay(false);
}

#[allow(clippy::assertions_on_constants)] // Reject explicit runs without release admission.
fn exact_local_acquisition_replay(inference: bool) {
    assert!(cfg!(feature = "release-locked-runtime"));
    let parts = PathBuf::from(std::env::var_os("VOXLEAF_V9_PARTS").expect("parts directory"));
    let models = PathBuf::from(std::env::var_os("VOXLEAF_V9_MODELS").expect("models directory"));
    assert!(parts.is_absolute() && models.is_absolute());
    let root = TestRoot::new();
    let authority = exact_manifest().unwrap();
    assert_eq!(authority.identity.package_version, "9");
    let downloads = staging_root(&root.0).join("operation/downloads");
    let mut sources = HashMap::new();
    for part in &authority.runtime_artifact.as_ref().unwrap().parts {
        sources.insert(
            downloads.join("runtime").join(&part.filename),
            (parts.join(&part.filename), part.clone()),
        );
    }
    for model in &authority.model_artifacts {
        sources.insert(
            downloads.join("models").join(&model.filename),
            (
                models.join(&model.filename),
                RuntimePart {
                    filename: model.filename.clone(),
                    url: model.url.clone(),
                    sha256: model.sha256.clone(),
                    download_bytes: model.download_bytes,
                },
            ),
        );
    }
    assert_eq!(sources.len(), 9);
    assert!(sources.values().all(|(source, _)| source.is_file()));
    let retained = retained_v7_package_root(&root.0);
    let older = retained_v6_package_root(&root.0);
    let unrelated = root.0.join("unrelated");
    for directory in [&retained, &older, &unrelated] {
        fs::create_dir_all(directory).unwrap();
        fs::write(directory.join("keep.bin"), b"synthetic sentinel").unwrap();
    }
    let manager = Arc::new(OptionalChatterboxManager::default());
    assert_eq!(
        manager.select_at(&root.0).unwrap().state,
        OptionalProfileState::Confirming
    );
    // Cancel the first transfer, then reacquire through a new confirmation.
    let _clear = ClearDownloadHook;
    let cancelling = Arc::clone(&manager);
    let cancel_root = root.0.clone();
    DOWNLOAD_HOOK.with(|slot| {
        *slot.borrow_mut() = Some(Box::new(move |destination, cancelled| {
            fs::write(destination, b"synthetic partial transfer").unwrap();
            assert_eq!(
                cancelling.cancel_at(&cancel_root).unwrap().state,
                OptionalProfileState::Downloading
            );
            assert!(cancelled.load(Ordering::Acquire));
            Err(OptionalProfileError::Cancelled)
        }));
    });
    let cancelled = manager.download_at(&root.0).unwrap();
    assert_eq!(cancelled.state, OptionalProfileState::Failed);
    assert_eq!(cancelled.failure, Some("tts-optional-profile-unavailable"));
    assert!(!staging_root(&root.0).exists());
    assert!(!package_root(&root.0).exists());
    assert_eq!(
        fs::read(retained.join("keep.bin")).unwrap(),
        b"synthetic sentinel"
    );
    assert_eq!(
        manager.select_at(&root.0).unwrap().state,
        OptionalProfileState::Confirming
    );
    let seen = Rc::new(RefCell::new(HashSet::new()));
    arm_local_download(Rc::new(sources), Rc::clone(&seen));
    if !inference {
        let locked_path = staging_root(&root.0).join("operation/retained.bin");
        AFTER_COMMIT_HOOK.with(|slot| {
            *slot.borrow_mut() = Some(Box::new(move || {
                use std::os::windows::fs::OpenOptionsExt;
                fs::write(&locked_path, b"owned cleanup control").unwrap();
                CLEANUP_LOCK.with(|lock| {
                    *lock.borrow_mut() = Some(
                        fs::OpenOptions::new()
                            .read(true)
                            .share_mode(0)
                            .open(&locked_path)
                            .unwrap(),
                    );
                });
            }));
        });
        let acquired = manager.download_at(&root.0);
        CLEANUP_LOCK.with(|slot| slot.borrow_mut().take());
        assert_eq!(acquired, Err(OptionalProfileError::CleanupFailed));
        assert!(
            manager
                .snapshot_at(&root.0)
                .unwrap()
                .installed_bytes
                .is_some()
        );
        let installed = package_root(&root.0).join("runtime/python.exe");
        let held = root.0.join("held-python.exe");
        fs::rename(&installed, &held).unwrap();
        let checked = manager.retry_cleanup(&root.0, &authority).unwrap();
        assert_eq!(checked.failure, Some("installed-package-invalid"));
        assert_eq!(checked.installed_bytes, None);
        assert_eq!(manager.snapshot_at(&root.0).unwrap().installed_bytes, None);
        assert!(
            manager
                .operation
                .lock()
                .unwrap()
                .post_commit_cleanup
                .is_some()
        );
        fs::rename(&held, &installed).unwrap();
        assert_eq!(
            manager.retry_cleanup(&root.0, &authority).unwrap().state,
            OptionalProfileState::Installed
        );
        eprintln!(
            "exact-local: VF-0038/VF-0043 invalid Check and repaired retry passed without reacquisition"
        );
    } else {
        assert_eq!(
            manager.download_at(&root.0).unwrap().state,
            OptionalProfileState::Installed
        );
    }
    assert_eq!(seen.borrow().len(), 9);
    assert!(!staging_root(&root.0).exists());
    assert_eq!(
        fs::read(retained.join("keep.bin")).unwrap(),
        b"synthetic sentinel"
    );
    invalidate_verified_runtime_receipt();
    let fresh = OptionalChatterboxManager::default();
    assert_eq!(
        fresh.snapshot_at(&root.0).unwrap().state,
        OptionalProfileState::Installed
    );
    let runtime = prepare_and_verify_installed_runtime(&root.0, &authority, None).unwrap();
    assert_eq!(runtime.protocol, TtsChildProtocol::V1);
    assert_eq!(
        fs::metadata(package_root(&root.0).join(RUNTIME_MANIFEST_NAME))
            .unwrap()
            .len(),
        MAXIMUM_RUNTIME_MANIFEST_BYTES
    );
    assert_eq!(
        fs::read(older.join("keep.bin")).unwrap(),
        b"synthetic sentinel"
    );

    // Exercise the interpreter admitted at cb/9, with bounded synthetic audio.
    let script = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../../scripts/test-chatterbox-runtime-smoke.py");
    for language in ["es", "en"].into_iter().filter(|_| inference) {
        let mut child =
            std::process::Command::new(package_root(&root.0).join("runtime/python.exe"))
                .args(["-I", "-B"])
                .arg(&script)
                .args(["--package-version", "9", "--language", language, "--models"])
                .arg(package_root(&root.0).join("models"))
                .env("HF_HUB_OFFLINE", "1")
                .env("TRANSFORMERS_OFFLINE", "1")
                .env("NUMBA_CACHE_DIR", root.0.join("numba"))
                .spawn()
                .unwrap();
        let started = std::time::Instant::now();
        loop {
            if let Some(status) = child.try_wait().unwrap() {
                assert!(status.success(), "admitted runtime smoke failed");
                break;
            }
            if started.elapsed() > Duration::from_secs(180) {
                let killed = std::process::Command::new("taskkill.exe")
                    .args(["/PID", &child.id().to_string(), "/T", "/F"])
                    .status()
                    .expect("terminate the task-owned smoke process tree");
                assert!(killed.success(), "smoke process-tree termination failed");
                child.wait().unwrap();
                panic!("admitted runtime smoke timed out");
            }
            thread::sleep(Duration::from_millis(100));
        }
    }
    invalidate_verified_runtime_receipt();
    prepare_and_verify_installed_runtime(&root.0, &authority, None).unwrap();
    assert_eq!(
        fresh.remove_at(&root.0).unwrap().state,
        OptionalProfileState::Absent
    );
    assert!(!package_root(&root.0).exists());
    assert!(!retained.exists());
    assert!(!older.exists());
    assert_eq!(
        fs::read(unrelated.join("keep.bin")).unwrap(),
        b"synthetic sentinel"
    );
    eprintln!(
        "exact-local: admission, rediscovery, integrity and owned removal passed; inference={inference}"
    );
}
