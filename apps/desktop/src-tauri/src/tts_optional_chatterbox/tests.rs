use super::manifest::{
    AcquisitionMeasurements, MODEL_DOWNLOAD_BYTES, validate_manifest, validate_manifest_version,
};
use super::*;
#[cfg(windows)]
mod exact_local;
use std::{
    sync::{
        Barrier,
        atomic::{AtomicU64, Ordering},
    },
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};

static COUNTER: AtomicU64 = AtomicU64::new(1);

type CafSpaceProbe = Box<dyn FnOnce(&Path) -> Result<u64, OptionalProfileError>>;
thread_local! {
    static CAF_SPACE_PROBE: std::cell::RefCell<Option<CafSpaceProbe>> = const { std::cell::RefCell::new(None) };
}

#[test]
fn cfr22_failed_transfer_does_not_claim_installed_bytes() {
    let root = TestRoot::new();
    let authority = write_runtime(&root.0.join("synthetic-authority"));
    let manager = OptionalChatterboxManager::default();
    manager.set_operation(
        OptionalProfileState::Failed,
        0,
        Some(OptionalProfileError::DownloadFailed.code()),
        None,
    );
    let snapshot = manager.snapshot_with_manifest(&root.0, &authority).unwrap();
    assert_eq!(snapshot.state, OptionalProfileState::Failed);
    assert_eq!(snapshot.installed_bytes, None);
}

pub(super) fn caf_space_probe(root: &Path) -> Option<Result<u64, OptionalProfileError>> {
    CAF_SPACE_PROBE.with(|probe| probe.borrow_mut().take().map(|probe| probe(root)))
}

#[test]
fn caf_r1_3_staging_only_restart_remains_discoverable_without_poll_cleanup() {
    let root = TestRoot::new();
    let staging = staging_root(&root.0);
    fs::create_dir_all(&staging).unwrap();
    fs::write(staging.join("owned.partial"), b"partial").unwrap();
    let manager = OptionalChatterboxManager::default();
    assert_eq!(
        manager.snapshot_at(&root.0).unwrap().state,
        OptionalProfileState::Failed
    );
    assert!(staging.join("owned.partial").exists());
    manager.remove_at(&root.0).unwrap();
    assert!(!staging.exists());
    let authority = write_runtime(&package_root(&root.0));
    fs::create_dir_all(&staging).unwrap();
    fs::write(staging.join("owned.partial"), b"partial").unwrap();
    assert_eq!(
        manager
            .snapshot_with_manifest(&root.0, &authority)
            .unwrap()
            .state,
        OptionalProfileState::Installed
    );
    assert_eq!(fs::read(staging.join("owned.partial")).unwrap(), b"partial");
    let backup = promotion_backup_root(&root.0);
    fs::create_dir_all(&backup).unwrap();
    let retained = backup.join("retained.bin");
    fs::write(&retained, b"owned backup").unwrap();
    manager.reconcile_staging_at(&root.0).unwrap();
    assert!(!staging.exists());
    assert_eq!(fs::read(&retained).unwrap(), b"owned backup");
    assert_eq!(
        manager
            .snapshot_with_manifest(&root.0, &authority)
            .unwrap()
            .state,
        OptionalProfileState::Installed,
    );
}

#[cfg(windows)]
#[test]
fn cfr05_startup_and_check_retry_preserve_installed_and_backup_during_staging_recovery() {
    use std::os::windows::fs::OpenOptionsExt;
    let root = TestRoot::new();
    let authority = write_runtime(&package_root(&root.0));
    let backup = promotion_backup_root(&root.0);
    fs::create_dir_all(&backup).unwrap();
    let retained = backup.join("retained.bin");
    fs::write(&retained, b"previous").unwrap();
    let staging = staging_root(&root.0);
    fs::create_dir_all(&staging).unwrap();
    let partial = staging.join("locked.partial");
    fs::write(&partial, b"partial").unwrap();
    let lock = fs::OpenOptions::new()
        .read(true)
        .share_mode(0)
        .open(&partial)
        .unwrap();
    let manager = OptionalChatterboxManager::default();
    manager.reconcile_staging_at(&root.0).unwrap();
    let blocked = manager.snapshot_with_manifest(&root.0, &authority).unwrap();
    assert_eq!(blocked.state, OptionalProfileState::Failed);
    assert_eq!(
        blocked.failure,
        Some(OptionalProfileError::CleanupFailed.code())
    );
    assert_eq!(blocked.installed_bytes, None);
    assert!(partial.exists());
    assert_eq!(fs::read(&retained).unwrap(), b"previous");
    drop(lock);
    manager.set_operation(
        OptionalProfileState::Downloading,
        0,
        None,
        Some(Arc::new(AtomicBool::new(false))),
    );
    assert_eq!(
        manager.retry_cleanup(&root.0, &authority).unwrap().state,
        OptionalProfileState::Downloading
    );
    assert_eq!(fs::read(&partial).unwrap(), b"partial");
    manager.clear_operation();
    assert_eq!(
        manager.retry_cleanup(&root.0, &authority).unwrap().state,
        OptionalProfileState::Installed
    );
    assert!(!staging.exists());
    assert_eq!(fs::read(&retained).unwrap(), b"previous");
    fs::write(&staging, b"ambiguous path").unwrap();
    let refused = manager.retry_cleanup(&root.0, &authority).unwrap();
    assert_eq!(refused.state, OptionalProfileState::Failed);
    assert_eq!(
        refused.failure,
        Some(OptionalProfileError::CleanupFailed.code())
    );
    assert_eq!(fs::read(&staging).unwrap(), b"ambiguous path");
    assert_eq!(fs::read(&retained).unwrap(), b"previous");
    fs::remove_file(&staging).unwrap();
    assert_eq!(
        manager.retry_cleanup(&root.0, &authority).unwrap().state,
        OptionalProfileState::Installed
    );
    assert_eq!(fs::read(&retained).unwrap(), b"previous");
}

#[cfg(windows)]
#[test]
fn caf_r8_2_failed_staging_cleanup_prevents_disk_probe() {
    use std::os::windows::fs::OpenOptionsExt;
    let root = TestRoot::new();
    let manager = OptionalChatterboxManager::default();
    manager.select_at(&root.0).unwrap();
    let staging = staging_root(&root.0);
    fs::create_dir_all(&staging).unwrap();
    let path = staging.join("locked.partial");
    fs::write(&path, b"owned incomplete").unwrap();
    let held = fs::OpenOptions::new()
        .read(true)
        .share_mode(0)
        .open(&path)
        .unwrap();
    let probed = Arc::new(AtomicBool::new(false));
    let called = Arc::clone(&probed);
    CAF_SPACE_PROBE.with(|probe| {
        *probe.borrow_mut() = Some(Box::new(move |_| {
            called.store(true, Ordering::Release);
            Ok(u64::MAX)
        }))
    });
    let result = manager.download_at(&root.0);
    CAF_SPACE_PROBE.with(|probe| probe.borrow_mut().take());
    drop(held);
    assert_eq!(result, Err(OptionalProfileError::CleanupFailed));
    assert!(!probed.load(Ordering::Acquire));
    assert_eq!(fs::read(path).unwrap(), b"owned incomplete");
}

#[test]
fn caf_r8_1_sole_backup_is_preserved_before_promotion() {
    let root = TestRoot::new();
    let staging = staging_root(&root.0).join("operation/package");
    let authority = write_runtime(&staging);
    let backup = promotion_backup_root(&root.0);
    fs::create_dir_all(&backup).unwrap();
    fs::write(backup.join("recover.bin"), b"only recovery copy").unwrap();
    assert_eq!(
        promote(&root.0, &staging, &authority, None),
        Err(OptionalProfileError::CleanupFailed)
    );
    assert_eq!(
        fs::read(backup.join("recover.bin")).unwrap(),
        b"only recovery copy"
    );
    assert!(!package_root(&root.0).exists());
    assert!(staging.exists());
}

#[test]
fn caf_r8_2_disk_probe_follows_owned_staging_reclamation() {
    for extra in [0, 1] {
        let root = TestRoot::new();
        let manager = OptionalChatterboxManager::default();
        manager.select_at(&root.0).unwrap();
        let cancel = manager.download_attempt().unwrap();
        let staging = staging_root(&root.0);
        fs::create_dir_all(&staging).unwrap();
        fs::write(staging.join("old.partial"), b"old").unwrap();
        let observed = Arc::new(AtomicBool::new(false));
        let observed_probe = Arc::clone(&observed);
        let minimum = exact_manifest()
            .unwrap()
            .measurements
            .unwrap()
            .minimum_free_bytes;
        CAF_SPACE_PROBE.with(|probe| {
            *probe.borrow_mut() = Some(Box::new(move |root| {
                observed_probe.store(!staging_root(root).exists(), Ordering::Release);
                // Stop at the first transfer checkpoint; never initiate network IO.
                cancel.store(true, Ordering::Release);
                Ok(minimum - extra)
            }))
        });
        let result = manager.download_at(&root.0);
        assert!(observed.load(Ordering::Acquire));
        if extra == 0 {
            assert_eq!(result.unwrap().state, OptionalProfileState::Absent);
        } else {
            assert_eq!(result, Err(OptionalProfileError::InsufficientSpace));
        }
        assert!(!staging.exists());
    }
}

#[test]
fn rcf14_bounds_both_manifest_verification_and_cleanup() {
    let root = TestRoot::new();
    let authority = write_runtime(&root.0);
    let path = root.0.join(runtime_manifest_name(&authority));
    let original = fs::read(&path).unwrap();
    for bytes in [
        vec![b' '; MAXIMUM_RUNTIME_MANIFEST_BYTES as usize + 1],
        original[..original.len() - 1].to_vec(),
        vec![b'!'; original.len()],
    ] {
        fs::write(&path, bytes).unwrap();
        assert!(matches!(
            verify_runtime_cancellable(&root.0, &authority, None),
            Err(OptionalProfileError::VerificationFailed)
        ));
        assert!(matches!(
            runtime_manifest_for_bytecode_cleanup(&root.0, &authority, None),
            Err(OptionalProfileError::VerificationFailed)
        ));
    }
    fs::write(&path, original).unwrap();
    assert!(verify_runtime_cancellable(&root.0, &authority, None).is_ok());
    assert!(runtime_manifest_for_bytecode_cleanup(&root.0, &authority, None).is_ok());
    assert!(matches!(
        read_runtime_manifest(&path, Some(&AtomicBool::new(true))),
        Err(OptionalProfileError::Cancelled)
    ));
}

#[cfg(windows)]
#[test]
fn vf0038_vf0043_rcf13_explicit_cleanup_retry_preserves_validity_and_ownership() {
    use std::os::windows::fs::OpenOptionsExt;
    for staging_failure in [false, true] {
        let root = TestRoot::new();
        let manager = OptionalChatterboxManager::default();
        let staging = staging_root(&root.0).join("operation/package");
        let authority = write_runtime(&staging);
        let active = package_root(&root.0);
        fs::create_dir_all(&active).unwrap();
        fs::write(active.join("old.bin"), b"old").unwrap();
        let backup = promotion_backup_root(&root.0);
        let signal = AtomicBool::new(false);
        let locked_path = if staging_failure {
            let path = staging_root(&root.0).join("operation/retained.bin");
            fs::write(&path, b"retained").unwrap();
            path
        } else {
            backup.join("old.bin")
        };
        AFTER_COMMIT_HOOK.with(|slot| {
            *slot.borrow_mut() = Some(Box::new(move || {
                CLEANUP_LOCK.with(|lock| {
                    *lock.borrow_mut() = Some(
                        fs::OpenOptions::new()
                            .read(true)
                            .share_mode(0)
                            .open(&locked_path)
                            .unwrap(),
                    )
                });
            }));
        });
        let result = promote(&root.0, &staging, &authority, Some((&manager, &signal)))
            .and_then(|()| clean_staging(&root.0));
        assert_eq!(result, Err(OptionalProfileError::CleanupFailed));
        manager.set_operation(
            OptionalProfileState::Failed,
            0,
            Some(OptionalProfileError::CleanupFailed.code()),
            None,
        );
        assert_eq!(
            manager
                .snapshot_with_manifest(&root.0, &authority)
                .unwrap()
                .state,
            OptionalProfileState::Failed
        );
        assert_eq!(
            manager.retry_cleanup(&root.0, &authority),
            Err(OptionalProfileError::CleanupFailed)
        );
        CLEANUP_LOCK.with(|slot| slot.borrow_mut().take());
        let installed = package_root(&root.0).join("runtime/python.exe");
        let original = fs::read(&installed).unwrap();
        fs::remove_file(&installed).unwrap();
        let checked = manager.retry_cleanup(&root.0, &authority);
        let polled = manager.snapshot_with_manifest(&root.0, &authority).unwrap();
        assert_eq!(
            (
                checked.as_ref().ok().and_then(|value| value.failure),
                polled.failure,
                polled.installed_bytes
            ),
            (
                Some("installed-package-invalid"),
                Some("installed-package-invalid"),
                None
            ),
        );
        assert!(
            manager
                .operation
                .lock()
                .unwrap()
                .post_commit_cleanup
                .is_some()
        );
        fs::write(&installed, original).unwrap();
        assert_eq!(
            manager
                .snapshot_with_manifest(&root.0, &authority)
                .unwrap()
                .state,
            OptionalProfileState::Failed
        );
        assert_eq!(
            manager.retry_cleanup(&root.0, &authority).unwrap().state,
            OptionalProfileState::Installed
        );
        assert!(!backup.exists());
        assert!(!staging_root(&root.0).exists());
        manager.set_operation(
            OptionalProfileState::Downloading,
            0,
            None,
            Some(Arc::new(AtomicBool::new(false))),
        );
        let marker = staging_root(&root.0).join("new/keep");
        fs::create_dir_all(marker.parent().unwrap()).unwrap();
        fs::write(&marker, b"new").unwrap();
        assert_eq!(
            manager.retry_cleanup(&root.0, &authority).unwrap().state,
            OptionalProfileState::Downloading
        );
        assert_eq!(fs::read(marker).unwrap(), b"new");
    }
}

#[test]
fn ccf_c14_retry_without_receipt_returns_absent_or_current_operation() {
    let root = TestRoot::new();
    let absent = root.0.join("absent");
    let authority = write_runtime(&root.0.join("synthetic-authority"));
    let manager = OptionalChatterboxManager::default();

    let snapshot = manager.retry_cleanup(&absent, &authority).unwrap();
    assert_eq!(snapshot.state, OptionalProfileState::Absent);
    assert_eq!(snapshot.failure, None);
    assert!(!absent.exists());

    let failure = OptionalProfileError::DownloadFailed.code();
    manager.set_operation(OptionalProfileState::Failed, 0, Some(failure), None);
    let snapshot = manager.retry_cleanup(&absent, &authority).unwrap();
    assert_eq!(snapshot.state, OptionalProfileState::Failed);
    assert_eq!(snapshot.failure, Some(failure));
    assert!(!absent.exists());

    manager.set_operation(
        OptionalProfileState::Downloading,
        0,
        None,
        Some(Arc::new(AtomicBool::new(false))),
    );
    let snapshot = manager.retry_cleanup(&absent, &authority).unwrap();
    assert_eq!(snapshot.state, OptionalProfileState::Downloading);
    assert_eq!(snapshot.failure, None);
    assert!(!absent.exists());
}

#[test]
fn ccf_c14_retry_with_receipt_preserves_root_and_authority_checks() {
    let root = TestRoot::new();
    let authority = write_runtime(&package_root(&root.0));
    let manager = OptionalChatterboxManager::default();
    let backup = promotion_backup_root(&root.0);
    fs::create_dir_all(&backup).unwrap();
    let marker = backup.join("old.bin");
    fs::write(&marker, b"retained").unwrap();
    let failure = OptionalProfileError::CleanupFailed.code();
    let canonical_root = canonical_managed_root(&root.0).unwrap();
    let authority_key = runtime_authority_key(&authority).unwrap();
    manager.set_operation(OptionalProfileState::Failed, 0, Some(failure), None);

    for receipt in [
        (canonical_root.join("different-root"), authority_key.clone()),
        (canonical_root, format!("{authority_key}-different")),
    ] {
        manager.operation.lock().unwrap().post_commit_cleanup = Some(receipt);
        let snapshot = manager.retry_cleanup(&root.0, &authority).unwrap();
        assert_eq!(snapshot.state, OptionalProfileState::Failed);
        assert_eq!(snapshot.failure, Some(failure));
        assert_eq!(fs::read(&marker).unwrap(), b"retained");
    }

    assert_eq!(
        manager.retry_cleanup(&marker, &authority),
        Err(OptionalProfileError::VerificationFailed)
    );
    assert_eq!(fs::read(marker).unwrap(), b"retained");
}

#[test]
fn n02_ui_and_optional_host_checks_share_admission_and_retry() {
    use crate::host_profile_detection::{detect_host_profile_compatibility, synthetic_host};
    use std::sync::mpsc;
    let ui = || tauri::async_runtime::block_on(detect_host_profile_compatibility()).map(|_| ());
    let manifest = exact_manifest().unwrap();

    // A worker panic must release admission before the next UI request.
    {
        let fail = AtomicBool::new(true);
        let _host = synthetic_host(move || {
            assert!(
                !fail.swap(false, Ordering::SeqCst),
                "synthetic probe failure"
            );
            true
        });
        assert_eq!(ui(), Err("host-profile-probe-internal-failure"));
        assert_eq!(ui(), Ok(()));
    }

    for (download, ui_first) in [(false, true), (true, true), (false, false), (true, false)] {
        let root = TestRoot::new();
        let manager = OptionalChatterboxManager::default();
        let id = if download {
            manager.select_at(&root.0).unwrap().confirmation_id.unwrap()
        } else {
            String::new()
        };
        let calls = Arc::new(AtomicU64::new(0));
        let count = calls.clone();
        let (started, entered) = mpsc::channel();
        let (resume, waiting) = mpsc::channel();
        let waiting = Mutex::new(waiting);
        let _host = synthetic_host(move || {
            if count.fetch_add(1, Ordering::SeqCst) == 0 {
                started.send(()).unwrap();
                waiting
                    .lock()
                    .unwrap()
                    .recv_timeout(Duration::from_secs(10))
                    .unwrap();
            }
            true
        });
        let transfers = Arc::new(AtomicU64::new(0));
        let invoke = |is_ui: bool| {
            if is_ui {
                return ui();
            }
            if download {
                let observed = transfers.clone();
                CAF_SPACE_PROBE.set(Some(Box::new(|_| Ok(u64::MAX))));
                DOWNLOAD_HOOK.set(Some(Box::new(move |_, _| {
                    observed.fetch_add(1, Ordering::SeqCst);
                    Err(OptionalProfileError::DownloadFailed)
                })));
                download_at_if_host_admitted(&manager, &root.0, &manifest, &id, || {
                    host_is_admitted(&manifest)
                })
            } else {
                host_is_admitted(&manifest)
                    .and_then(|admitted| select_profile_at(&manager, &root.0, &manifest, admitted))
            }
            .map(|_| ())
            .map_err(OptionalProfileError::code)
        };
        let expected = |ui: bool| {
            if !ui && download {
                Err(OptionalProfileError::DownloadFailed.code())
            } else {
                Ok(())
            }
        };
        thread::scope(|scope| {
            let holder = scope.spawn(|| invoke(ui_first));
            entered.recv_timeout(Duration::from_secs(5)).unwrap();
            let busy = if ui_first {
                OptionalProfileError::Busy.code()
            } else {
                "host-profile-probe-busy"
            };
            assert_eq!(invoke(!ui_first), Err(busy));
            assert_eq!(calls.load(Ordering::SeqCst), 1);
            assert_eq!(transfers.load(Ordering::SeqCst), 0);
            assert_eq!(manager.current_confirmation_id(), id);
            assert!(!staging_root(&root.0).exists());
            resume.send(()).unwrap();
            assert_eq!(holder.join().unwrap(), expected(ui_first));
        });
        assert_eq!(invoke(!ui_first), expected(!ui_first));
        assert_eq!(calls.load(Ordering::SeqCst), 2);
        assert_eq!(transfers.load(Ordering::SeqCst), u64::from(download));
    }
}

