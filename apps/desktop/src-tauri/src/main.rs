#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::Arc;
#[cfg(windows)]
use std::{path::PathBuf, sync::OnceLock};
use tauri::Manager;
use tts_service_supervisor::TtsServiceSupervisor;

mod diagnostics;
#[cfg(test)]
mod hardware_profile_authority;
mod host_profile_detection;
#[cfg(windows)]
mod library_epub;
mod sha256_hex;
mod tts_protocol_contract;
mod tts_protocol_probe;
mod tts_release_core;
mod tts_service_fake_child;
mod tts_service_protocol;
mod tts_service_supervisor;

#[cfg(windows)]
static APPLICATION_DATA_ROOT: OnceLock<PathBuf> = OnceLock::new();
fn main() {
    diagnostics::cli::dispatch_if_requested();

    let application = tauri::Builder::default()
        .manage(Arc::new(TtsServiceSupervisor::default()))
        .setup(|_app| {
            #[cfg(windows)]
            if let Ok(root) = _app.path().app_local_data_dir() {
                let _ = APPLICATION_DATA_ROOT.set(root);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            host_profile_detection::detect_host_profile_compatibility,
            #[cfg(windows)]
            library_epub::choose_library_epub,
            #[cfg(windows)]
            library_epub::read_library_epub,
            #[cfg(windows)]
            library_epub::cancel_library_epub_read,
            tts_protocol_probe::run_tts_protocol_probe,
            tts_service_supervisor::release_locked_runtime_enabled,
            tts_service_supervisor::reserve_tts_profile_check,
            tts_service_supervisor::tts_profile_configuration_available,
            tts_service_supervisor::cancel_tts_profile_check,
            tts_service_supervisor::start_tts_service,
            tts_service_supervisor::tts_service_lifecycle_observation,
            tts_service_supervisor::prepare_tts_service,
            tts_service_supervisor::health_tts_service,
            tts_service_supervisor::synthesize_tts_segment,
            tts_service_supervisor::cancel_tts_generation,
            tts_service_supervisor::shutdown_tts_service,
        ])
        .build(tauri::generate_context!())
        .expect("failed to build the VoxLeaf desktop shell");
    application.run(|handle, event| {
        if matches!(event, tauri::RunEvent::Exit)
            && let Err(error) = handle
                .state::<Arc<TtsServiceSupervisor>>()
                .stop_for_application_exit()
        {
            eprintln!("Native speech cleanup incomplete ({})", error.code());
        }
    });
}
