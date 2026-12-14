#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::{Path, PathBuf};
use std::sync::{Arc, OnceLock};

use tauri::{Manager, State};
use tts_optional_chatterbox::{
    OptionalChatterboxManager, OptionalProfileError, OptionalProfileSnapshot,
};
use tts_service_supervisor::TtsServiceSupervisor;

mod diagnostics;
#[cfg(test)]
mod hardware_profile_authority;
mod host_profile_detection;
mod sha256_hex;
mod tts_optional_chatterbox;
mod tts_protocol_contract;
mod tts_protocol_probe;
mod tts_release_core;
mod tts_service_fake_child;
mod tts_service_handoff;
mod tts_service_protocol;
mod tts_service_supervisor;

static APPLICATION_DATA_ROOT: OnceLock<PathBuf> = OnceLock::new();

fn remove_optional_chatterbox_at(
    root: &Path,
    manager: &OptionalChatterboxManager,
    supervisor: &TtsServiceSupervisor,
) -> Result<OptionalProfileSnapshot, OptionalProfileError> {
    // Renderer cleanup comes first. Native removal still requires verified
    // child termination and must exclude starts until the package is gone.
    manager.remove_after_service_stop(root, || supervisor.stop_for_optional_removal())
}

#[tauri::command]
async fn remove_optional_chatterbox(
    manager: State<'_, Arc<OptionalChatterboxManager>>,
    supervisor: State<'_, Arc<TtsServiceSupervisor>>,
    profile_id: String,
) -> Result<OptionalProfileSnapshot, &'static str> {
    if cfg!(feature = "local-chatterbox-v8-candidate") {
        return Err(OptionalProfileError::Unavailable.code());
    }
    if profile_id != tts_optional_chatterbox::PROFILE_ID {
        return Err(OptionalProfileError::Invalid.code());
    }
    let manager = Arc::clone(manager.inner());
    let supervisor = Arc::clone(supervisor.inner());
    tauri::async_runtime::spawn_blocking(move || {
        let root = OptionalChatterboxManager::profile_root_for()?;
        remove_optional_chatterbox_at(root, &manager, &supervisor)
    })
    .await
    .map_err(|_| OptionalProfileError::Unavailable.code())?
    .map_err(OptionalProfileError::code)
}

fn main() {
    diagnostics::cli::dispatch_if_requested();

    let application = tauri::Builder::default()
        .manage(Arc::new(TtsServiceSupervisor::default()))
        .manage(Arc::new(OptionalChatterboxManager::default()))
        .setup(|app| {
            const ROOT_ERROR: &str = "failed to configure optional-profile data root";
            let root = tts_optional_chatterbox::prepare_application_data_root(app.handle())
                .map_err(|_| ROOT_ERROR)?;
            APPLICATION_DATA_ROOT.set(root).map_err(|_| ROOT_ERROR)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            host_profile_detection::detect_host_profile_compatibility,
            tts_protocol_probe::run_tts_protocol_probe,
            tts_service_supervisor::exact_tts_demo_available,
            tts_service_supervisor::release_locked_runtime_enabled,
            tts_service_supervisor::reserve_tts_profile_check,
            tts_service_supervisor::tts_profile_configuration_available,
            tts_service_supervisor::cancel_tts_profile_check,
            tts_optional_chatterbox::optional_chatterbox_snapshot,
            tts_optional_chatterbox::optional_chatterbox_download_diagnostic,
            tts_optional_chatterbox::select_optional_chatterbox,
            tts_optional_chatterbox::download_optional_chatterbox,
            tts_optional_chatterbox::cancel_optional_chatterbox,
            remove_optional_chatterbox,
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