#[test]
fn five_pass_2_1_reselection_preserves_preflight_confirmation() {
    let root = TestRoot::new();
    let manager = OptionalChatterboxManager::default();
    let transfers = Arc::new(AtomicU64::new(0));
    let observed = Arc::clone(&transfers);
    DOWNLOAD_HOOK.with(|slot| {
        *slot.borrow_mut() = Some(Box::new(move |_, _| {
            observed.fetch_add(1, Ordering::SeqCst);
            Err(OptionalProfileError::DownloadFailed)
        }));
    });
    manager.select_at(&root.0).unwrap();
    let token = manager.download_attempt().unwrap();
    let mut retained = false;
    let result = download_at_if_host_admitted(
        &manager,
        &root.0,
        &exact_manifest().unwrap(),
        &manager.current_confirmation_id(),
        || {
            let selected = manager.select_at(&root.0).unwrap();
            assert_eq!(selected.state, OptionalProfileState::Confirming);
            retained = Arc::ptr_eq(&token, &manager.download_attempt().unwrap());
            Ok(true)
        },
    );
    assert!(
        retained,
        "reselection replaced the admitted preflight token: {result:?}"
    );
    #[cfg(windows)]
    {
        assert_eq!(result, Err(OptionalProfileError::DownloadFailed));
        assert_eq!(transfers.load(Ordering::SeqCst), 1);
    }
    #[cfg(not(windows))]
    {
        assert_eq!(result, Err(OptionalProfileError::Unavailable));
        assert_eq!(transfers.load(Ordering::SeqCst), 0);
    }
}

#[test]
fn raf_16_preflight_cannot_acquire_replacement_confirmation() {
    let manifest = exact_manifest().unwrap();
    let root = TestRoot::new();
    let manager = OptionalChatterboxManager::default();
    let transfers = Arc::new(AtomicU64::new(0));
    let observed = Arc::clone(&transfers);
    DOWNLOAD_HOOK.with(|slot| {
        *slot.borrow_mut() = Some(Box::new(move |_, _| {
            observed.fetch_add(1, Ordering::SeqCst);
            Err(OptionalProfileError::DownloadFailed)
        }));
    });
    manager.select_at(&root.0).unwrap();
    // The real command uses this same probe/claim boundary, without holding
    // the operation lock during host admission.
    let result = download_at_if_host_admitted(
        &manager,
        &root.0,
        &manifest,
        &manager.current_confirmation_id(),
        || {
            manager.cancel_at(&root.0).unwrap();
            manager.select_at(&root.0).unwrap();
            Ok(true)
        },
    );
    assert_eq!(transfers.load(Ordering::SeqCst), 0);
    assert_eq!(result, Err(OptionalProfileError::Cancelled));
    assert_eq!(
        manager.operation_snapshot(&manifest).unwrap().state,
        OptionalProfileState::Confirming
    );
    let replacement = download_at_if_host_admitted(
        &manager,
        &root.0,
        &manifest,
        &manager.current_confirmation_id(),
        || Ok(true),
    );
    #[cfg(windows)]
    {
        assert_eq!(replacement, Err(OptionalProfileError::DownloadFailed));
        assert_eq!(transfers.load(Ordering::SeqCst), 1);
    }
    #[cfg(not(windows))]
    {
        // The replacement is current, but the Windows-only disk-space probe
        // fails closed before transfer on unsupported platforms.
        assert_eq!(replacement, Err(OptionalProfileError::Unavailable));
        assert_eq!(transfers.load(Ordering::SeqCst), 0);
    }
    DOWNLOAD_HOOK.with(|slot| {
        slot.borrow_mut().take();
    });
}

#[cfg(windows)]
#[test]
fn nov23_late_download_cannot_capture_replacement_confirmation() {
    let manifest = exact_manifest().unwrap();
    let root = TestRoot::new();
    let manager = OptionalChatterboxManager::default();
    let transfers = Arc::new(AtomicU64::new(0));
    let observed = Arc::clone(&transfers);
    DOWNLOAD_HOOK.with(|slot| {
        *slot.borrow_mut() = Some(Box::new(move |_, _| {
            observed.fetch_add(1, Ordering::SeqCst);
            Err(OptionalProfileError::DownloadFailed)
        }));
    });
    let first = manager.select_at(&root.0).unwrap();
    assert_eq!(first.state, OptionalProfileState::Confirming);
    manager.cancel_at(&root.0).unwrap();
    let replacement = manager.select_at(&root.0).unwrap();
    assert_eq!(replacement.state, OptionalProfileState::Confirming);
    let first_id = first.confirmation_id.unwrap();
    let replacement_id = replacement.confirmation_id.unwrap();
    assert_ne!(first_id, replacement_id);
    let stale = download_at_if_host_admitted(&manager, &root.0, &manifest, &first_id, || {
        panic!("stale confirmation reached host probe")
    });
    assert_eq!(stale, Err(OptionalProfileError::Cancelled));
    assert_eq!(transfers.load(Ordering::SeqCst), 0);
    let denied =
        download_at_if_host_admitted(&manager, &root.0, &manifest, &replacement_id, || Ok(false));
    assert_eq!(denied, Err(OptionalProfileError::IncompatibleHost));
    assert_eq!(transfers.load(Ordering::SeqCst), 0);
    assert_eq!(manager.current_confirmation_id(), replacement_id);
    let retry =
        download_at_if_host_admitted(&manager, &root.0, &manifest, &replacement_id, || Ok(true));
    assert_eq!(retry, Err(OptionalProfileError::DownloadFailed));
    DOWNLOAD_HOOK.with(|slot| slot.borrow_mut().take());
}

thread_local! {
    static R7_TRANSFER_PUBLICATION: std::cell::RefCell<Option<Box<dyn FnOnce()>>> = const { std::cell::RefCell::new(None) };
}

pub(super) fn r7_before_transfer_publication() {
    R7_TRANSFER_PUBLICATION.with(|slot| {
        if let Some(hook) = slot.borrow_mut().take() {
            hook();
        }
    });
}

#[cfg(windows)]
#[test]
fn r7_02_cancel_before_transfer_handle_publication_joins_and_cleans() {
    let root = TestRoot::new();
    let manager = Arc::new(OptionalChatterboxManager::default());
    manager.select_at(&root.0).unwrap();
    let cancelling = Arc::clone(&manager);
    let cancel_root = root.0.clone();
    R7_TRANSFER_PUBLICATION.with(|slot| {
        *slot.borrow_mut() = Some(Box::new(move || {
            cancelling.cancel_at(&cancel_root).unwrap();
        }))
    });
    let downloading = Arc::clone(&manager);
    DOWNLOAD_HOOK.with(|slot| {
        *slot.borrow_mut() = Some(Box::new(move |_destination, cancelled| {
            let client = reqwest::Client::builder().no_proxy().build().unwrap();
            let diagnostic = DownloadAttempt::new(
                &downloading.last_download_error,
                DownloadSource::GithubRelease,
                1,
                100,
            );
            download_transfer::start(
                client.get("http://127.0.0.1:9/"),
                cancelled,
                &downloading.transfer_abort,
                &diagnostic,
            )
            .map(|_| ())
        }))
    });
    let began = std::time::Instant::now();
    assert!(manager.download_at(&root.0).is_ok());
    assert!(began.elapsed() < Duration::from_secs(2));
    assert!(manager.transfer_abort.lock().unwrap().is_none());
    assert!(!manager.operation.lock().unwrap().worker_active);
    assert!(!staging_root(&root.0).exists());
}

#[test]
fn r7_02_normal_transfer_verifies_bytes_and_releases_task() {
    let root = TestRoot::new();
    let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
    let address = listener.local_addr().unwrap();
    let server = thread::spawn(move || {
        let (mut stream, _) = listener.accept().unwrap();
        stream.set_nonblocking(false).unwrap();
        stream
            .set_read_timeout(Some(Duration::from_secs(5)))
            .unwrap();
        stream
            .set_write_timeout(Some(Duration::from_secs(5)))
            .unwrap();
        let mut request = [0; 1024];
        assert!(stream.read(&mut request).unwrap() > 0);
        stream
            .write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 4\r\n\r\ntest")
            .unwrap();
    });
    let diagnostic_slot = Mutex::new(None);
    let abort = TransferAbort::default();
    let cancelled = AtomicBool::new(false);
    let diagnostic = DownloadAttempt::new(&diagnostic_slot, DownloadSource::GithubRelease, 1, 4);
    let client = reqwest::Client::builder()
        .no_proxy()
        .read_timeout(Duration::from_secs(5))
        .build()
        .unwrap();
    let response = download_transfer::start(
        client.get(format!("http://{address}/")),
        &cancelled,
        &abort,
        &diagnostic,
    )
    .unwrap();
    let mut artifact = runtime_artifact("0".repeat(64)).parts.remove(0);
    artifact.sha256 = encode_sha256(Sha256::digest(b"test"));
    artifact.download_bytes = 4;
    let destination = root.0.join("complete.bin");
    let result = copy_download_response(
        &artifact,
        response,
        &destination,
        &cancelled,
        |_| {},
        diagnostic,
    );
    server.join().unwrap();
    result.unwrap();
    assert_eq!(fs::read(destination).unwrap(), b"test");
    assert!(abort.lock().unwrap().is_none());
    assert!(diagnostic_slot.lock().unwrap().is_none());
}

#[cfg(windows)]
#[test]
fn r7_02_cancellation_settles_stalled_headers_with_owned_cleanup() {
    r7_stalled_transfer(false);
}

#[cfg(windows)]
#[test]
fn r7_02_cancellation_settles_stalled_body_with_owned_cleanup() {
    r7_stalled_transfer(true);
}

#[cfg(windows)]
fn r7_stalled_transfer(body: bool) {
    {
        let root = TestRoot::new();
        let manager = Arc::new(OptionalChatterboxManager::default());
        manager.select_at(&root.0).unwrap();
        let retained = retained_v7_package_root(&root.0);
        fs::create_dir_all(&retained).unwrap();
        fs::write(retained.join("keep.bin"), b"retained").unwrap();
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        listener.set_nonblocking(true).unwrap();
        let address = listener.local_addr().unwrap();
        let cancelling = Arc::clone(&manager);
        let cancel_root = root.0.clone();
        let (done, finished) = std::sync::mpsc::channel();
        let server = thread::spawn(move || {
            let deadline = std::time::Instant::now() + Duration::from_secs(5);
            let mut stream = loop {
                match listener.accept() {
                    Ok((stream, _)) => break stream,
                    Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => {
                        assert!(std::time::Instant::now() < deadline);
                        thread::sleep(Duration::from_millis(5));
                    }
                    Err(error) => panic!("loopback accept: {:?}", error.kind()),
                }
            };
            stream.set_nonblocking(false).unwrap();
            stream
                .set_read_timeout(Some(Duration::from_secs(5)))
                .unwrap();
            stream
                .set_write_timeout(Some(Duration::from_secs(5)))
                .unwrap();
            let mut request = [0; 1024];
            assert!(stream.read(&mut request).unwrap() > 0);
            if body {
                stream
                    .write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 100\r\n\r\nx")
                    .unwrap();
            }
            // For the body arm, wait for the production copy owner to consume x.
            if body {
                while cancelling.operation.lock().unwrap().downloaded_bytes == 0 {
                    assert!(std::time::Instant::now() < deadline);
                    thread::sleep(Duration::from_millis(1));
                }
            }
            let started = std::time::Instant::now();
            cancelling.cancel_at(&cancel_root).unwrap();
            let completed = finished.recv_timeout(Duration::from_secs(4)).is_ok();
            (completed, started.elapsed())
        });
        let downloading = Arc::clone(&manager);
        DOWNLOAD_HOOK.with(|slot| {
            *slot.borrow_mut() = Some(Box::new(move |destination, cancelled| {
                let client = reqwest::Client::builder()
                    .no_proxy()
                    .timeout(Duration::from_secs(3))
                    .build()
                    .unwrap();
                let diagnostic = DownloadAttempt::new(
                    &downloading.last_download_error,
                    DownloadSource::GithubRelease,
                    1,
                    100,
                );
                let response = download_transfer::start(
                    client.get(format!("http://{address}/")),
                    cancelled,
                    &downloading.transfer_abort,
                    &diagnostic,
                )?;
                let mut artifact = runtime_artifact("0".repeat(64)).parts.remove(0);
                artifact.download_bytes = 100;
                copy_download_response(
                    &artifact,
                    response,
                    destination,
                    cancelled,
                    |count| {
                        downloading.operation.lock().unwrap().downloaded_bytes = count;
                    },
                    diagnostic,
                )
            }))
        });
        let result = manager.download_at(&root.0);
        done.send(()).unwrap();
        let (completed, elapsed) = server.join().unwrap();
        assert!(result.is_ok());
        assert!(!manager.operation.lock().unwrap().worker_active);
        assert!(!staging_root(&root.0).exists());
        assert_eq!(fs::read(retained.join("keep.bin")).unwrap(), b"retained");
        assert!(
            completed && elapsed < Duration::from_secs(2),
            "cancellation: {elapsed:?}"
        );
    }
}

#[test]
fn efc_06_discloses_effective_ram_without_changing_frozen_floor() {
    let manifest = exact_manifest().unwrap();
    assert_eq!(manifest.requirements.minimum_available_ram_mi_b, 4096);
    let snapshot = snapshot_from(&manifest, OptionalProfileState::Absent, 0, None);
    assert_eq!(snapshot.minimum_available_ram_mi_b, 7042);
}

#[cfg(windows)]
#[test]
fn saf16_cancelled_error_headers_preserve_diagnostic_and_clean_staging() {
    for (headers, kind) in [
        (
            "HTTP/1.1 503 Service Unavailable\r\nContent-Length: 100\r\n\r\n",
            DownloadFailureKind::HttpStatus,
        ),
        (
            "HTTP/1.1 200 OK\r\nContent-Length: 101\r\n\r\n",
            DownloadFailureKind::ContentLength,
        ),
    ] {
        for cancel in [false, true] {
            let root = TestRoot::new();
            let manager = Arc::new(OptionalChatterboxManager::default());
            manager.select_at(&root.0).unwrap();
            DownloadAttempt::new(
                &manager.last_download_error,
                DownloadSource::GithubRelease,
                1,
                100,
            )
            .fail(
                DownloadStage::Request,
                DownloadFailureKind::InvalidUrl,
                None,
            );
            let previous = *manager.last_download_error.lock().unwrap();
            let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
            listener.set_nonblocking(true).unwrap();
            let address = listener.local_addr().unwrap();
            let cancelling_manager = Arc::clone(&manager);
            let cancelling_root = root.0.clone();
            let (completed, completion) = std::sync::mpsc::sync_channel(1);
            let server = thread::spawn(move || {
                let deadline = std::time::Instant::now() + Duration::from_secs(5);
                let mut stream = loop {
                    match listener.accept() {
                        Ok((stream, _)) => break stream,
                        Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => {
                            assert!(std::time::Instant::now() < deadline);
                            thread::sleep(Duration::from_millis(5));
                        }
                        Err(error) => panic!("loopback accept failed: {:?}", error.kind()),
                    }
                };
                // Windows inherits the listener's nonblocking mode on accept.
                // Restore blocking I/O so the bounded timeouts govern request reads.
                stream.set_nonblocking(false).unwrap();
                stream
                    .set_read_timeout(Some(Duration::from_secs(5)))
                    .unwrap();
                stream
                    .set_write_timeout(Some(Duration::from_secs(5)))
                    .unwrap();
                let mut request = [0_u8; 1024];
                assert!(stream.read(&mut request).unwrap() > 0);
                if cancel {
                    let cancellation = Arc::clone(
                        cancelling_manager
                            .operation
                            .lock()
                            .unwrap()
                            .cancellation
                            .as_ref()
                            .unwrap(),
                    );
                    let acknowledged = cancelling_manager.cancel_at(&cancelling_root).unwrap();
                    assert_eq!(acknowledged.state, OptionalProfileState::Downloading);
                    // Force the CI interleaving: cleanup finishes before the
                    // server inspects cancellation or publishes error headers.
                    completion.recv_timeout(Duration::from_secs(5)).unwrap();
                    assert!(cancellation.load(Ordering::Acquire));
                    assert!(
                        cancelling_manager
                            .operation
                            .lock()
                            .unwrap()
                            .cancellation
                            .is_none()
                    );
                }
                // Rejected headers arrive only after cancellation was acknowledged.
                let sent = stream.write_all(headers.as_bytes());
                if !cancel {
                    sent.unwrap();
                }
                // Cancellation may have already closed the peer before this write.
            });
            let downloading_manager = Arc::clone(&manager);
            DOWNLOAD_HOOK.with(|slot| {
                *slot.borrow_mut() = Some(Box::new(move |destination, cancelled| {
                    let client = reqwest::Client::builder()
                        .no_proxy()
                        .timeout(Duration::from_secs(5))
                        .build()
                        .unwrap();
                    let diagnostic = DownloadAttempt::new(
                        &downloading_manager.last_download_error,
                        DownloadSource::GithubRelease,
                        1,
                        100,
                    );
                    let response = download_transfer::start(
                        client.get(format!("http://{address}/")),
                        cancelled,
                        &downloading_manager.transfer_abort,
                        &diagnostic,
                    )?;
                    let mut artifact = runtime_artifact("0".repeat(64)).parts.remove(0);
                    artifact.download_bytes = 100;
                    copy_download_response(
                        &artifact,
                        response,
                        destination,
                        cancelled,
                        |_| panic!("rejected headers cannot transfer bytes"),
                        diagnostic,
                    )
                }));
            });
            let result = manager.download_at(&root.0);
            if cancel {
                completed.send(()).unwrap();
            }
            server.join().unwrap();
            assert!(!manager.operation.lock().unwrap().worker_active);
            assert!(!staging_root(&root.0).exists());
            assert!(!package_root(&root.0).exists());
            if cancel {
                assert_eq!(result.unwrap().state, OptionalProfileState::Absent);
                assert_eq!(*manager.last_download_error.lock().unwrap(), previous);
            } else {
                assert_eq!(result, Err(OptionalProfileError::DownloadFailed));
                let report = manager.last_download_error.lock().unwrap().unwrap();
                assert_eq!(report.stage, DownloadStage::Response);
                assert_eq!(report.kind, kind);
                assert_eq!(report.received_bytes, 0);
            }
        }
    }
}

#[test]
fn saf02_cache_only_restart_retains_a_removal_route_without_admission() {
    for withheld in [false, true] {
        let root = TestRoot::new();
        let cache = profile_root(&root.0).join("cache");
        fs::create_dir_all(&cache).unwrap();
        fs::write(cache.join("owned.bin"), b"synthetic cache").unwrap();
        let sibling = profile_root(&root.0).join("unrelated");
        fs::create_dir_all(&sibling).unwrap();
        fs::write(sibling.join("keep.bin"), b"unrelated").unwrap();
        let mut authority = exact_manifest().unwrap();
        if withheld {
            authority.availability = "withheld".to_owned();
        }
        let restarted = OptionalChatterboxManager::default();
        let snapshot = restarted
            .snapshot_with_manifest(&root.0, &authority)
            .unwrap();
        assert_eq!(snapshot.state, OptionalProfileState::Failed);
        assert_eq!(snapshot.failure, Some("tts-optional-profile-unavailable"));
        assert_eq!(snapshot.installed_bytes, None);
        assert_eq!(
            prepare_and_verify_installed_runtime(&root.0, &authority, None),
            Err(OptionalProfileError::VerificationFailed)
        );
        restarted.remove_with_manifest(&root.0, &authority).unwrap();
        assert!(!cache.exists());
        assert_eq!(fs::read(sibling.join("keep.bin")).unwrap(), b"unrelated");
    }
}

#[cfg(windows)]
#[test]
fn saf02_restart_exposes_cache_left_after_partial_locked_removal() {
    use std::os::windows::fs::OpenOptionsExt;
    let root = TestRoot::new();
    let package = package_root(&root.0);
    let cache = profile_root(&root.0).join("cache");
    fs::create_dir_all(&package).unwrap();
    fs::write(package.join("owned.bin"), b"synthetic package").unwrap();
    fs::create_dir_all(&cache).unwrap();
    let locked_path = cache.join("locked.bin");
    fs::write(&locked_path, b"synthetic cache").unwrap();
    let lock = fs::OpenOptions::new()
        .read(true)
        .share_mode(0)
        .open(&locked_path)
        .unwrap();
    let manager = OptionalChatterboxManager::default();
    let removal = manager.remove_at(&root.0);
    let package_removed = !package.exists();
    let restarted = OptionalChatterboxManager::default();
    let discovered = restarted.snapshot_at(&root.0).unwrap();
    drop(lock);
    let retry = restarted.remove_at(&root.0).unwrap();
    assert_eq!(removal, Err(OptionalProfileError::CleanupFailed));
    assert!(package_removed);
    assert_eq!(discovered.state, OptionalProfileState::Failed);
    assert_eq!(discovered.failure, Some("tts-optional-profile-unavailable"));
    assert_eq!(retry.state, OptionalProfileState::Absent);
    assert!(!cache.exists());
}

#[test]
fn saf02_denied_cache_metadata_remains_discoverable_and_fails_closed() {
    let root = TestRoot::new();
    let cache = profile_root(&root.0).join("cache");
    // Metadata can fail at the leaf only once its real parent is reachable.
    fs::create_dir(cache.parent().unwrap()).unwrap();
    VCA_DENIED_METADATA.with(|slot| *slot.borrow_mut() = Some(cache.clone()));
    let manager = OptionalChatterboxManager::default();
    let discovered = manager.snapshot_at(&root.0).unwrap().state;
    let removed = manager.remove_at(&root.0);
    VCA_DENIED_METADATA.with(|slot| *slot.borrow_mut() = None);
    assert_eq!(discovered, OptionalProfileState::Failed);
    assert_eq!(removed, Err(OptionalProfileError::VerificationFailed));
    assert_eq!(
        OptionalChatterboxManager::default()
            .snapshot_at(&root.0)
            .unwrap()
            .state,
        OptionalProfileState::Absent
    );
}

#[cfg(windows)]
#[test]
fn vaf_cancelled_request_before_headers_preserves_diagnostic_and_cleans_staging() {
    for cancel in [false, true] {
        let root = TestRoot::new();
        let manager = Arc::new(OptionalChatterboxManager::default());
        manager.select_at(&root.0).unwrap();
        DownloadAttempt::new(
            &manager.last_download_error,
            DownloadSource::GithubRelease,
            1,
            100,
        )
        .fail(
            DownloadStage::Request,
            DownloadFailureKind::InvalidUrl,
            None,
        );
        let previous = *manager.last_download_error.lock().unwrap();
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let address = listener.local_addr().unwrap();
        let cancelling_manager = Arc::clone(&manager);
        let cancelling_root = root.0.clone();
        let server = thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            stream
                .set_read_timeout(Some(Duration::from_secs(5)))
                .unwrap();
            let mut request = [0_u8; 1024];
            assert!(stream.read(&mut request).unwrap() > 0);
            if cancel {
                cancelling_manager.cancel_at(&cancelling_root).unwrap();
            }
            // Close before any headers: the real pending send returns an error.
            stream.shutdown(std::net::Shutdown::Both).unwrap();
        });
        let downloading_manager = Arc::clone(&manager);
        DOWNLOAD_HOOK.with(|slot| {
            *slot.borrow_mut() = Some(Box::new(move |_destination, cancelled| {
                let client = reqwest::Client::builder()
                    .no_proxy()
                    .timeout(Duration::from_secs(5))
                    .build()
                    .unwrap();
                download_transfer::start(
                    client.get(format!("http://{address}/")),
                    cancelled,
                    &downloading_manager.transfer_abort,
                    &DownloadAttempt::new(
                        &downloading_manager.last_download_error,
                        DownloadSource::GithubRelease,
                        1,
                        100,
                    ),
                )
                .map(|_| ())
            }));
        });
        let result = manager.download_at(&root.0);
        server.join().unwrap();
        assert!(!manager.operation.lock().unwrap().worker_active);
        assert!(!staging_root(&root.0).exists());
        if cancel {
            assert_eq!(result.unwrap().state, OptionalProfileState::Absent);
            assert_eq!(*manager.last_download_error.lock().unwrap(), previous);
        } else {
            assert_eq!(result, Err(OptionalProfileError::DownloadFailed));
            let diagnostic = manager.last_download_error.lock().unwrap().unwrap();
            assert_eq!(diagnostic.stage, DownloadStage::Request);
            assert_eq!(diagnostic.kind, DownloadFailureKind::Request);
        }
    }
}

#[cfg(windows)]
#[test]
fn sac02_cancelled_blocked_response_read_preserves_diagnostic_and_cleans_staging() {
    for cancel in [false, true] {
        let root = TestRoot::new();
        let manager = Arc::new(OptionalChatterboxManager::default());
        manager.select_at(&root.0).unwrap();
        DownloadAttempt::new(
            &manager.last_download_error,
            DownloadSource::GithubRelease,
            1,
            100,
        )
        .fail(
            DownloadStage::Request,
            DownloadFailureKind::InvalidUrl,
            None,
        );
        let previous = *manager.last_download_error.lock().unwrap();
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let address = listener.local_addr().unwrap();
        let (release, released) = std::sync::mpsc::channel();
        let server = thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut request = [0_u8; 1024];
            assert!(stream.read(&mut request).unwrap() > 0);
            stream
                .write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 100\r\n\r\nx")
                .unwrap();
            let _ = released.recv_timeout(Duration::from_secs(5));
        });
        let (reading, read_started) = std::sync::mpsc::channel();
        let cancelling_manager = Arc::clone(&manager);
        let cancelling_root = root.0.clone();
        let cancelling = thread::spawn(move || {
            read_started.recv_timeout(Duration::from_secs(5)).unwrap();
            // The first byte is already consumed. The next HTTP read blocks
            // until the client's bounded timeout, after cancellation is requested.
            thread::sleep(Duration::from_millis(30));
            if cancel {
                cancelling_manager.cancel_at(&cancelling_root).unwrap();
            }
        });
        let downloading_manager = Arc::clone(&manager);
        DOWNLOAD_HOOK.with(|slot| {
            *slot.borrow_mut() = Some(Box::new(move |destination, cancelled| {
                let client = reqwest::Client::builder()
                    .no_proxy()
                    .timeout(Duration::from_millis(500))
                    .build()
                    .unwrap();
                let attempt = DownloadAttempt::new(
                    &downloading_manager.last_download_error,
                    DownloadSource::GithubRelease,
                    1,
                    100,
                );
                let response = download_transfer::start(
                    client.get(format!("http://{address}/")),
                    cancelled,
                    &downloading_manager.transfer_abort,
                    &attempt,
                )?;
                let mut artifact = runtime_artifact("0".repeat(64)).parts.remove(0);
                artifact.download_bytes = 100;
                copy_download_response(
                    &artifact,
                    response,
                    destination,
                    cancelled,
                    |_| {
                        let _ = reading.send(());
                    },
                    DownloadAttempt::new(
                        &downloading_manager.last_download_error,
                        DownloadSource::GithubRelease,
                        1,
                        100,
                    ),
                )
            }));
        });
        let result = manager.download_at(&root.0);
        cancelling.join().unwrap();
        release.send(()).unwrap();
        server.join().unwrap();
        assert!(!manager.operation.lock().unwrap().worker_active);
        assert!(!staging_root(&root.0).exists());
        if cancel {
            assert_eq!(result.unwrap().state, OptionalProfileState::Absent);
            assert_eq!(*manager.last_download_error.lock().unwrap(), previous);
        } else {
            assert_eq!(result, Err(OptionalProfileError::DownloadFailed));
            let diagnostic = manager.last_download_error.lock().unwrap().unwrap();
            assert_eq!(diagnostic.stage, DownloadStage::Read);
            assert_eq!(diagnostic.kind, DownloadFailureKind::Timeout);
            assert_eq!(diagnostic.received_bytes, 1);
        }
    }
}

#[test]
fn download_diagnostic_classifies_a_real_response_read_timeout() {
    let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
    let address = listener.local_addr().unwrap();
    let (release, released) = std::sync::mpsc::channel();
    let server = thread::spawn(move || {
        let (mut stream, _) = listener.accept().unwrap();
        let mut request = [0_u8; 1024];
        assert!(stream.read(&mut request).unwrap() > 0);
        stream
            .write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 100\r\n\r\nx")
            .unwrap();
        let _ = released.recv_timeout(Duration::from_secs(5));
    });
    let client = reqwest::blocking::Client::builder()
        .no_proxy()
        .timeout(Duration::from_millis(200))
        .build()
        .unwrap();
    let mut response = client.get(format!("http://{address}/")).send().unwrap();
    let slot = Mutex::new(None);
    let mut attempt = DownloadAttempt::new(&slot, DownloadSource::GithubRelease, 1, 100);
    attempt
        .response(response.status(), response.content_length())
        .unwrap();
    let mut first_byte = [0_u8; 1];
    response.read_exact(&mut first_byte).unwrap();
    let error = response.read(&mut first_byte).unwrap_err();
    release.send(()).unwrap();
    server.join().unwrap();

    attempt.received(1);
    attempt.fail(DownloadStage::Read, DownloadFailureKind::Io, Some(&error));
    let report = slot.lock().unwrap().unwrap();
    assert_eq!(report.kind, DownloadFailureKind::Timeout);
    assert_eq!(report.received_bytes, 1);
    assert_eq!(report.http_status, Some(200));
    assert!(
        !serde_json::to_string(&report)
            .unwrap()
            .contains("127.0.0.1")
    );
}

#[test]
fn download_diagnostic_distinguishes_http_and_length_failures() {
    let slot = Mutex::new(None);
    let mut attempt = DownloadAttempt::new(&slot, DownloadSource::GithubRelease, 1, 100);
    assert_eq!(
        attempt.response(reqwest::StatusCode::TOO_MANY_REQUESTS, Some(20)),
        Err(OptionalProfileError::DownloadFailed)
    );
    let first = slot.lock().unwrap().unwrap();
    assert_eq!(first.kind, DownloadFailureKind::HttpStatus);
    assert_eq!(first.http_status, Some(429));
    assert_eq!(
        attempt.response(reqwest::StatusCode::OK, Some(u64::MAX)),
        Err(OptionalProfileError::DownloadFailed)
    );
    let second = slot.lock().unwrap().unwrap();
    assert_eq!(second.kind, DownloadFailureKind::ContentLength);
    assert_eq!(
        serde_json::to_value(second).unwrap()["contentLength"],
        u64::MAX.to_string()
    );
    attempt
        .response(reqwest::StatusCode::OK, Some(100))
        .unwrap();
    assert_eq!(*slot.lock().unwrap(), Some(second));
}

#[test]
fn download_diagnostic_is_one_memory_only_record_independent_of_cleanup() {
    let manager = OptionalChatterboxManager::default();
    assert!(manager.last_download_error.lock().unwrap().is_none());
    let mut attempt = DownloadAttempt::new(
        &manager.last_download_error,
        DownloadSource::HuggingFace,
        2,
        100,
    );
    attempt.received(17);
    let private = std::io::Error::new(
        std::io::ErrorKind::TimedOut,
        "C:/private/book.epub https://host/?token=secret",
    );
    attempt.fail(DownloadStage::Read, DownloadFailureKind::Io, Some(&private));
    let first = manager.last_download_error.lock().unwrap().unwrap();
    assert_eq!(first.kind, DownloadFailureKind::Timeout);
    assert_eq!(first.received_bytes, 17);
    let json = serde_json::to_string(&first).unwrap();
    for forbidden in ["private", "secret", "https://", "epub"] {
        assert!(!json.contains(forbidden));
    }
    assert!(json.len() < 1_024);
    manager.set_operation(
        OptionalProfileState::Failed,
        0,
        Some(OptionalProfileError::CleanupFailed.code()),
        None,
    );
    manager.clear_operation();
    assert_eq!(*manager.last_download_error.lock().unwrap(), Some(first));
    attempt.fail(
        DownloadStage::Write,
        DownloadFailureKind::Io,
        Some(&std::io::Error::from_raw_os_error(5)),
    );
    let second = manager.last_download_error.lock().unwrap().unwrap();
    assert_eq!(second.os_error, Some(5));
    assert_eq!(second.stage, DownloadStage::Write);
    assert!(
        OptionalChatterboxManager::default()
            .last_download_error
            .lock()
            .unwrap()
            .is_none()
    );
}

type TransferHook =
    Box<dyn FnMut(&Path, &dyn Fn(u64), &DownloadAttempt<'_>) -> Result<(), OptionalProfileError>>;
thread_local! {
    pub(super) static TRANSFER_HOOK: std::cell::RefCell<Option<TransferHook>> = const { std::cell::RefCell::new(None) };
}

#[test]
fn download_retries_in_source_order_with_cumulative_progress_and_local_indices() {
    let root = TestRoot::new();
    let manager = Arc::new(OptionalChatterboxManager::default());
    let manifest = exact_manifest().unwrap();
    let downloads = staging_root(&root.0).join("operation/downloads");
    let parts = &manifest.runtime_artifact.as_ref().unwrap().parts;
    let expected: Vec<_> = parts
        .iter()
        .map(|part| ("runtime", part))
        .chain(
            manifest
                .model_artifacts
                .iter()
                .map(|model| ("models", model)),
        )
        .map(|(directory, file)| {
            (
                downloads.join(directory).join(&file.filename),
                file.download_bytes,
            )
        })
        .collect();

    for failure in [
        Some((0, "github-release", 1)),
        Some((parts.len() + 1, "hugging-face", 2)),
        None,
    ] {
        manager.select_at(&root.0).unwrap();
        CAF_SPACE_PROBE.set(Some(Box::new(|_| Ok(u64::MAX))));
        let observer = Arc::clone(&manager);
        let mut requests = expected.clone().into_iter().enumerate();
        let transferred = std::rc::Rc::new(std::cell::Cell::new(0));
        let completed = transferred.clone();
        TRANSFER_HOOK.set(Some(Box::new(move |destination, progress, diagnostic| {
            let (index, (path, bytes)) = requests.next().unwrap();
            assert_eq!(destination, path);
            progress(1);
            assert_eq!(
                observer.operation.lock().unwrap().downloaded_bytes,
                completed.get() + 1
            );
            if failure.is_some_and(|(target, _, _)| index == target) {
                return Err(diagnostic.fail(DownloadStage::Read, DownloadFailureKind::Io, None));
            }
            progress(bytes);
            completed.set(completed.get() + bytes);
            assert_eq!(
                observer.operation.lock().unwrap().downloaded_bytes,
                completed.get()
            );
            Ok(())
        })));
        let result = manager.download_at(&root.0);
        TRANSFER_HOOK.set(None);
        if let Some((index, source, local_index)) = failure {
            assert_eq!(result, Err(OptionalProfileError::DownloadFailed));
            let report = manager.last_download_error.lock().unwrap().unwrap();
            assert_eq!(
                (report.source, report.artifact_index),
                (source, local_index)
            );
            assert_eq!(report.expected_bytes, expected[index].1);
            assert_eq!(report.kind, DownloadFailureKind::Io);
        } else {
            // All transfers reported success, but no real parts exist for assembly.
            assert_eq!(
                transferred.get(),
                manifest.measurements.as_ref().unwrap().download_bytes
            );
            assert_eq!(result, Err(OptionalProfileError::VerificationFailed));
        }
        assert!(!staging_root(&root.0).exists());
        assert!(!package_root(&root.0).exists());
    }
    assert_eq!(
        manager.select_at(&root.0).unwrap().state,
        OptionalProfileState::Confirming
    );
}

#[test]
fn download_diagnostic_records_real_rejection_but_not_cancellation() {
    let root = TestRoot::new();
    let slot = Mutex::new(None);
    let mut part = runtime_artifact("0".repeat(64)).parts.remove(0);
    part.url = "https://unapproved.example/private?secret=token".to_owned();
    let cancelled = AtomicBool::new(false);
    assert_eq!(
        download_artifact(
            &part,
            DownloadSource::GithubRelease,
            2,
            &root.0.join("part"),
            (&cancelled, &TransferAbort::default()),
            |_| {},
            DownloadAttempt::new(&slot, DownloadSource::GithubRelease, 1, 10)
        ),
        Err(OptionalProfileError::DownloadFailed)
    );
    let rejection = slot.lock().unwrap().unwrap();
    assert_eq!(rejection.kind, DownloadFailureKind::RedirectRejected);
    DOWNLOAD_HOOK.with(|hook| {
        *hook.borrow_mut() = Some(Box::new(|_, _| Err(OptionalProfileError::Cancelled)))
    });
    assert_eq!(
        download_artifact(
            &part,
            DownloadSource::GithubRelease,
            2,
            &root.0.join("part"),
            (&cancelled, &TransferAbort::default()),
            |_| {},
            DownloadAttempt::new(&slot, DownloadSource::GithubRelease, 1, 10)
        ),
        Err(OptionalProfileError::Cancelled)
    );
    assert_eq!(*slot.lock().unwrap(), Some(rejection));
    assert_eq!(fs::read_dir(&root.0).unwrap().count(), 0);
}

#[test]
#[ignore = "explicit read-only Windows host diagnostic; requires an installed package"]
#[cfg(windows)]
fn installed_host_integrity_diagnostic() {
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn GetCurrentPackageFullName(length: *mut u32, name: *mut u16) -> i32;
    }
    let mut length = 0;
    // A packaged launcher can merge its private MSIX view into LOCALAPPDATA.
    // The installed-host gate must inspect the ordinary user's actual tree.
    assert_eq!(
        unsafe { GetCurrentPackageFullName(&mut length, std::ptr::null_mut()) },
        15700,
        "run from an unpackaged local PowerShell session"
    );
    let root = PathBuf::from(std::env::var_os("LOCALAPPDATA").expect("LOCALAPPDATA"))
        .join("com.voxleaf.desktop/tts");
    let authority = exact_manifest().expect("authority");
    let package = package_root(&root);
    eprintln!("installed-integrity:canonical-root");
    let canonical = canonical_contained_directory(&root, &package).expect("canonical-root");
    eprintln!("installed-integrity:tree-stamp");
    runtime_tree_stamp(&package, &canonical, None).expect("tree-stamp");
    eprintln!("installed-integrity:bytecode-authority");
    runtime_manifest_for_bytecode_cleanup(&package, &authority, None).expect("bytecode-authority");
    eprintln!("installed-integrity:verify-runtime");
    verify_runtime(&package, &authority).expect("verify-runtime");
    eprintln!("installed-integrity:passed");
}

type DownloadHook = Box<dyn FnOnce(&Path, &AtomicBool) -> Result<(), OptionalProfileError>>;
thread_local! {
    static MAF_DISCOVERY_INPUTS: std::cell::RefCell<Option<(PathBuf, OptionalPackageManifest)>> = const { std::cell::RefCell::new(None) };
    static MAF_AFTER_SERVICE_STOP: std::cell::RefCell<Option<Box<dyn FnOnce()>>> = const { std::cell::RefCell::new(None) };
    static SNAPSHOT_IDLE_HOOK: std::cell::RefCell<Option<Box<dyn FnOnce()>>> = const { std::cell::RefCell::new(None) };
    static HASH_HOOK: std::cell::RefCell<Option<Box<dyn FnOnce()>>> = const { std::cell::RefCell::new(None) };
    static BEFORE_COMMIT_HOOK: std::cell::RefCell<Option<Box<dyn FnOnce()>>> = const { std::cell::RefCell::new(None) };
    static AFTER_COMMIT_HOOK: std::cell::RefCell<Option<Box<dyn FnOnce()>>> = const { std::cell::RefCell::new(None) };
    static DOWNLOAD_HOOK: std::cell::RefCell<Option<DownloadHook>> = const { std::cell::RefCell::new(None) };
    static CLEANUP_LOCK: std::cell::RefCell<Option<File>> = const { std::cell::RefCell::new(None) };
}

pub(super) fn maf_discovery_inputs() -> Option<(PathBuf, OptionalPackageManifest)> {
    MAF_DISCOVERY_INPUTS.with(|slot| slot.borrow().clone())
}

pub(super) fn maf_after_service_stop() {
    if let Some(hook) = MAF_AFTER_SERVICE_STOP.with(|slot| slot.borrow_mut().take()) {
        hook();
    }
}

struct MafDiscoveryGuard;

thread_local! {
    static LOCK_WAIT: std::cell::RefCell<Option<std::sync::mpsc::Sender<()>>> = const { std::cell::RefCell::new(None) };
}

pub(super) fn notify_lock_wait() {
    if let Some(sender) = LOCK_WAIT.take() {
        let _ = sender.send(());
    }
}

pub(crate) struct InstalledTestTree {
    root: TestRoot,
    authority: OptionalPackageManifest,
}

impl InstalledTestTree {
    pub(crate) fn new() -> Self {
        let root = TestRoot::new();
        let authority = write_runtime(&package_root(&root.0));
        Self { root, authority }
    }

    pub(crate) fn enter(&self) -> impl Drop {
        MAF_DISCOVERY_INPUTS.set(Some((self.root.0.clone(), self.authority.clone())));
        MafDiscoveryGuard
    }

    #[cfg(windows)]
    pub(crate) fn deny_read(&self, relative: &str) -> File {
        use std::os::windows::fs::OpenOptionsExt;
        File::options()
            .read(true)
            .share_mode(0)
            .open(package_root(&self.root.0).join(relative))
            .unwrap()
    }

    #[cfg(feature = "release-locked-runtime")]
    pub(crate) fn corrupt_runtime(&self) {
        fs::write(
            package_root(&self.root.0).join("runtime/python.exe"),
            b"changed-python",
        )
        .unwrap();
    }

    pub(crate) fn on_hash(hook: impl FnOnce() + 'static) {
        HASH_HOOK.set(Some(Box::new(hook)));
    }

    pub(crate) fn hold_lock() -> std::sync::MutexGuard<'static, ()> {
        lock_installed_runtime(None).unwrap()
    }

    pub(crate) fn on_lock_wait(sender: std::sync::mpsc::Sender<()>) {
        LOCK_WAIT.set(Some(sender));
    }
}

impl Drop for MafDiscoveryGuard {
    fn drop(&mut self) {
        MAF_DISCOVERY_INPUTS.with(|slot| slot.borrow_mut().take());
        MAF_AFTER_SERVICE_STOP.with(|slot| slot.borrow_mut().take());
    }
}

#[cfg(windows)]
#[test]
fn maf_04_removal_excludes_verified_configuration_and_real_spawn() {
    let root = TestRoot::new();
    let package = package_root(&root.0);
    let authority = write_runtime(&package);
    let _guard = MafDiscoveryGuard;
    MAF_DISCOVERY_INPUTS.with(|slot| *slot.borrow_mut() = Some((root.0.clone(), authority)));
    let supervisor = Arc::new(crate::tts_service_supervisor::TtsServiceSupervisor::default());
    let (stopped, observed_stop) = std::sync::mpsc::sync_channel(1);
    let (release, released) = std::sync::mpsc::sync_channel(1);
    let manager = Arc::new(OptionalChatterboxManager::default());
    let removing_manager = Arc::clone(&manager);
    let removing_supervisor = Arc::clone(&supervisor);
    let removing_root = root.0.clone();
    let removing = thread::spawn(move || {
        let _guard = MafDiscoveryGuard;
        MAF_AFTER_SERVICE_STOP.with(|slot| {
            *slot.borrow_mut() = Some(Box::new(move || {
                stopped.send(()).unwrap();
                released.recv_timeout(Duration::from_secs(15)).unwrap();
            }))
        });
        crate::remove_optional_chatterbox_at(
            &removing_root,
            &removing_manager,
            &removing_supervisor,
        )
    });
    observed_stop.recv_timeout(Duration::from_secs(15)).unwrap();
    // The package still exists: this ordering can genuinely launch a child.
    assert!(package.join("runtime/python.exe").is_file());
    let snapshot = manager.snapshot_at(&root.0);
    let selected = manager.select_at(&root.0);
    let download = manager.download_at(&root.0);
    let competing = crate::remove_optional_chatterbox_at(&root.0, &manager, &supervisor);
    let direct = manager.remove_at(&root.0);
    let configured = supervisor.maf_configure_installed();
    let (started, published) = supervisor.maf_start_and_contain_installed();
    release.send(()).unwrap();
    let removed = removing.join().unwrap();
    assert!(removed.is_ok());
    assert!(!package.exists());
    assert_eq!(snapshot.unwrap().state, OptionalProfileState::Removing);
    assert_eq!(selected.unwrap().state, OptionalProfileState::Removing);
    assert_eq!(download, Err(OptionalProfileError::Cancelled));
    assert_eq!(competing, Err(OptionalProfileError::Busy));
    assert_eq!(direct, Err(OptionalProfileError::Busy));
    assert_eq!(
        configured,
        Err(crate::tts_service_protocol::TtsNativeFailure::Busy)
    );
    assert_eq!(
        started,
        Err(crate::tts_service_protocol::TtsNativeFailure::Busy)
    );
    assert!(!published);
}

#[test]
fn maf_04_removal_revokes_previously_verified_configuration() {
    let root = TestRoot::new();
    let package = package_root(&root.0);
    let authority = write_runtime(&package);
    let _guard = MafDiscoveryGuard;
    MAF_DISCOVERY_INPUTS.with(|slot| *slot.borrow_mut() = Some((root.0.clone(), authority)));
    let supervisor = crate::tts_service_supervisor::TtsServiceSupervisor::default();
    supervisor.maf_configure_installed().unwrap();
    assert!(supervisor.maf_has_installed_configuration());
    crate::remove_optional_chatterbox_at(
        &root.0,
        &OptionalChatterboxManager::default(),
        &supervisor,
    )
    .unwrap();
    assert!(!package.exists());
    assert!(!supervisor.maf_has_installed_configuration());
    assert_eq!(
        supervisor.start(),
        Err(crate::tts_service_protocol::TtsNativeFailure::ChildUnavailable)
    );

    write_runtime(&package);
    supervisor.maf_configure_installed().unwrap();
    assert!(supervisor.maf_has_installed_configuration());
}

#[cfg(windows)]
#[test]
fn maf_04_published_start_remains_interruptible_before_handshake() {
    let root = TestRoot::new();
    let authority = write_runtime(&package_root(&root.0));
    let _guard = MafDiscoveryGuard;
    MAF_DISCOVERY_INPUTS.with(|slot| *slot.borrow_mut() = Some((root.0.clone(), authority)));
    let supervisor = Arc::new(crate::tts_service_supervisor::TtsServiceSupervisor::default());
    supervisor.maf_configure_installed().unwrap();
    let (started, published) = supervisor.maf_start_and_contain_installed();
    assert!(published);
    assert!(started.is_err());
    assert!(!supervisor.maf_has_installed_configuration());
}

pub(super) fn run_snapshot_idle_hook() {
    let hook = SNAPSHOT_IDLE_HOOK.with(|slot| slot.borrow_mut().take());
    if let Some(hook) = hook {
        hook();
    }
}

// The real download owner uses the Windows-only free-space admission probe.
#[cfg(windows)]
#[test]
fn lcf_snapshot_preserves_concurrently_admitted_download_staging() {
    let root = TestRoot::new();
    let manager = Arc::new(OptionalChatterboxManager::default());
    let (idle, observed_idle) = std::sync::mpsc::channel();
    let (resume, resumed) = std::sync::mpsc::channel();
    let snapshot_manager = Arc::clone(&manager);
    let snapshot_root = root.0.clone();
    let snapshot = thread::spawn(move || {
        SNAPSHOT_IDLE_HOOK.with(|slot| {
            *slot.borrow_mut() = Some(Box::new(move || {
                idle.send(()).unwrap();
                resumed.recv_timeout(Duration::from_secs(10)).unwrap();
            }))
        });
        snapshot_manager.snapshot_at(&snapshot_root)
    });
    observed_idle.recv_timeout(Duration::from_secs(10)).unwrap();
    manager.select_at(&root.0).unwrap();
    let (staged, observed_staging) = std::sync::mpsc::channel();
    let (finish, finished) = std::sync::mpsc::channel();
    let download_manager = Arc::clone(&manager);
    let download_root = root.0.clone();
    let download = thread::spawn(move || {
        DOWNLOAD_HOOK.with(|slot| {
            *slot.borrow_mut() = Some(Box::new(move |destination, cancelled| {
                fs::write(destination, b"synthetic in-flight bytes").unwrap();
                staged.send(destination.to_path_buf()).unwrap();
                let _ = finished.recv_timeout(Duration::from_secs(10));
                assert!(cancelled.load(Ordering::Acquire));
                Err(OptionalProfileError::Cancelled)
            }))
        });
        download_manager.download_at(&download_root)
    });
    let sentinel = observed_staging
        .recv_timeout(Duration::from_secs(10))
        .unwrap();
    let cancellation = manager
        .operation
        .lock()
        .unwrap()
        .cancellation
        .clone()
        .unwrap();
    resume.send(()).unwrap();
    let result = snapshot.join().unwrap();
    let bytes = fs::read(sentinel);
    let same_owner = manager
        .operation
        .lock()
        .unwrap()
        .cancellation
        .as_ref()
        .is_some_and(|signal| Arc::ptr_eq(signal, &cancellation));
    manager.cancel_at(&root.0).unwrap();
    finish.send(()).unwrap();
    let downloaded = download.join().unwrap();
    assert_eq!(bytes.unwrap(), b"synthetic in-flight bytes");
    assert_eq!(result.unwrap().state, OptionalProfileState::Downloading);
    assert!(same_owner);
    assert!(cancellation.load(Ordering::Acquire));
    assert_eq!(downloaded.unwrap().state, OptionalProfileState::Absent);
    assert!(!staging_root(&root.0).exists());
    assert!(!manager.operation.lock().unwrap().worker_active);
}

pub(super) fn run_hash_hook() {
    let hook = HASH_HOOK.with(|slot| slot.borrow_mut().take());
    if let Some(hook) = hook {
        hook();
    }
}

pub(super) fn run_before_commit_hook() {
    let hook = BEFORE_COMMIT_HOOK.with(|slot| slot.borrow_mut().take());
    if let Some(hook) = hook {
        hook();
    }
}

pub(super) fn run_after_commit_hook() {
    let hook = AFTER_COMMIT_HOOK.with(|slot| slot.borrow_mut().take());
    if let Some(hook) = hook {
        hook();
    }
}

#[test]
fn five_pass_2_2_post_commit_busy_removal_precedes_supervisor_stop() {
    let root = TestRoot::new();
    let staging = staging_root(&root.0).join("operation/package");
    let authority = write_runtime(&staging);
    let manager = Arc::new(OptionalChatterboxManager::default());
    let cancellation = Arc::new(AtomicBool::new(false));
    manager.set_operation(
        OptionalProfileState::Verifying,
        42,
        None,
        Some(Arc::clone(&cancellation)),
    );
    let supervisor = Arc::new(
        crate::tts_service_supervisor::TtsServiceSupervisor::lcf_unverified_termination_fixture(),
    );
    let callback_manager = Arc::clone(&manager);
    let callback_supervisor = Arc::clone(&supervisor);
    let callback_root = root.0.clone();
    let (observed, removal) = std::sync::mpsc::channel();
    AFTER_COMMIT_HOOK.with(|slot| {
        *slot.borrow_mut() = Some(Box::new(move || {
            let snapshot = callback_manager.snapshot_at(&callback_root).unwrap();
            let worker_active = callback_manager.operation.lock().unwrap().worker_active;
            let result = crate::remove_optional_chatterbox_at(
                &callback_root,
                &callback_manager,
                &callback_supervisor,
            );
            observed.send((snapshot, worker_active, result)).unwrap();
        }));
    });
    with_installed_runtime_lock(|| {
        promote(
            &root.0,
            &staging,
            &authority,
            Some((&manager, &cancellation)),
        )
    })
    .unwrap();
    let (snapshot, worker_active, result) = removal.recv_timeout(Duration::from_secs(10)).unwrap();
    assert_eq!(snapshot.state, OptionalProfileState::Installed);
    assert!(worker_active);
    assert!(package_root(&root.0).join("runtime/python.exe").is_file());
    supervisor.lcf_repair_termination_fixture();
    assert_eq!(result, Err(OptionalProfileError::Busy));
}

#[test]
fn b06_cancellation_and_commit_have_one_winner() {
    for cancel_before in [true, false] {
        let root = TestRoot::new();
        let staging = staging_root(&root.0).join("operation/package");
        let authority = write_runtime(&staging);
        let manager = Arc::new(OptionalChatterboxManager::default());
        let cancellation = Arc::new(AtomicBool::new(false));
        manager.set_operation(
            OptionalProfileState::Verifying,
            0,
            None,
            Some(Arc::clone(&cancellation)),
        );
        let callback_manager = Arc::clone(&manager);
        let callback_root = root.0.clone();
        let hook: Box<dyn FnOnce()> = Box::new(move || {
            let outcome = callback_manager.cancel_at(&callback_root).unwrap();
            assert_eq!(
                outcome.state,
                if cancel_before {
                    OptionalProfileState::Verifying
                } else {
                    OptionalProfileState::Installed
                }
            );
            assert_eq!(
                callback_manager.remove_at(&callback_root),
                Err(OptionalProfileError::Busy)
            );
        });
        if cancel_before {
            BEFORE_COMMIT_HOOK.with(|slot| *slot.borrow_mut() = Some(hook));
        } else {
            AFTER_COMMIT_HOOK.with(|slot| *slot.borrow_mut() = Some(hook));
        }
        let result = with_installed_runtime_lock(|| {
            promote(
                &root.0,
                &staging,
                &authority,
                Some((&manager, &cancellation)),
            )
        });
        assert_eq!(
            result,
            if cancel_before {
                Err(OptionalProfileError::Cancelled)
            } else {
                Ok(())
            }
        );
        assert_eq!(package_root(&root.0).exists(), !cancel_before);
        assert_eq!(cancellation.load(Ordering::Acquire), cancel_before);
    }
}

#[test]
fn b06_cancel_does_not_wait_for_installed_runtime_lock() {
    let root = TestRoot::new();
    let staging = staging_root(&root.0).join("operation/package");
    let authority = write_runtime(&staging);
    let manager = OptionalChatterboxManager::default();
    let cancellation = Arc::new(AtomicBool::new(false));
    manager.set_operation(
        OptionalProfileState::Verifying,
        0,
        None,
        Some(Arc::clone(&cancellation)),
    );
    with_installed_runtime_lock(|| {
        let snapshot = manager.cancel_at(&root.0)?;
        assert_eq!(snapshot.state, OptionalProfileState::Verifying);
        assert!(cancellation.load(Ordering::Acquire));
        // This is the same post-lock entry used by the acquisition worker.
        assert_eq!(
            promote(
                &root.0,
                &staging,
                &authority,
                Some((&manager, &cancellation))
            ),
            Err(OptionalProfileError::Cancelled)
        );
        Ok(())
    })
    .unwrap();
    assert!(!package_root(&root.0).exists());
}

pub(super) fn run_download_hook(
    destination: &Path,
    cancelled: &AtomicBool,
) -> Option<Result<(), OptionalProfileError>> {
    let hook = DOWNLOAD_HOOK.with(|slot| slot.borrow_mut().take());
    hook.map(|hook| hook(destination, cancelled))
}

#[test]
fn b06_cancellation_accepted_during_final_hashing_prevents_promotion() {
    let root = TestRoot::new();
    let staging = staging_root(&root.0).join("operation/package");
    let authority = write_runtime(&staging);
    let installed = package_root(&root.0);
    fs::create_dir_all(&installed).unwrap();
    fs::write(installed.join("previous-marker"), b"previous installation").unwrap();
    let manager = Arc::new(OptionalChatterboxManager::default());
    let cancellation = Arc::new(AtomicBool::new(false));
    manager.set_operation(
        OptionalProfileState::Verifying,
        0,
        None,
        Some(Arc::clone(&cancellation)),
    );
    let cancelling_manager = Arc::clone(&manager);
    let cancelling_root = root.0.clone();
    HASH_HOOK.with(|slot| {
        *slot.borrow_mut() = Some(Box::new(move || {
            assert_eq!(
                cancelling_manager
                    .cancel_at(&cancelling_root)
                    .unwrap()
                    .state,
                OptionalProfileState::Verifying
            );
        }))
    });
    let result = with_installed_runtime_lock(|| {
        promote(
            &root.0,
            &staging,
            &authority,
            Some((&manager, &cancellation)),
        )
    });
    assert!(cancellation.load(Ordering::Acquire));
    assert_eq!(result, Err(OptionalProfileError::Cancelled));
    assert_eq!(
        fs::read(installed.join("previous-marker")).unwrap(),
        b"previous installation"
    );
    assert!(staging.exists());
}

#[cfg(windows)]
#[test]
fn b07_cancelled_worker_settles_even_when_staging_cleanup_fails() {
    use std::os::windows::fs::OpenOptionsExt;
    let root = TestRoot::new();
    let manager = OptionalChatterboxManager::default();
    manager.select_at(&root.0).unwrap();
    DOWNLOAD_HOOK.with(|slot| {
        *slot.borrow_mut() = Some(Box::new(|destination, cancelled| {
            fs::write(destination, b"synthetic partial transfer").unwrap();
            let lock = fs::OpenOptions::new()
                .read(true)
                .share_mode(0)
                .open(destination)
                .unwrap();
            CLEANUP_LOCK.with(|slot| *slot.borrow_mut() = Some(lock));
            cancelled.store(true, Ordering::Release);
            Err(OptionalProfileError::Cancelled)
        }))
    });
    let result = manager.download_at(&root.0);
    CLEANUP_LOCK.with(|slot| *slot.borrow_mut() = None);
    assert_eq!(result, Err(OptionalProfileError::CleanupFailed));
    let snapshot = manager.snapshot_at(&root.0).unwrap();
    assert_eq!(snapshot.state, OptionalProfileState::Failed);
    assert_eq!(
        snapshot.failure,
        Some(OptionalProfileError::CleanupFailed.code())
    );
    assert!(manager.operation.lock().unwrap().cancellation.is_none());
    assert_eq!(
        manager.remove_at(&root.0).unwrap().state,
        OptionalProfileState::Absent
    );
    assert!(!staging_root(&root.0).exists());
}

#[test]
fn reselection_preserves_busy_operation_and_worker_cancellation() {
    for state in [
        OptionalProfileState::Downloading,
        OptionalProfileState::Verifying,
        OptionalProfileState::Removing,
    ] {
        let root = TestRoot::new();
        let manager = OptionalChatterboxManager::default();
        let signal = Arc::new(AtomicBool::new(false));
        manager.set_operation(state.clone(), 1024, None, Some(Arc::clone(&signal)));
        let selected = manager.select_at(&root.0).unwrap();
        assert_eq!(selected.state, state);
        assert_eq!(selected.downloaded_bytes, 1024);
        assert!(Arc::ptr_eq(
            manager
                .operation
                .lock()
                .unwrap()
                .cancellation
                .as_ref()
                .unwrap(),
            &signal,
        ));
        if state != OptionalProfileState::Removing {
            manager.cancel_at(&root.0).unwrap();
            assert!(signal.load(Ordering::Acquire));
        }
    }
}

#[test]
fn b07_confirmation_cancel_reserves_cleanup_against_concurrent_commands() {
    let root = TestRoot::new();
    let manager = Arc::new(OptionalChatterboxManager::default());
    let confirmation_id = manager.select_at(&root.0).unwrap().confirmation_id.unwrap();
    let (worker, download) = with_installed_runtime_lock(|| {
        let cancelling = Arc::clone(&manager);
        let cancelling_root = root.0.clone();
        let worker = thread::spawn(move || cancelling.cancel_at(&cancelling_root));
        let deadline = std::time::Instant::now() + std::time::Duration::from_secs(5);
        loop {
            if manager.operation.lock().unwrap().state == Some(OptionalProfileState::Removing) {
                break;
            }
            assert!(std::time::Instant::now() < deadline);
            thread::yield_now();
        }
        assert_eq!(
            manager.snapshot_at(&root.0)?.state,
            OptionalProfileState::Removing
        );
        assert_eq!(
            manager.select_at(&root.0)?.state,
            OptionalProfileState::Removing
        );
        let download = download_at_if_host_admitted(
            &manager,
            &root.0,
            &exact_manifest().unwrap(),
            &confirmation_id,
            || Ok(false),
        );
        assert_eq!(manager.remove_at(&root.0), Err(OptionalProfileError::Busy));
        Ok((worker, download))
    })
    .unwrap();
    assert_eq!(
        worker.join().unwrap().unwrap().state,
        OptionalProfileState::Absent
    );
    assert_eq!(download, Err(OptionalProfileError::Cancelled));
    assert!(!manager.operation.lock().unwrap().worker_active);
    let replacement = manager.select_at(&root.0).unwrap();
    assert_eq!(replacement.state, OptionalProfileState::Confirming);
    assert_ne!(replacement.confirmation_id.unwrap(), confirmation_id);
}

#[cfg(windows)]
#[test]
fn b07_confirmation_cleanup_failure_settles_and_can_be_retried() {
    use std::os::windows::fs::OpenOptionsExt;
    let root = TestRoot::new();
    let staging = staging_root(&root.0).join("operation");
    fs::create_dir_all(&staging).unwrap();
    let file = staging.join("synthetic.partial");
    fs::write(&file, b"partial").unwrap();
    let locked = fs::OpenOptions::new()
        .read(true)
        .share_mode(0)
        .open(file)
        .unwrap();
    let manager = OptionalChatterboxManager::default();
    manager.set_operation(OptionalProfileState::Confirming, 0, None, None);
    assert_eq!(
        manager.cancel_at(&root.0),
        Err(OptionalProfileError::CleanupFailed)
    );
    assert_eq!(
        manager.snapshot_at(&root.0).unwrap().state,
        OptionalProfileState::Failed
    );
    assert!(!manager.operation.lock().unwrap().worker_active);
    drop(locked);
    assert_eq!(
        manager.select_at(&root.0).unwrap().state,
        OptionalProfileState::Confirming
    );
    assert_eq!(
        manager.cancel_at(&root.0).unwrap().state,
        OptionalProfileState::Absent
    );
    assert!(!staging_root(&root.0).exists());
}

#[test]
fn removal_failure_is_reported_and_can_be_retried_after_repair() {
    let root = TestRoot::new();
    let package = package_root(&root.0);
    fs::create_dir_all(package.parent().unwrap()).unwrap();
    fs::write(&package, b"synthetic invalid directory").unwrap();
    let manager = OptionalChatterboxManager::default();
    assert_eq!(
        manager.remove_at(&root.0),
        Err(OptionalProfileError::VerificationFailed)
    );
    let failed = manager.snapshot_at(&root.0).unwrap();
    assert_eq!(failed.state, OptionalProfileState::Failed);
    assert_eq!(
        failed.failure,
        Some(OptionalProfileError::VerificationFailed.code())
    );
    fs::remove_file(&package).unwrap();
    assert_eq!(
        manager.remove_at(&root.0).unwrap().state,
        OptionalProfileState::Absent
    );
}

#[test]
fn maf_04_removal_stops_before_deletion_when_termination_is_unverified() {
    for prior_failure in [false, true] {
        let root = TestRoot::new();
        let package = package_root(&root.0);
        fs::create_dir_all(&package).unwrap();
        let sentinel = package.join("synthetic.bin");
        fs::write(&sentinel, b"owned package").unwrap();
        let manager = OptionalChatterboxManager::default();
        let prior_state = prior_failure.then_some(OptionalProfileState::Failed);
        let prior_bytes = if prior_failure { 42 } else { 0 };
        let prior_code = prior_failure.then_some(OptionalProfileError::CleanupFailed.code());
        let prior_receipt = prior_failure.then(|| {
            (
                canonical_managed_root(&root.0).unwrap(),
                runtime_authority_key(&exact_manifest().unwrap()).unwrap(),
            )
        });
        *manager.operation.lock().unwrap() = Operation {
            state: prior_state.clone(),
            downloaded_bytes: prior_bytes,
            failure: prior_code,
            post_commit_cleanup: prior_receipt.clone(),
            ..Operation::default()
        };
        let supervisor =
            crate::tts_service_supervisor::TtsServiceSupervisor::lcf_unverified_termination_fixture(
            );
        let result = crate::remove_optional_chatterbox_at(&root.0, &manager, &supervisor);
        assert_eq!(result, Err(OptionalProfileError::CleanupFailed));
        assert_eq!(fs::read(&sentinel).unwrap(), b"owned package");
        {
            let operation = manager.operation.lock().unwrap();
            assert_eq!(operation.state, prior_state);
            assert_eq!(operation.downloaded_bytes, prior_bytes);
            assert_eq!(operation.failure, prior_code);
            assert_eq!(operation.post_commit_cleanup, prior_receipt);
            assert!(!operation.worker_active);
            assert!(operation.cancellation.is_none());
        }
        supervisor.lcf_repair_termination_fixture();
        assert_eq!(
            crate::remove_optional_chatterbox_at(&root.0, &manager, &supervisor)
                .unwrap()
                .state,
            OptionalProfileState::Absent
        );
        assert!(!package.exists());
    }
}

#[test]
fn clb05_backup_only_is_discoverable_and_explicitly_removed() {
    let root = TestRoot::new();
    let backup = root.0.join("cb/.previous");
    fs::create_dir_all(&backup).unwrap();
    fs::write(backup.join("owned.bin"), b"synthetic backup").unwrap();
    let unrelated = root.0.join("cb/99");
    fs::create_dir_all(&unrelated).unwrap();
    fs::write(unrelated.join("keep.bin"), b"unrelated").unwrap();
    let manager = OptionalChatterboxManager::default();
    assert_eq!(
        manager.snapshot_at(&root.0).unwrap().state,
        OptionalProfileState::Failed
    );
    assert_eq!(
        manager.remove_at(&root.0).unwrap().state,
        OptionalProfileState::Absent
    );
    assert!(!backup.exists());
    assert_eq!(fs::read(unrelated.join("keep.bin")).unwrap(), b"unrelated");
}

#[cfg(windows)]
#[test]
fn clb05_failed_promotion_cleanup_leaves_removable_owned_backup() {
    use std::os::windows::fs::OpenOptionsExt;
    let root = TestRoot::new();
    let staging = staging_root(&root.0).join("operation/package");
    let authority = write_runtime(&staging);
    let active = package_root(&root.0);
    fs::create_dir_all(&active).unwrap();
    fs::write(active.join("old.bin"), b"synthetic old package").unwrap();
    let backup = promotion_backup_root(&root.0);
    let lock_path = backup.join("old.bin");
    AFTER_COMMIT_HOOK.with(|slot| {
        *slot.borrow_mut() = Some(Box::new(move || {
            CLEANUP_LOCK.with(|lock| {
                *lock.borrow_mut() = Some(
                    fs::OpenOptions::new()
                        .read(true)
                        .share_mode(0)
                        .open(&lock_path)
                        .unwrap(),
                )
            });
        }))
    });
    let result = promote(&root.0, &staging, &authority, None);
    CLEANUP_LOCK.with(|slot| slot.borrow_mut().take());
    assert_eq!(result, Err(OptionalProfileError::CleanupFailed));
    assert!(backup.join("old.bin").exists());
    assert!(active.join("runtime/python.exe").exists());
    let restarted = OptionalChatterboxManager::default();
    restarted.remove_with_manifest(&root.0, &authority).unwrap();
    assert!(!backup.exists());
    assert!(!active.exists());
}

#[cfg(windows)]
#[test]
fn dcr_19_rejects_intermediate_junction_to_owned_root_sibling() {
    assert_intermediate_junction_blocks_removal(true, true);
}

#[cfg(windows)]
#[test]
fn nov17_staging_cleanup_rejects_a_non_directory_ancestor() {
    let root = TestRoot::new();
    let staging = root.0.join("staging");
    fs::write(&staging, b"keep").unwrap();
    assert_eq!(
        clean_staging(&root.0),
        Err(OptionalProfileError::VerificationFailed)
    );
    assert_eq!(fs::read(&staging).unwrap(), b"keep");
    fs::remove_file(&staging).unwrap();
    assert_eq!(clean_staging(&root.0), Ok(()));
}

#[cfg(windows)]
#[test]
fn nov17_cancel_and_download_refuse_unowned_staging_before_mutation() {
    let manifest = exact_manifest().unwrap();
    for download in [false, true] {
        let root = TestRoot::new();
        let manager = OptionalChatterboxManager::default();
        let staging = root.0.join("staging");
        assert_eq!(
            manager.select_at(&root.0).unwrap().state,
            OptionalProfileState::Confirming
        );
        fs::write(&staging, b"ordinary-file").unwrap();
        let calls = Arc::new(AtomicU64::new(0));
        let transfer_calls = Arc::clone(&calls);
        DOWNLOAD_HOOK.with(|slot| {
            *slot.borrow_mut() = Some(Box::new(move |_, _| {
                transfer_calls.fetch_add(1, Ordering::SeqCst);
                Err(OptionalProfileError::DownloadFailed)
            }));
        });
        let blocked = if download {
            download_at_if_host_admitted(
                &manager,
                &root.0,
                &manifest,
                &manager.current_confirmation_id(),
                || Ok(true),
            )
        } else {
            manager.cancel_at(&root.0)
        };
        assert_eq!(blocked, Err(OptionalProfileError::VerificationFailed));
        assert_eq!(calls.load(Ordering::SeqCst), 0);
        assert_eq!(fs::read(&staging).unwrap(), b"ordinary-file");
        assert!(!package_root(&root.0).exists());

        fs::remove_file(&staging).unwrap();
        assert_eq!(
            manager.select_at(&root.0).unwrap().state,
            OptionalProfileState::Confirming
        );
        if download {
            assert_eq!(
                download_at_if_host_admitted(
                    &manager,
                    &root.0,
                    &manifest,
                    &manager.current_confirmation_id(),
                    || Ok(true)
                ),
                Err(OptionalProfileError::DownloadFailed)
            );
            assert_eq!(calls.load(Ordering::SeqCst), 1);
        } else {
            assert_eq!(
                manager.cancel_at(&root.0).unwrap().state,
                OptionalProfileState::Absent
            );
        }
        DOWNLOAD_HOOK.with(|slot| slot.borrow_mut().take());
        assert!(!staging_root(&root.0).exists());
    }
}

#[cfg(windows)]
#[test]
fn nov17_check_refuses_unowned_staging_before_removing_verified_promotion_backup() {
    let root = TestRoot::new();
    let manager = OptionalChatterboxManager::default();
    let active = package_root(&root.0);
    let authority = write_runtime(&active);
    let executable = active.join("runtime/python.exe");
    let original = fs::read(&executable).unwrap();
    let backup = promotion_backup_root(&root.0);
    fs::create_dir_all(&backup).unwrap();
    let marker = backup.join("old.bin");
    fs::write(&marker, b"prior-promotion").unwrap();
    let staging = root.0.join("staging");
    fs::write(&staging, b"ordinary-file").unwrap();
    manager.set_operation(
        OptionalProfileState::Failed,
        0,
        Some(OptionalProfileError::CleanupFailed.code()),
        None,
    );
    manager.operation.lock().unwrap().post_commit_cleanup = Some((
        canonical_managed_root(&root.0).unwrap(),
        runtime_authority_key(&authority).unwrap(),
    ));

    let retry = manager.retry_cleanup(&root.0, &authority).unwrap();
    assert_eq!(retry.state, OptionalProfileState::Failed);
    assert_eq!(
        retry.failure,
        Some(OptionalProfileError::CleanupFailed.code())
    );
    assert!(retry.installed_bytes.is_some());
    let review = manager.select_at(&root.0).unwrap();
    assert_eq!(review.state, OptionalProfileState::Failed);
    assert!(
        manager
            .operation
            .lock()
            .unwrap()
            .post_commit_cleanup
            .is_some()
    );
    assert_eq!(fs::read(&staging).unwrap(), b"ordinary-file");
    assert_eq!(fs::read(&marker).unwrap(), b"prior-promotion");
    assert_eq!(fs::read(&executable).unwrap(), original);
    fs::remove_file(&staging).unwrap();
    assert_eq!(
        manager.retry_cleanup(&root.0, &authority).unwrap().state,
        OptionalProfileState::Installed
    );
    assert!(!backup.exists());
    assert_eq!(fs::read(executable).unwrap(), original);
}

#[cfg(windows)]
#[test]
fn dcr_19_rejects_intermediate_junction_to_outside_root_before_any_deletion() {
    assert_intermediate_junction_blocks_removal(false, true);
}

#[cfg(windows)]
#[test]
fn dcr_19_rejects_intermediate_junction_even_when_managed_leaf_is_absent() {
    assert_intermediate_junction_blocks_removal(true, false);
}

#[cfg(windows)]
fn assert_intermediate_junction_blocks_removal(in_root: bool, leaf_present: bool) {
    let root = TestRoot::new();
    let outside = TestRoot::new();
    let target = if in_root {
        root.0.join("sibling")
    } else {
        outside.0.join("sibling")
    };
    fs::create_dir(&target).unwrap();
    fs::write(target.join("unrelated.bin"), b"unrelated").unwrap();
    let redirected = target.join(PROFILE_ID);
    let redirected_marker = redirected.join("redirected.bin");
    if leaf_present {
        fs::create_dir(&redirected).unwrap();
        fs::write(&redirected_marker, b"redirected").unwrap();
    }
    let current = package_root(&root.0);
    let current_marker = current.join("current.bin");
    fs::create_dir_all(&current).unwrap();
    fs::write(&current_marker, b"current").unwrap();
    let junction = root.0.join("staging");
    let status = std::process::Command::new("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-Command", "New-Item -ItemType Junction -Path $env:VOXLEAF_TEST_LINK -Target $env:VOXLEAF_TEST_TARGET -ErrorAction Stop | Out-Null"])
        .env("VOXLEAF_TEST_LINK", &junction)
        .env("VOXLEAF_TEST_TARGET", &target)
        .status()
        .unwrap();
    assert!(status.success());

    let manager = OptionalChatterboxManager::default();
    let result = manager.remove_at(&root.0);
    let current_retained = fs::read(&current_marker).ok();
    let redirected_retained = fs::read(&redirected_marker).ok();
    // Remove only the test link before assertions or temporary-root teardown.
    fs::remove_dir(&junction).unwrap();
    assert_eq!(
        (
            result.err(),
            current_retained.as_deref(),
            redirected_retained.as_deref()
        ),
        (
            Some(OptionalProfileError::VerificationFailed),
            Some(b"current".as_slice()),
            leaf_present.then_some(b"redirected".as_slice()),
        ),
    );
    manager.remove_at(&root.0).unwrap();
    assert!(!current.exists());
    assert_eq!(
        fs::read(target.join("unrelated.bin")).unwrap(),
        b"unrelated"
    );
    assert_eq!(
        fs::read(redirected_marker).ok().as_deref(),
        leaf_present.then_some(b"redirected".as_slice()),
    );
}

#[cfg(windows)]
#[test]
fn clb05_backup_junctions_are_retained_without_touching_external_files() {
    for relative in ["cb", "cb/.previous", "cb/.previous/nested"] {
        let root = TestRoot::new();
        let external = TestRoot::new();
        fs::write(external.0.join("keep.bin"), b"outside").unwrap();
        fs::create_dir_all(external.0.join(".previous")).unwrap();
        let link = root.0.join(relative);
        fs::create_dir_all(link.parent().unwrap()).unwrap();
        let status = std::process::Command::new("powershell.exe")
            .args(["-NoProfile", "-NonInteractive", "-Command", "New-Item -ItemType Junction -Path $env:VOXLEAF_TEST_LINK -Target $env:VOXLEAF_TEST_TARGET -ErrorAction Stop | Out-Null"])
            .env("VOXLEAF_TEST_LINK", &link).env("VOXLEAF_TEST_TARGET", &external.0)
            .status().unwrap();
        assert!(status.success());
        let result = OptionalChatterboxManager::default().remove_at(&root.0);
        // Remove only the junction itself before temporary-root teardown.
        fs::remove_dir(&link).unwrap();
        assert_eq!(result, Err(OptionalProfileError::VerificationFailed));
        assert_eq!(fs::read(external.0.join("keep.bin")).unwrap(), b"outside");
    }
}

#[cfg(windows)]
#[test]
fn clb05_locked_backup_is_retained_until_successful_retry() {
    use std::os::windows::fs::OpenOptionsExt;
    let root = TestRoot::new();
    let backup = root.0.join("cb/.previous");
    fs::create_dir_all(&backup).unwrap();
    let path = backup.join("locked.bin");
    fs::write(&path, b"synthetic backup").unwrap();
    let lock = fs::OpenOptions::new()
        .read(true)
        .share_mode(0)
        .open(&path)
        .unwrap();
    let manager = OptionalChatterboxManager::default();
    assert_eq!(
        manager.remove_at(&root.0),
        Err(OptionalProfileError::CleanupFailed)
    );
    assert_eq!(
        manager.snapshot_at(&root.0).unwrap().state,
        OptionalProfileState::Failed
    );
    assert!(backup.exists());
    drop(lock);
    assert_eq!(
        manager.remove_at(&root.0).unwrap().state,
        OptionalProfileState::Absent
    );
    assert!(!backup.exists());
}

#[cfg(windows)]
#[test]
fn maf_04_removal_can_retry_after_a_windows_sharing_violation() {
    use std::os::windows::fs::OpenOptionsExt;
    let root = TestRoot::new();
    let package = package_root(&root.0);
    fs::create_dir_all(&package).unwrap();
    let path = package.join("synthetic-locked-file.bin");
    fs::write(&path, b"synthetic owned data").unwrap();
    let lock = fs::OpenOptions::new()
        .read(true)
        .share_mode(0)
        .open(&path)
        .unwrap();
    let manager = OptionalChatterboxManager::default();
    let supervisor = crate::tts_service_supervisor::TtsServiceSupervisor::default();
    assert_eq!(
        crate::remove_optional_chatterbox_at(&root.0, &manager, &supervisor),
        Err(OptionalProfileError::CleanupFailed)
    );
    assert_eq!(
        manager.snapshot_at(&root.0).unwrap().state,
        OptionalProfileState::Failed
    );
    drop(lock);
    assert_eq!(
        crate::remove_optional_chatterbox_at(&root.0, &manager, &supervisor)
            .unwrap()
            .state,
        OptionalProfileState::Absent
    );
    assert!(!package.exists());
}

struct TestRoot(PathBuf);

impl TestRoot {
    fn new() -> Self {
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("clock should be available")
            .as_nanos();
        let path = std::env::temp_dir().join(format!(
            "voxleaf-optional-profile-{nonce}-{}",
            COUNTER.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&path).expect("test root should be created");
        Self(path)
    }
}

impl Drop for TestRoot {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn runtime_artifact(runtime_manifest_sha256: String) -> RuntimeArtifact {
    RuntimeArtifact {
        archive_sha256: "0".repeat(64),
        installed_bytes: 1_024,
        parts: vec![DownloadArtifact {
            filename: "voxleaf-chatterbox-runtime-v9.zip.part-001".to_owned(),
            url: "https://github.com/mmjosedaniel/voxleaf/releases/download/chatterbox-runtime-v9/voxleaf-chatterbox-runtime-v9.zip.part-001".to_owned(),
            sha256: "1".repeat(64),
            download_bytes: 10,
        }],
        runtime_manifest_sha256,
    }
}

fn downloadable_package_manifest() -> OptionalPackageManifest {
    let mut manifest = exact_manifest().expect("checked in manifest should be valid");
    manifest.availability = "downloadable".to_owned();
    manifest.withholding_reason = None;
    manifest.runtime_artifact = Some(runtime_artifact("0".repeat(64)));
    manifest.measurements = Some(AcquisitionMeasurements {
        cold_start_seconds: 31,
        download_bytes: MODEL_DOWNLOAD_BYTES + 10,
        installed_bytes: MODEL_DOWNLOAD_BYTES + 1_024,
        minimum_free_bytes: 7_500_000_000,
        temporary_bytes: 7_000_000_000,
    });
    manifest
}

fn write_runtime(root: &Path) -> OptionalPackageManifest {
    let files = [
        ("runtime/python.exe", b"python".as_slice()),
        (
            "runtime/Lib/site-packages/voxleaf_tts/chatterbox_service.py",
            b"service".as_slice(),
        ),
    ];
    let mut records = Vec::new();
    for (relative, contents) in files {
        let path = root.join(relative);
        fs::create_dir_all(path.parent().expect("parent should exist"))
            .expect("directory should be created");
        fs::write(&path, contents).expect("fixture should be written");
        records.push(serde_json::json!({
            "path": relative,
            "sha256": encode_sha256(Sha256::digest(contents)),
            "sizeBytes": contents.len(),
        }));
    }
    let manifest = serde_json::to_vec(&serde_json::json!({
        "schemaVersion": 2,
        "packageId": PACKAGE_ID,
        "packageVersion": PACKAGE_VERSION,
        "profileId": PROFILE_ID,
        "pythonPath": "runtime/python.exe",
        "sitePackagesPath": "runtime/Lib/site-packages",
        "modelRoot": "models",
        "serviceModule": "voxleaf_tts.chatterbox_service",
        "files": records,
    }))
    .expect("manifest should render");
    fs::write(root.join(RUNTIME_MANIFEST_NAME), &manifest).expect("manifest should be written");
    let model = root.join("models/model.safetensors");
    fs::create_dir_all(model.parent().expect("model parent should exist"))
        .expect("model directory should be created");
    fs::write(&model, b"model").expect("model should be written");
    let mut authority = downloadable_package_manifest();
    authority.model_artifacts = vec![DownloadArtifact {
        filename: "model.safetensors".to_owned(),
        url: "https://huggingface.co/example/model.safetensors".to_owned(),
        sha256: encode_sha256(Sha256::digest(b"model")),
        download_bytes: 5,
    }];
    authority
        .runtime_artifact
        .as_mut()
        .expect("runtime authority should exist")
        .runtime_manifest_sha256 = encode_sha256(Sha256::digest(&manifest));
    authority
}

#[cfg(all(windows, feature = "local-chatterbox-v8-candidate"))]
fn write_candidate_fixture(package: &Path) -> OptionalPackageManifest {
    let fixture = write_runtime(package);
    let mut authority = manifest_for_discovery().unwrap();
    authority.model_artifacts = fixture.model_artifacts;
    let old_manifest = package.join(RUNTIME_MANIFEST_NAME);
    let mut manifest: serde_json::Value =
        serde_json::from_slice(&fs::read(&old_manifest).unwrap()).unwrap();
    fs::remove_file(old_manifest).unwrap();
    let path = "runtime/Lib/site-packages/voxleaf_tts/chatterbox_service";
    fs::rename(
        package.join(format!("{path}.py")),
        package.join(format!("{path}_v2.py")),
    )
    .unwrap();
    manifest["packageId"] = serde_json::json!("voxleaf-chatterbox-v8");
    manifest["packageVersion"] = serde_json::json!("8");
    manifest["serviceModule"] = serde_json::json!("voxleaf_tts.chatterbox_service_v2");
    manifest["files"][1]["path"] = serde_json::json!(format!("{path}_v2.py"));
    let bytes = serde_json::to_vec(&manifest).unwrap();
    fs::write(package.join("runtime-manifest-v8.json"), &bytes).unwrap();
    authority
        .runtime_artifact
        .as_mut()
        .unwrap()
        .runtime_manifest_sha256 = encode_sha256(Sha256::digest(&bytes));
    authority
}

#[cfg(all(windows, feature = "local-chatterbox-v8-candidate"))]
#[test]
fn vf0114_local_candidate_binds_its_own_receipt_and_v7_lock() {
    let manifest = manifest_for_discovery().unwrap();
    assert_eq!(manifest.identity.package_version, "8");
    assert_eq!(manifest.layout.installed, "cb/8");
    assert_eq!(manifest.availability, "withheld");
    assert_eq!(
        manifest.runtime.dependency_lock.path,
        "services/tts/release/profiles/chatterbox-v7/requirements.lock"
    );
    assert_eq!(
        manifest.runtime.dependency_lock.sha256,
        "f9f3f707ae6ccb5d4a93919fad4265be70ed69dc2d93064f2384ba4f78565aed"
    );
    assert_eq!(
        installed_contract(&manifest),
        (TtsChildProtocol::V2, "voxleaf_tts.chatterbox_service_v2")
    );
    let artifact = manifest.runtime_artifact.unwrap();
    assert_eq!(
        artifact.runtime_manifest_sha256,
        "c81a2dbf6536ce0f0e2ef8902d23228a740146c7e63ae98a724fff49ee2c70df"
    );
    assert!(artifact.parts.iter().all(|part| part.url.is_empty()));
}

#[cfg(all(windows, feature = "local-chatterbox-v8-candidate"))]
#[test]
fn vf0114_local_candidate_selects_only_a_verified_install_on_an_admitted_host() {
    let fixture = TestRoot::new();
    let root = fixture.0.join("candidate/tts");
    let package = root.join("cb/8");
    let authority = write_candidate_fixture(&package);
    let manager = OptionalChatterboxManager::default();
    let select = |admitted| select_profile_at(&manager, &root, &authority, admitted);
    assert_eq!(select(true).unwrap().state, OptionalProfileState::Installed);
    assert_eq!(
        select(false).unwrap_err(),
        OptionalProfileError::IncompatibleHost
    );
    let service = package.join("runtime/Lib/site-packages/voxleaf_tts/chatterbox_service_v2.py");
    fs::write(&service, b"invalid service").unwrap();
    assert_eq!(select(true).unwrap_err(), OptionalProfileError::Unavailable);
    fs::rename(&package, fixture.0.join("absent-from-candidate")).unwrap();
    assert_eq!(select(true).unwrap_err(), OptionalProfileError::Unavailable);
    assert!(manager.operation_snapshot(&authority).is_none());
    assert!(manager.download_attempt().is_err());
    assert!(!staging_root(&root).exists());
}

#[cfg(all(windows, feature = "local-chatterbox-v8-candidate"))]
#[test]
fn vf0114_local_candidate_reports_unsupported_removal_in_all_snapshot_states() {
    let fixture = TestRoot::new();
    let root = fixture.0.join("candidate/tts");
    let package = root.join("cb/8");
    let authority = write_candidate_fixture(&package);
    let snapshot = || {
        let snapshot = exact_local_successor::candidate_snapshot(&root, &authority).unwrap();
        let wire = serde_json::to_value(&snapshot).unwrap();
        assert_eq!(
            wire.get("removalSupported"),
            Some(&serde_json::json!(false))
        );
        snapshot.state
    };
    assert_eq!(snapshot(), OptionalProfileState::Installed);
    let service = package.join("runtime/Lib/site-packages/voxleaf_tts/chatterbox_service_v2.py");
    fs::write(service, b"invalid service").unwrap();
    assert_eq!(snapshot(), OptionalProfileState::Failed);
    fs::rename(&package, fixture.0.join("absent-from-candidate")).unwrap();
    assert_eq!(snapshot(), OptionalProfileState::Withheld);
}

#[cfg(all(windows, feature = "local-chatterbox-v8-candidate"))]
#[test]
fn vf0114_local_candidate_rejects_redirected_root_and_cache_ancestry() {
    for relative in [
        "candidate",
        "candidate/tts",
        "candidate/tts/cb",
        "candidate/tts/cb/8",
        "candidate/tts/cb/cache",
    ] {
        let fixture = TestRoot::new();
        let outside = TestRoot::new();
        let root = fixture.0.join("candidate/tts");
        let package = root.join("cb/8");
        let cache = root.join("cb/cache");
        fs::create_dir_all(&cache).unwrap();
        let authority = write_candidate_fixture(&package);
        assert!(
            verify_discovered_runtime(&root, &authority, None).is_ok(),
            "{relative}: real owned tree"
        );

        let link = fixture.0.join(relative);
        let target = outside.0.join("redirected");
        fs::rename(&link, &target).unwrap();
        let status = std::process::Command::new("powershell.exe")
            .args(["-NoProfile", "-NonInteractive", "-Command", "New-Item -ItemType Junction -Path $env:VOXLEAF_TEST_LINK -Target $env:VOXLEAF_TEST_TARGET -ErrorAction Stop | Out-Null"])
            .env("VOXLEAF_TEST_LINK", &link)
            .env("VOXLEAF_TEST_TARGET", &target)
            .status()
            .unwrap();
        assert!(status.success());
        let start = verify_discovered_runtime(&root, &authority, None);
        let snapshot = exact_local_successor::candidate_snapshot(&root, &authority);
        fs::remove_dir(&link).unwrap();
        assert_eq!(
            start,
            Err(OptionalProfileError::VerificationFailed),
            "{relative}: launch"
        );
        assert_eq!(
            snapshot.unwrap().state,
            OptionalProfileState::Failed,
            "{relative}: snapshot"
        );
        assert!(target.is_dir());
    }
}

#[test]
fn checked_in_authority_enables_the_measured_ordinary_package() {
    let manifest: OptionalPackageManifest = serde_json::from_slice(include_bytes!(
        "../../../../../services/tts/release/optional/chatterbox/optional-package-manifest-v2.json"
    ))
    .expect("historical authority should parse");
    validate_manifest_version(&manifest, "2").expect("historical authority should validate");
    assert_eq!(manifest.availability, "downloadable");
    let runtime = manifest
        .runtime_artifact
        .as_ref()
        .expect("published runtime identity should be frozen");
    assert_eq!(runtime.parts.len(), 3);
    assert_eq!(
        runtime
            .parts
            .iter()
            .map(|part| part.download_bytes)
            .sum::<u64>(),
        5_022_941_463
    );
    assert_eq!(manifest.model_artifacts.len(), 6);
    assert!(manifest.withholding_reason.is_none());
    let measurements = manifest
        .measurements
        .expect("ordinary measurements should be present");
    assert_eq!(measurements.cold_start_seconds, 83);
    assert_eq!(measurements.download_bytes, 8_231_893_387);
    assert_eq!(measurements.installed_bytes, 8_228_503_309);
    assert_eq!(measurements.temporary_bytes, 13_254_834_850);
    assert_eq!(measurements.minimum_free_bytes, 20_000_000_000);
}

#[test]
fn downloadable_manifest_rejects_non_https_and_incomplete_integrity_facts() {
    let mut manifest = downloadable_package_manifest();
    assert!(validate_manifest(&manifest).is_ok());

    manifest
        .runtime_artifact
        .as_mut()
        .expect("test artifact should exist")
        .parts[0]
        .url = "http://github.com/unsafe-runtime-part".to_owned();
    assert_eq!(
        validate_manifest(&manifest),
        Err(OptionalProfileError::Invalid)
    );

    let mut manifest = downloadable_package_manifest();
    manifest
        .measurements
        .as_mut()
        .expect("test measurements should exist")
        .minimum_free_bytes = 1_023;
    assert_eq!(
        validate_manifest(&manifest),
        Err(OptionalProfileError::Invalid)
    );
}

#[test]
fn downloadable_manifest_requires_exact_runtime_repository_release_and_part() {
    let mut manifest = downloadable_package_manifest();
    let original = manifest.runtime_artifact.as_ref().unwrap().parts[0]
        .url
        .clone();
    let replacements = [
        original.replace("/voxleaf/", "/other-repository/"),
        original.replace("/chatterbox-runtime-v9/", "/chatterbox-runtime-v7/"),
        original.replace(".part-001", ".part-002"),
        format!("{original}?asset=another"),
    ];
    for url in replacements {
        assert_ne!(url, original);
        manifest.runtime_artifact.as_mut().unwrap().parts[0].url = url;
        assert_eq!(
            validate_manifest(&manifest),
            Err(OptionalProfileError::Invalid)
        );
    }
}

#[test]
fn redirect_policy_rejects_source_substitution_and_non_https_targets() {
    assert!(redirect_host_allowed(
        DownloadSource::HuggingFace,
        &reqwest::Url::parse("https://us.aws.cdn.hf.co/object").expect("URL should parse"),
    ));
    assert!(redirect_host_allowed(
        DownloadSource::GithubRelease,
        &reqwest::Url::parse("https://release-assets.githubusercontent.com/object")
            .expect("URL should parse"),
    ));
    assert!(!redirect_host_allowed(
        DownloadSource::HuggingFace,
        &reqwest::Url::parse("https://example.invalid/substitution").expect("URL should parse"),
    ));
    assert!(!redirect_allowed(
        DownloadSource::HuggingFace,
        &reqwest::Url::parse("https://huggingface.co/third-redirect").expect("URL should parse"),
        3,
        2,
    ));
    assert!(!redirect_host_allowed(
        DownloadSource::GithubRelease,
        &reqwest::Url::parse("http://github.com/runtime").expect("URL should parse"),
    ));
}

#[test]
fn manifest_rejects_mutable_model_revision_and_unexpected_files() {
    let mut manifest = downloadable_package_manifest();
    manifest.model_artifacts[0].url =
        "https://huggingface.co/ResembleAI/chatterbox/resolve/main/t3_mtl23ls_v3.safetensors"
            .to_owned();
    assert_eq!(
        validate_manifest(&manifest),
        Err(OptionalProfileError::Invalid)
    );

    let mut manifest = downloadable_package_manifest();
    manifest
        .model_artifacts
        .push(manifest.model_artifacts[0].clone());
    assert_eq!(
        validate_manifest(&manifest),
        Err(OptionalProfileError::Invalid)
    );
}

#[test]
fn downloaded_file_validation_rejects_truncation_oversize_hash_and_cancellation() {
    let root = TestRoot::new();
    let path = root.0.join("artifact.bin");
    let mut artifact = DownloadArtifact {
        filename: "artifact.bin".to_owned(),
        url: "https://example.invalid/artifact.bin".to_owned(),
        sha256: encode_sha256(Sha256::digest(b"data")),
        download_bytes: 4,
    };
    fs::write(&path, b"data").expect("fixture should be written");
    assert!(verify_downloaded_artifact(&artifact, &path, &AtomicBool::new(false)).is_ok());

    fs::write(&path, b"dAta").expect("same-size substitution should be written");
    assert_eq!(
        verify_downloaded_artifact(&artifact, &path, &AtomicBool::new(false)),
        Err(OptionalProfileError::VerificationFailed)
    );
    fs::write(&path, b"dat").expect("truncated fixture should be written");
    assert_eq!(
        verify_downloaded_artifact(&artifact, &path, &AtomicBool::new(false)),
        Err(OptionalProfileError::VerificationFailed)
    );
    fs::write(&path, b"data!").expect("oversized fixture should be written");
    assert_eq!(
        verify_downloaded_artifact(&artifact, &path, &AtomicBool::new(false)),
        Err(OptionalProfileError::VerificationFailed)
    );
    fs::write(&path, b"data").expect("fixture should be restored");
    artifact.sha256 = "f".repeat(64);
    assert_eq!(
        verify_downloaded_artifact(&artifact, &path, &AtomicBool::new(false)),
        Err(OptionalProfileError::VerificationFailed)
    );
    artifact.sha256 = encode_sha256(Sha256::digest(b"data"));
    assert_eq!(
        verify_downloaded_artifact(&artifact, &path, &AtomicBool::new(true)),
        Err(OptionalProfileError::Cancelled)
    );
}

#[test]
fn runtime_reassembly_is_ordered_bounded_and_cancellable() {
    let root = TestRoot::new();
    fs::write(root.0.join("part-1"), b"abc").expect("first part should be written");
    fs::write(root.0.join("part-2"), b"def").expect("second part should be written");
    let artifact = RuntimeArtifact {
        archive_sha256: encode_sha256(Sha256::digest(b"abcdef")),
        installed_bytes: 1,
        parts: vec![
            DownloadArtifact {
                filename: "part-1".to_owned(),
                url: "https://github.com/part-1".to_owned(),
                sha256: encode_sha256(Sha256::digest(b"abc")),
                download_bytes: 3,
            },
            DownloadArtifact {
                filename: "part-2".to_owned(),
                url: "https://github.com/part-2".to_owned(),
                sha256: encode_sha256(Sha256::digest(b"def")),
                download_bytes: 3,
            },
        ],
        runtime_manifest_sha256: "0".repeat(64),
    };
    let joined = root.0.join("joined.zip");
    assert!(reassemble_runtime(&root.0, &artifact, 6, &joined, &AtomicBool::new(false),).is_ok());
    assert_eq!(
        fs::read(&joined).expect("joined file should be readable"),
        b"abcdef"
    );
    discard_verified_runtime_parts(&root.0).expect("verified parts should be discarded");
    assert!(!root.0.exists());

    let root = TestRoot::new();
    fs::write(root.0.join("part-1"), b"abc").expect("first part should be written");
    fs::write(root.0.join("part-2"), b"def").expect("second part should be written");
    let joined = root.0.join("joined.zip");
    assert_eq!(
        reassemble_runtime(&root.0, &artifact, 5, &joined, &AtomicBool::new(false),),
        Err(OptionalProfileError::VerificationFailed)
    );
    assert_eq!(
        reassemble_runtime(&root.0, &artifact, 6, &joined, &AtomicBool::new(true),),
        Err(OptionalProfileError::Cancelled)
    );
}

#[test]
fn promotion_replaces_only_the_versioned_package_after_complete_verification() {
    let root = TestRoot::new();
    let staging = root.0.join("staged-package");
    let authority = write_runtime(&staging);
    let previous = package_root(&root.0);
    fs::create_dir_all(&previous).expect("previous package should be created");
    fs::write(previous.join("stale.txt"), b"stale").expect("stale fixture should be written");

    promote(&root.0, &staging, &authority, None).expect("verified package should promote");

    assert!(!staging.exists());
    assert!(!previous.join("stale.txt").exists());
    assert!(previous.join("runtime/python.exe").is_file());
    assert!(!profile_root(&root.0).join(".previous").exists());
}

#[test]
fn installed_v9_runtime_verifies_after_transient_numba_cache_cleanup() {
    let root = TestRoot::new();
    let installed = package_root(&root.0);
    let authority = write_runtime(&installed);

    let transient_cache = installed.join("runtime/Lib/site-packages/librosa/core/__pycache__");
    fs::create_dir_all(&transient_cache).expect("transient cache should be created");
    fs::write(transient_cache.join("audio.nbc"), b"cache")
        .expect("transient data should be written");
    fs::write(transient_cache.join("audio.nbi"), b"cache")
        .expect("transient index should be written");

    prepare_installed_runtime(&root.0, &authority, None)
        .expect("installed package cache cleanup should succeed");
    assert!(installed.exists());

    assert!(
        !installed
            .join("runtime/Lib/site-packages/librosa/core/__pycache__/audio.nbc")
            .exists()
    );
    assert!(
        !installed
            .join("runtime/Lib/site-packages/librosa/core/__pycache__/audio.nbi")
            .exists()
    );
    assert!(verify_runtime(&installed, &authority).is_ok());
}

#[test]
fn authorized_hash_does_not_admit_invalid_runtime_identity_or_bytecode_cleanup() {
    for (field, invalid) in [
        ("schemaVersion", serde_json::json!(1)),
        ("packageId", serde_json::json!("voxleaf-chatterbox-invalid")),
        ("packageVersion", serde_json::json!("invalid")),
        ("profileId", serde_json::json!("invalid-profile")),
        ("serviceModule", serde_json::json!("invalid.module")),
        ("files", serde_json::json!([])),
    ] {
        let root = TestRoot::new();
        let mut authority = write_runtime(&root.0);
        assert!(verify_runtime(&root.0, &authority).is_ok());
        let path = root.0.join(RUNTIME_MANIFEST_NAME);
        let mut manifest: serde_json::Value =
            serde_json::from_slice(&fs::read(&path).expect("manifest should exist"))
                .expect("manifest should parse");
        manifest[field] = invalid;
        let bytes = serde_json::to_vec(&manifest).expect("manifest should serialize");
        fs::write(&path, &bytes).expect("invalid manifest should be written");
        authority
            .runtime_artifact
            .as_mut()
            .expect("runtime authority should exist")
            .runtime_manifest_sha256 = encode_sha256(Sha256::digest(&bytes));
        assert_eq!(
            verify_runtime(&root.0, &authority),
            Err(OptionalProfileError::VerificationFailed),
            "invalid {field} should fail full verification"
        );

        let cache = root.0.join("runtime/Lib/site-packages/example/__pycache__");
        fs::create_dir_all(&cache).expect("cache directory should be created");
        let bytecode = cache.join("module.cpython-312.pyc");
        fs::write(&bytecode, b"stale bytecode").expect("bytecode should be written");
        assert_eq!(
            remove_unmanifested_python_bytecode(&root.0, &authority, None),
            Err(OptionalProfileError::VerificationFailed),
            "invalid {field} should fail before bytecode cleanup"
        );
        assert_eq!(
            fs::read(&bytecode).expect("bytecode should remain"),
            b"stale bytecode".to_vec()
        );
    }
}

#[test]
fn installed_runtime_removes_only_unmanifested_python_cache_bytecode() {
    let root = TestRoot::new();
    let authority = write_runtime(&root.0);
    let python_cache = root.0.join("runtime/Lib/site-packages/example/__pycache__");
    fs::create_dir_all(&python_cache).expect("Python cache directory should be created");
    let stale_bytecode = python_cache.join("module.cpython-312.pyc");
    let unexpected_cache_file = python_cache.join("keep.txt");
    let bytecode_outside_cache = root.0.join("runtime/Lib/site-packages/example/module.pyc");
    fs::write(&stale_bytecode, b"stale bytecode").expect("bytecode fixture should be written");
    fs::write(&unexpected_cache_file, b"unexpected")
        .expect("unexpected cache fixture should be written");
    fs::write(&bytecode_outside_cache, b"unexpected")
        .expect("outside-cache fixture should be written");

    remove_unmanifested_python_bytecode(&root.0, &authority, None)
        .expect("safe bytecode cleanup should succeed");

    assert!(!stale_bytecode.exists());
    assert!(unexpected_cache_file.exists());
    assert!(bytecode_outside_cache.exists());
    assert_eq!(
        verify_runtime(&root.0, &authority),
        Err(OptionalProfileError::VerificationFailed)
    );
}

#[test]
fn installed_runtime_verifies_after_safe_python_bytecode_cleanup() {
    let root = TestRoot::new();
    let authority = write_runtime(&root.0);
    let python_cache = root.0.join("runtime/Lib/site-packages/example/__pycache__");
    fs::create_dir_all(&python_cache).expect("Python cache directory should be created");
    fs::write(
        python_cache.join("module.cpython-312.pyc"),
        b"stale bytecode",
    )
    .expect("bytecode fixture should be written");

    remove_unmanifested_python_bytecode(&root.0, &authority, None)
        .expect("safe bytecode cleanup should succeed");

    assert!(verify_runtime(&root.0, &authority).is_ok());
}

#[test]
fn transient_numba_cache_path_must_be_a_contained_directory() {
    let root = TestRoot::new();
    let cache = root
        .0
        .join("runtime/Lib/site-packages/librosa/core/__pycache__");
    fs::create_dir_all(cache.parent().expect("cache parent should exist"))
        .expect("cache parent should be created");
    fs::write(&cache, b"not a directory").expect("cache fixture should be written");

    assert_eq!(
        remove_transient_numba_cache_files(&root.0, None),
        Err(OptionalProfileError::VerificationFailed)
    );
}

#[cfg(unix)]
#[test]
fn transient_numba_cache_rejects_a_symlink_outside_the_package() {
    use std::os::unix::fs::symlink;

    let root = TestRoot::new();
    let outside = TestRoot::new();
    fs::write(outside.0.join("audio.nbc"), b"outside")
        .expect("outside cache fixture should be written");
    let cache = root
        .0
        .join("runtime/Lib/site-packages/librosa/core/__pycache__");
    fs::create_dir_all(cache.parent().expect("cache parent should exist"))
        .expect("cache parent should be created");
    symlink(&outside.0, &cache).expect("cache symlink should be created");

    assert_eq!(
        remove_transient_numba_cache_files(&root.0, None),
        Err(OptionalProfileError::VerificationFailed)
    );
    assert!(outside.0.join("audio.nbc").exists());
}

#[cfg(unix)]
#[test]
fn installed_package_root_rejects_a_symlink_outside_the_managed_root() {
    use std::os::unix::fs::symlink;

    let managed = TestRoot::new();
    let outside = TestRoot::new();
    let authority = write_runtime(&outside.0);
    let package = package_root(&managed.0);
    fs::create_dir_all(package.parent().expect("package parent should exist"))
        .expect("package parent should be created");
    symlink(&outside.0, &package).expect("package symlink should be created");

    assert_eq!(
        prepare_installed_runtime(&managed.0, &authority, None),
        Err(OptionalProfileError::VerificationFailed)
    );
    assert!(outside.0.join("runtime/python.exe").exists());
    for relative in [
        "cb/2",
        "cb/3",
        "cb/5",
        "profiles/chatterbox-multilingual-v3-cuda-bf16-default-v4/2",
    ] {
        let managed = TestRoot::new();
        let retained = managed.0.join(relative);
        fs::create_dir_all(retained.parent().unwrap()).unwrap();
        symlink(&outside.0, &retained).unwrap();
        assert_eq!(
            OptionalChatterboxManager::default().remove_at(&managed.0),
            Err(OptionalProfileError::VerificationFailed)
        );
        assert!(outside.0.join("runtime/python.exe").exists());
    }
}

#[test]
fn removal_rejects_an_active_download_without_touching_staging() {
    let root = TestRoot::new();
    let staging = staging_root(&root.0).join("operation");
    fs::create_dir_all(&staging).expect("staging fixture should be created");
    fs::write(staging.join("partial.bin"), b"partial").expect("staging fixture should be written");
    let retained = retained_package_root(&root.0);
    let retained_v3 = retained_v3_package_root(&root.0);
    let retained_v5 = retained_v5_package_root(&root.0);
    let retained_v6 = retained_v6_package_root(&root.0);
    let retained_v7 = retained_v7_package_root(&root.0);
    let legacy = legacy_package_root(&root.0);
    for directory in [
        &retained,
        &retained_v3,
        &retained_v5,
        &retained_v6,
        &retained_v7,
        &legacy,
    ] {
        fs::create_dir_all(directory).unwrap();
        fs::write(directory.join("keep.bin"), b"historical").unwrap();
    }
    let manager = OptionalChatterboxManager::default();
    manager.set_operation(
        OptionalProfileState::Downloading,
        1,
        None,
        Some(Arc::new(AtomicBool::new(false))),
    );

    assert_eq!(manager.remove_at(&root.0), Err(OptionalProfileError::Busy));
    assert!(staging.join("partial.bin").exists());
    for directory in [
        &retained,
        &retained_v3,
        &retained_v5,
        &retained_v6,
        &retained_v7,
        &legacy,
    ] {
        assert_eq!(fs::read(directory.join("keep.bin")).unwrap(), b"historical");
    }
}

#[test]
fn concurrent_installed_runtime_checks_are_serialized() {
    invalidate_verified_runtime_receipt();
    let root = TestRoot::new();
    let package = package_root(&root.0);
    fs::create_dir_all(&package).expect("package root should be created");
    let authority = write_runtime(&package);
    let python_cache = package.join("runtime/Lib/site-packages/example/__pycache__");
    fs::create_dir_all(&python_cache).expect("Python cache directory should be created");
    fs::write(
        python_cache.join("module.cpython-312.pyc"),
        b"stale bytecode",
    )
    .expect("bytecode fixture should be written");
    let barrier = Arc::new(Barrier::new(3));
    let mut workers = Vec::new();
    for _ in 0..2 {
        let worker_root = root.0.clone();
        let worker_authority = authority.clone();
        let worker_barrier = Arc::clone(&barrier);
        workers.push(thread::spawn(move || {
            worker_barrier.wait();
            prepare_and_verify_installed_runtime(&worker_root, &worker_authority, None)
        }));
    }
    barrier.wait();
    for worker in workers {
        assert!(
            worker
                .join()
                .expect("runtime-check worker should not panic")
                .is_ok()
        );
    }
    assert!(!python_cache.join("module.cpython-312.pyc").exists());
    assert!(verify_runtime(&package, &authority).is_ok());
    invalidate_verified_runtime_receipt();
}

#[test]
fn verified_runtime_receipt_rechecks_tree_and_authority_changes() {
    invalidate_verified_runtime_receipt();
    let root = TestRoot::new();
    let authority = write_runtime(&root.0);
    let first = verify_runtime_cached(&root.0, &authority, None)
        .expect("first verification should create a receipt");
    assert_eq!(
        verify_runtime_cached(&root.0, &authority, None),
        Ok(first.clone())
    );

    fs::write(root.0.join("unexpected.txt"), b"unexpected")
        .expect("unexpected fixture should be written");
    assert_eq!(
        verify_runtime_cached(&root.0, &authority, None),
        Err(OptionalProfileError::VerificationFailed)
    );
    fs::remove_file(root.0.join("unexpected.txt")).expect("unexpected fixture should be removed");

    let mut changed_authority = authority.clone();
    changed_authority.model_artifacts[0].sha256 = "f".repeat(64);
    assert_eq!(
        verify_runtime_cached(&root.0, &changed_authority, None),
        Err(OptionalProfileError::VerificationFailed)
    );

    fs::write(root.0.join("runtime/python.exe"), b"changed-python")
        .expect("runtime mutation should be written");
    assert_eq!(
        verify_runtime_cached(&root.0, &authority, None),
        Err(OptionalProfileError::VerificationFailed)
    );
    invalidate_verified_runtime_receipt();
}

#[test]
fn runtime_discovery_rejects_mutated_stale_and_traversal_payloads() {
    let root = TestRoot::new();
    let authority = write_runtime(&root.0);
    assert!(verify_runtime(&root.0, &authority).is_ok());

    fs::write(root.0.join("models/model.safetensors"), b"changed")
        .expect("mutation should succeed");
    assert_eq!(
        verify_runtime(&root.0, &authority),
        Err(OptionalProfileError::VerificationFailed)
    );

    assert_eq!(
        safe_relative_path("../runtime/python.exe"),
        Err(OptionalProfileError::Invalid)
    );
    assert_eq!(
        safe_relative_path("C:/runtime/python.exe"),
        Err(OptionalProfileError::Invalid)
    );
}

#[test]
fn safe_extraction_rejects_archive_entries_outside_the_exact_package_root() {
    for name in [
        "../outside.txt".to_owned(),
        "other-package/outside.txt".to_owned(),
        format!("{PACKAGE_ID}/../outside.txt"),
        format!("{PACKAGE_ID}//outside.txt"),
        format!("{PACKAGE_ID}/C:/outside.txt"),
        format!("{PACKAGE_ID}/runtime\\outside.txt"),
        format!("{PACKAGE_ID}\0/runtime/outside.txt"),
    ] {
        let root = TestRoot::new();
        let archive_path = root.0.join("unsafe.zip");
        {
            let file = File::create(&archive_path).expect("archive should be created");
            let mut archive = zip::ZipWriter::new(file);
            archive
                .start_file(name, zip::write::SimpleFileOptions::default())
                .expect("unsafe entry fixture should be added");
            archive
                .write_all(b"outside")
                .expect("fixture should be written");
            archive.finish().expect("archive should finish");
        }
        assert!(matches!(
            extract_archive(
                &archive_path,
                &root.0.join("extract"),
                1024,
                &AtomicBool::new(false),
            ),
            Err(OptionalProfileError::VerificationFailed | OptionalProfileError::Invalid)
        ));
        assert!(!root.0.join("outside.txt").exists());
        assert!(!root.0.join("extract").exists());
    }
}

#[test]
fn extraction_accepts_stored_and_deflated_files_only_within_the_total_limit() {
    for method in [
        zip::CompressionMethod::Stored,
        zip::CompressionMethod::Deflated,
    ] {
        let root = TestRoot::new();
        let archive_path = root.0.join("package.zip");
        let mut archive = zip::ZipWriter::new(File::create(&archive_path).unwrap());
        for (name, bytes) in [
            ("runtime/python.exe", b"payload".as_slice()),
            ("runtime/data", b"abc".as_slice()),
        ] {
            archive
                .start_file(
                    format!("{PACKAGE_ID}/{name}"),
                    zip::write::SimpleFileOptions::default().compression_method(method),
                )
                .unwrap();
            archive.write_all(bytes).unwrap();
        }
        archive.finish().unwrap();

        let exact = root.0.join("exact");
        assert_eq!(
            extract_archive(&archive_path, &exact, 10, &AtomicBool::new(false)),
            Ok(())
        );
        assert_eq!(
            fs::read(exact.join("runtime/python.exe")).unwrap(),
            b"payload"
        );
        assert_eq!(fs::read(exact.join("runtime/data")).unwrap(), b"abc");

        let limited = root.0.join("limited");
        assert_eq!(
            extract_archive(&archive_path, &limited, 9, &AtomicBool::new(false)),
            Err(OptionalProfileError::VerificationFailed)
        );
        assert!(!limited.join("runtime/data").exists());
    }
}

#[test]
fn extraction_rejects_symbolic_link_entries_without_creating_the_target() {
    let root = TestRoot::new();
    let archive_path = root.0.join("link.zip");
    let mut archive = zip::ZipWriter::new(File::create(&archive_path).unwrap());
    archive
        .add_symlink(
            format!("{PACKAGE_ID}/runtime/link"),
            "../../outside.txt",
            zip::write::SimpleFileOptions::default(),
        )
        .unwrap();
    archive.finish().unwrap();
    let target = root.0.join("extract");
    assert_eq!(
        extract_archive(&archive_path, &target, 1024, &AtomicBool::new(false)),
        Err(OptionalProfileError::VerificationFailed)
    );
    assert!(!target.exists());
    assert!(!root.0.join("outside.txt").exists());
}

#[test]
fn extraction_rejects_corrupt_entry_bytes_and_truncated_archives() {
    let root = TestRoot::new();
    let archive_path = root.0.join("package.zip");
    let mut archive = zip::ZipWriter::new(File::create(&archive_path).unwrap());
    archive
        .start_file(
            format!("{PACKAGE_ID}/runtime/data"),
            zip::write::SimpleFileOptions::default()
                .compression_method(zip::CompressionMethod::Stored),
        )
        .unwrap();
    archive.write_all(b"payload").unwrap();
    archive.finish().unwrap();
    let data_start = {
        let mut archive = ZipArchive::new(File::open(&archive_path).unwrap()).unwrap();
        archive.by_index(0).unwrap().data_start().unwrap() as usize
    };
    let original = fs::read(&archive_path).unwrap();
    let mut corrupt = original.clone();
    corrupt[data_start] ^= 1;
    fs::write(&archive_path, corrupt).unwrap();
    assert_eq!(
        extract_archive(
            &archive_path,
            &root.0.join("corrupt"),
            7,
            &AtomicBool::new(false)
        ),
        Err(OptionalProfileError::VerificationFailed)
    );

    fs::write(&archive_path, &original[..original.len() - 10]).unwrap();
    assert_eq!(
        extract_archive(
            &archive_path,
            &root.0.join("truncated"),
            7,
            &AtomicBool::new(false)
        ),
        Err(OptionalProfileError::VerificationFailed)
    );
}

#[test]
fn extraction_observes_cancellation_before_any_payload_is_installed() {
    let root = TestRoot::new();
    let archive_path = root.0.join("package.zip");
    {
        let file = File::create(&archive_path).expect("archive should be created");
        let mut archive = zip::ZipWriter::new(file);
        archive
            .start_file(
                format!("{PACKAGE_ID}/runtime/python.exe"),
                zip::write::SimpleFileOptions::default(),
            )
            .expect("fixture should be added");
        archive
            .write_all(b"payload")
            .expect("fixture should be written");
        archive.finish().expect("archive should finish");
    }
    assert_eq!(
        extract_archive(
            &archive_path,
            &root.0.join("extract"),
            1024,
            &AtomicBool::new(true),
        ),
        Err(OptionalProfileError::Cancelled)
    );
    assert!(!root.0.join("extract/runtime/python.exe").exists());
}

#[test]
fn hashes_optional_payloads_without_a_large_stack_allocation() {
    let root = TestRoot::new();
    let path = root.0.join("payload.bin");
    fs::write(&path, vec![7_u8; 2 * 1024 * 1024]).expect("fixture should be written");
    // Independent SHA-256 reference for two MiB of byte 0x07.
    let expected = "c406296b30d433e27c08e2989ad557c7e9ae7825d1bea14c42aa4ef53c9e8a9d";
    let actual = std::thread::Builder::new()
        .stack_size(256 * 1024)
        .spawn(move || sha256_file(&path, None))
        .expect("bounded-stack worker should start")
        .join()
        .expect("bounded-stack hashing should not overflow")
        .expect("fixture should hash");
    assert_eq!(actual, expected);
}

#[test]
fn rcf13_ordinary_snapshot_preserves_incomplete_prior_operation_until_explicit_removal() {
    let root = TestRoot::new();
    let stale_staging = staging_root(&root.0).join("operation/package.zip");
    fs::create_dir_all(stale_staging.parent().expect("parent should exist"))
        .expect("staging fixture should be created");
    fs::write(&stale_staging, b"incomplete").expect("staging fixture should be written");
    let manager = OptionalChatterboxManager::default();
    let before = manager
        .snapshot_at(&root.0)
        .expect("snapshot should succeed");
    assert_eq!(before.state, OptionalProfileState::Failed);
    assert!(stale_staging.exists());
    assert!(!profile_root(&root.0).exists());
    manager.remove_at(&root.0).unwrap();
    assert!(!stale_staging.exists());
}

#[test]
fn native_host_gate_rejects_before_confirmation_staging_or_network_work() {
    let _host = crate::host_profile_detection::synthetic_host(|| false);
    let root = TestRoot::new();
    let manager = OptionalChatterboxManager::default();
    let manifest = exact_manifest().expect("checked in manifest should be valid");

    assert_eq!(
        select_profile_at(
            &manager,
            &root.0,
            &manifest,
            host_is_admitted(&manifest).unwrap()
        ),
        Err(OptionalProfileError::IncompatibleHost)
    );
    assert_eq!(
        download_at_if_host_admitted(
            &manager,
            &root.0,
            &manifest,
            &manager.current_confirmation_id(),
            || Ok(false)
        ),
        Err(OptionalProfileError::Cancelled)
    );

    assert!(manager.operation_snapshot(&manifest).is_none());
    assert!(!staging_root(&root.0).exists());
    assert!(!profile_root(&root.0).exists());
}

#[test]
fn ordinary_selection_requires_confirmation_without_creating_staging() {
    let root = TestRoot::new();
    let manager = OptionalChatterboxManager::default();
    let manifest = exact_manifest().expect("checked in manifest should be valid");
    let before = manager
        .snapshot_at(&root.0)
        .expect("snapshot should succeed");
    assert_eq!(before.state, OptionalProfileState::Absent);
    let selected = select_profile_at(&manager, &root.0, &manifest, true)
        .expect("selection should reach consent");
    assert_eq!(selected.state, OptionalProfileState::Confirming);
    assert!(
        serde_json::to_value(&selected)
            .unwrap()
            .get("removalSupported")
            .is_none()
    );
    assert_eq!(selected.download_bytes, Some(8_240_887_439));
    assert_eq!(selected.minimum_free_bytes, Some(20_000_000_000));
    assert!(!staging_root(&root.0).exists());
    assert!(!profile_root(&root.0).exists());
}
#[test]
fn successor_authority_has_exact_new_identity_and_no_legacy_correction() {
    assert_eq!(PACKAGE_VERSION, "9");
    let retained_v7 = serde_json::from_slice::<OptionalPackageManifest>(include_bytes!(
        "../../../../../services/tts/release/optional/chatterbox/optional-package-manifest-v7.json"
    ))
    .unwrap();
    assert_eq!(
        validate_manifest(&retained_v7),
        Err(OptionalProfileError::Invalid)
    );
    let retained_v6 = serde_json::from_slice::<OptionalPackageManifest>(include_bytes!(
        "../../../../../services/tts/release/optional/chatterbox/optional-package-manifest-v6.json"
    ))
    .unwrap();
    assert_eq!(
        validate_manifest(&retained_v6),
        Err(OptionalProfileError::Invalid)
    );
    let retained_v5 = serde_json::from_slice::<OptionalPackageManifest>(include_bytes!(
        "../../../../../services/tts/release/optional/chatterbox/optional-package-manifest-v5.json"
    ))
    .unwrap();
    assert_eq!(
        validate_manifest(&retained_v5),
        Err(OptionalProfileError::Invalid)
    );
    let manifest = exact_manifest().expect("v9 authority valid");
    assert_eq!(manifest.identity.package_version, "9");
    assert_eq!(manifest.layout.installed, "cb/9");
    assert!(manifest.runtime_correction.is_none());
    let runtime = manifest.runtime_artifact.as_ref().unwrap();
    assert_eq!(
        runtime
            .parts
            .iter()
            .map(|part| part.download_bytes)
            .sum::<u64>(),
        5_031_935_515
    );
    assert_eq!(runtime.installed_bytes, 5_028_364_731);
    let measurements = manifest.measurements.as_ref().unwrap();
    assert_eq!(measurements.download_bytes, 8_240_887_439);
    assert_eq!(measurements.installed_bytes, 8_237_316_655);
    assert_eq!(measurements.temporary_bytes, 13_272_822_954);
    let mut changed = manifest.clone();
    changed.runtime_correction = serde_json::from_slice::<OptionalPackageManifest>(include_bytes!(
        "../../../../../services/tts/release/optional/chatterbox/optional-package-manifest-v2.json"
    ))
    .unwrap()
    .runtime_correction;
    assert_eq!(
        validate_manifest(&changed),
        Err(OptionalProfileError::Invalid)
    );
    assert_eq!(
        installed_contract(&manifest),
        (TtsChildProtocol::V1, "voxleaf_tts.chatterbox_service")
    );
    changed = manifest.clone();
    changed.provenance = retained_v7.provenance;
    assert_eq!(
        validate_manifest(&changed),
        Err(OptionalProfileError::Invalid)
    );
    changed = manifest.clone();
    changed.layout = retained_v7.layout;
    assert_eq!(
        validate_manifest(&changed),
        Err(OptionalProfileError::Invalid)
    );
    changed = manifest.clone();
    changed.runtime.dependency_lock.sha256 = retained_v7.runtime.dependency_lock.sha256;
    assert_eq!(
        validate_manifest(&changed),
        Err(OptionalProfileError::Invalid)
    );
    for version in ["2", "3", "4", "5", "6", "7", "8"] {
        changed = manifest.clone();
        changed.identity.package_version = version.to_owned();
        assert_eq!(
            validate_manifest(&changed),
            Err(OptionalProfileError::Invalid)
        );
    }
}

#[test]
fn v9_rejects_a_v2_entry_point_even_with_a_matching_manifest_hash() {
    let root = TestRoot::new();
    let package = package_root(&root.0);
    let mut manifest = write_runtime(&package);
    let path = package.join(RUNTIME_MANIFEST_NAME);
    let mut runtime: serde_json::Value = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
    runtime["serviceModule"] = serde_json::json!("voxleaf_tts.chatterbox_service_v2");
    let bytes = serde_json::to_vec(&runtime).unwrap();
    fs::write(&path, &bytes).unwrap();
    manifest
        .runtime_artifact
        .as_mut()
        .unwrap()
        .runtime_manifest_sha256 = encode_sha256(Sha256::digest(&bytes));
    let installed: InstalledRuntimeManifest = serde_json::from_slice(&bytes).unwrap();
    assert_eq!(
        validate_installed_runtime_identity(&installed, &manifest),
        Err(OptionalProfileError::VerificationFailed)
    );
    assert_eq!(
        verify_runtime(&package, &manifest),
        Err(OptionalProfileError::VerificationFailed)
    );
}

#[test]
fn retained_v2_v3_v5_v6_and_v7_are_cleanup_only_and_survive_observation_and_cancellation() {
    for roots in [
        vec!["cb/2"],
        vec!["cb/3"],
        vec!["cb/5"],
        vec!["cb/6"],
        vec!["cb/7"],
        vec!["profiles/chatterbox-multilingual-v3-cuda-bf16-default-v4/2"],
        vec![
            "cb/2",
            "cb/3",
            "cb/5",
            "cb/6",
            "cb/7",
            "profiles/chatterbox-multilingual-v3-cuda-bf16-default-v4/2",
        ],
    ] {
        for withheld in [false, true] {
            let root = TestRoot::new();
            for relative in &roots {
                let directory = root.0.join(relative);
                fs::create_dir_all(&directory).unwrap();
                fs::write(directory.join("keep.bin"), b"historical").unwrap();
            }
            let unrelated = root.0.join("cb/other-version");
            let unrelated_profile = root.0.join("profiles/unrelated/2");
            for directory in [&unrelated, &unrelated_profile] {
                fs::create_dir_all(directory).unwrap();
                fs::write(directory.join("keep.bin"), b"unrelated").unwrap();
            }
            let manager = OptionalChatterboxManager::default();
            let mut authority = exact_manifest().unwrap();
            if withheld {
                authority.availability = "withheld".to_owned();
            }
            let snapshot = manager.snapshot_with_manifest(&root.0, &authority).unwrap();
            assert_eq!(snapshot.state, OptionalProfileState::Failed);
            assert_eq!(snapshot.failure, Some("tts-optional-profile-unavailable"));
            assert_eq!(snapshot.installed_bytes, None);
            manager.select_at(&root.0).unwrap();
            manager.cancel_at(&root.0).unwrap();
            for relative in &roots {
                assert_eq!(
                    fs::read(root.0.join(relative).join("keep.bin")).unwrap(),
                    b"historical"
                );
            }
            assert!(!package_root(&root.0).exists());
            assert_eq!(
                prepare_and_verify_installed_runtime(&root.0, &authority, None),
                Err(OptionalProfileError::VerificationFailed)
            );
            manager.remove_with_manifest(&root.0, &authority).unwrap();
            for relative in &roots {
                assert!(!root.0.join(relative).exists());
            }
            for directory in [&unrelated, &unrelated_profile] {
                assert_eq!(fs::read(directory.join("keep.bin")).unwrap(), b"unrelated");
            }
        }
    }
}

#[cfg(any(windows, unix))]
#[test]
fn saf02_vca02_owned_dangling_links_cannot_be_reported_as_removed() {
    for version in ["5", "6", "7", "9", "3", "2", "legacy", "cache", "staging"] {
        let root = TestRoot::new();
        let outside = TestRoot::new();
        let target = outside.0.join("removed-target");
        fs::create_dir(&target).unwrap();
        fs::write(outside.0.join("keep.bin"), b"outside").unwrap();
        let retained = match version {
            "legacy" => legacy_package_root(&root.0),
            "staging" => staging_root(&root.0),
            _ => profile_root(&root.0).join(version),
        };
        fs::create_dir_all(retained.parent().unwrap()).unwrap();
        #[cfg(unix)]
        std::os::unix::fs::symlink(&target, &retained).unwrap();
        #[cfg(windows)]
        {
            let status = std::process::Command::new("powershell.exe")
                .args(["-NoProfile", "-NonInteractive", "-Command", "New-Item -ItemType Junction -Path $env:VOXLEAF_TEST_LINK -Target $env:VOXLEAF_TEST_TARGET -ErrorAction Stop | Out-Null"])
                .env("VOXLEAF_TEST_LINK", &retained)
                .env("VOXLEAF_TEST_TARGET", &target)
                .status().unwrap();
            assert!(status.success());
        }
        fs::remove_dir(&target).unwrap();
        assert!(!retained.exists());
        let manager = OptionalChatterboxManager::default();
        let discovered = manager.snapshot_at(&root.0);
        let result = manager.remove_at(&root.0);
        let state = manager.snapshot_at(&root.0).unwrap().state;
        let link_remains = fs::symlink_metadata(&retained).is_ok();
        // Remove only the synthetic link before assertions and temporary-root teardown.
        #[cfg(windows)]
        fs::remove_dir(&retained).unwrap();
        #[cfg(unix)]
        fs::remove_file(&retained).unwrap();
        if version != "staging" {
            assert_eq!(
                discovered.unwrap().state,
                OptionalProfileState::Failed,
                "{version}"
            );
        }
        assert_eq!(result, Err(OptionalProfileError::VerificationFailed));
        assert_eq!(state, OptionalProfileState::Failed);
        assert!(link_remains);
        assert_eq!(fs::read(outside.0.join("keep.bin")).unwrap(), b"outside");
        assert_eq!(
            manager.remove_at(&root.0).unwrap().state,
            OptionalProfileState::Absent
        );
        fs::create_dir_all(&retained).unwrap();
        fs::write(retained.join("synthetic.bin"), b"owned").unwrap();
        assert_eq!(
            manager.remove_at(&root.0).unwrap().state,
            OptionalProfileState::Absent
        );
        assert!(!retained.exists());
    }
}

thread_local! {
    static VCA_DENIED_METADATA: std::cell::RefCell<Option<PathBuf>> = const { std::cell::RefCell::new(None) };
}

pub(super) fn owned_path_metadata(path: &Path) -> std::io::Result<fs::Metadata> {
    if VCA_DENIED_METADATA.with(|slot| slot.borrow().as_deref() == Some(path)) {
        Err(std::io::Error::from(std::io::ErrorKind::PermissionDenied))
    } else {
        fs::symlink_metadata(path)
    }
}

#[test]
fn vca02_denied_metadata_is_not_successful_removal() {
    let root = TestRoot::new();
    let package = package_root(&root.0);
    VCA_DENIED_METADATA.with(|slot| *slot.borrow_mut() = Some(package.clone()));
    let discovered = OptionalChatterboxManager::default()
        .snapshot_at(&root.0)
        .unwrap()
        .state;
    let removed = remove_contained_directory(&root.0, &package);
    VCA_DENIED_METADATA.with(|slot| *slot.borrow_mut() = None);
    assert_eq!(discovered, OptionalProfileState::Failed);
    assert_eq!(removed, Err(OptionalProfileError::VerificationFailed));
    assert_eq!(remove_contained_directory(&root.0, &package), Ok(()));
}

#[test]
fn valid_v9_wins_over_retained_versions_and_withheld_removal_cleans_only_owned_roots() {
    let root = TestRoot::new();
    let active = package_root(&root.0);
    let authority = write_runtime(&active);
    let retained = retained_package_root(&root.0);
    let retained_v3 = retained_v3_package_root(&root.0);
    let retained_v5 = retained_v5_package_root(&root.0);
    let retained_v6 = retained_v6_package_root(&root.0);
    let retained_v7 = retained_v7_package_root(&root.0);
    for directory in [
        &retained,
        &retained_v3,
        &retained_v5,
        &retained_v6,
        &retained_v7,
    ] {
        fs::create_dir_all(directory).unwrap();
        fs::write(directory.join("keep.bin"), b"retained").unwrap();
    }
    let manager = OptionalChatterboxManager::default();
    assert_eq!(
        manager
            .snapshot_with_manifest(&root.0, &authority)
            .unwrap()
            .state,
        OptionalProfileState::Installed
    );
    assert_eq!(fs::read(retained.join("keep.bin")).unwrap(), b"retained");
    assert_eq!(fs::read(retained_v3.join("keep.bin")).unwrap(), b"retained");
    assert_eq!(fs::read(retained_v5.join("keep.bin")).unwrap(), b"retained");
    assert_eq!(fs::read(retained_v6.join("keep.bin")).unwrap(), b"retained");
    assert_eq!(fs::read(retained_v7.join("keep.bin")).unwrap(), b"retained");
    let mut withheld = authority;
    withheld.availability = "withheld".to_owned();
    let unavailable = manager.snapshot_with_manifest(&root.0, &withheld).unwrap();
    assert_eq!(unavailable.state, OptionalProfileState::Failed);
    assert_eq!(
        unavailable.failure,
        Some("tts-optional-profile-unavailable")
    );
    assert_eq!(unavailable.installed_bytes, None);
    assert_eq!(
        manager
            .remove_with_manifest(&root.0, &withheld)
            .unwrap()
            .state,
        OptionalProfileState::Withheld
    );
    assert!(!active.exists());
    assert!(!retained.exists());
    assert!(!retained_v3.exists());
    assert!(!retained_v5.exists());
    assert!(!retained_v6.exists());
    assert!(!retained_v7.exists());
}
