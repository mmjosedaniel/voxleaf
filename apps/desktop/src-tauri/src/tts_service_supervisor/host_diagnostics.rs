use std::{sync::Arc, thread, time::Instant};

use serde_json::Value;

use super::{
    CHATTERBOX_PROFILE_ID, CancelScope, ExactRuntime, HANDSHAKE_TIMEOUT, NORMAL_SCENARIO,
    PIPER_ENGLISH_PROFILE_ID, PIPER_SPANISH_PROFILE_ID, POLL_INTERVAL, QWEN_AIDEN_PROFILE_ID,
    QWEN_SERENA_PROFILE_ID, ServiceChild, TtsNativeFailure, TtsServiceSupervisor,
};
use crate::tts_protocol_contract::MAX_AUDIO_BYTES;
#[cfg(windows)]
use crate::tts_service_fake_child::DESCENDANT_SCENARIO;
use crate::tts_service_fake_child::{CRASH_SCENARIO, PENDING_SCENARIO};

pub fn run_host() -> Result<(), &'static str> {
    for (scenario, phase) in [
        (crate::tts_service_fake_child::LOADING_SCENARIO, "loading"),
        (crate::tts_service_fake_child::WARMING_SCENARIO, "warming"),
    ] {
        let supervisor = Arc::new(TtsServiceSupervisor::new(scenario));
        supervisor.start().map_err(TtsNativeFailure::code)?;
        let preparing = Arc::clone(&supervisor);
        let worker = thread::spawn(move || preparing.prepare());
        let deadline = Instant::now() + HANDSHAKE_TIMEOUT;
        while supervisor
            .lifecycle
            .lock()
            .map_err(|_| TtsNativeFailure::InternalFailure.code())?
            .state
            != phase
        {
            if Instant::now() >= deadline {
                let _ = supervisor.force_stop();
                let _ = worker.join();
                return Err(TtsNativeFailure::TimedOut.code());
            }
            thread::sleep(POLL_INTERVAL);
        }
        let started = Instant::now();
        supervisor.shutdown().map_err(TtsNativeFailure::code)?;
        if started.elapsed() > super::TERMINATION_TIMEOUT {
            return Err(TtsNativeFailure::TimedOut.code());
        }
        if worker
            .join()
            .map_err(|_| TtsNativeFailure::InternalFailure.code())?
            != Err(TtsNativeFailure::Cancelled)
        {
            return Err(TtsNativeFailure::ProtocolRejected.code());
        }
        if supervisor
            .session
            .lock()
            .map_err(|_| TtsNativeFailure::InternalFailure.code())?
            .is_some()
        {
            return Err(TtsNativeFailure::InvalidState.code());
        }
        *supervisor
            .child_configuration
            .lock()
            .map_err(|_| TtsNativeFailure::InternalFailure.code())? =
            ServiceChild::Fake(NORMAL_SCENARIO);
        supervisor.start().map_err(TtsNativeFailure::code)?;
        supervisor.prepare().map_err(TtsNativeFailure::code)?;
        supervisor.shutdown().map_err(TtsNativeFailure::code)?;
    }
    let segment = diagnostic_segment()?;

    let normal = TtsServiceSupervisor::new(NORMAL_SCENARIO);
    // CLB-03: real framed child errors must be contained before a replacement.
    for (scenario, prepare_failure, expected) in [
        (
            crate::tts_service_fake_child::LOAD_FAILURE_SCENARIO,
            true,
            TtsNativeFailure::InternalFailure,
        ),
        (
            crate::tts_service_fake_child::WARM_FAILURE_SCENARIO,
            true,
            TtsNativeFailure::InternalFailure,
        ),
        (
            crate::tts_service_fake_child::SYNTHESIS_FAILURE_SCENARIO,
            false,
            TtsNativeFailure::InternalFailure,
        ),
        (
            crate::tts_service_fake_child::ENGINE_TIMEOUT_SCENARIO,
            false,
            TtsNativeFailure::TimedOut,
        ),
    ] {
        let supervisor = TtsServiceSupervisor::new(scenario);
        supervisor.start().map_err(TtsNativeFailure::code)?;
        let failed_id = supervisor
            .active_session()
            .map_err(TtsNativeFailure::code)?
            .service_instance_id
            .clone();
        let failed = if prepare_failure {
            supervisor.prepare().map(|_| ())
        } else {
            supervisor.prepare().map_err(TtsNativeFailure::code)?;
            supervisor.synthesize(segment.clone()).map(|_| ())
        };
        if failed != Err(expected)
            || supervisor
                .session
                .lock()
                .map_err(|_| TtsNativeFailure::InternalFailure.code())?
                .is_some()
            || supervisor
                .lifecycle
                .lock()
                .map_err(|_| TtsNativeFailure::InternalFailure.code())?
                .active
                .is_some()
        {
            return Err(TtsNativeFailure::ProtocolRejected.code());
        }
        let contained = supervisor
            .shutdown_instance(Some(&failed_id))
            .map_err(TtsNativeFailure::code)?;
        if contained
            != vec![
                super::state_control(&failed_id, "stopping"),
                super::state_control(&failed_id, "stopped"),
            ]
        {
            return Err(TtsNativeFailure::ProtocolRejected.code());
        }
        if supervisor.shutdown_instance(Some("service:foreign")) != Err(TtsNativeFailure::Cancelled)
        {
            return Err(TtsNativeFailure::ProtocolRejected.code());
        }
        *supervisor
            .child_configuration
            .lock()
            .map_err(|_| TtsNativeFailure::InternalFailure.code())? =
            ServiceChild::Fake(NORMAL_SCENARIO);
        supervisor.start().map_err(TtsNativeFailure::code)?;
        if supervisor.shutdown_instance(Some(&failed_id)) != Err(TtsNativeFailure::Cancelled) {
            return Err(TtsNativeFailure::ProtocolRejected.code());
        }
        supervisor.prepare().map_err(TtsNativeFailure::code)?;
        supervisor
            .synthesize(segment.clone())
            .map_err(TtsNativeFailure::code)?;
        supervisor.shutdown().map_err(TtsNativeFailure::code)?;
    }
    normal.start().map_err(TtsNativeFailure::code)?;
    normal.prepare().map_err(TtsNativeFailure::code)?;
    let audio = normal
        .synthesize(segment.clone())
        .map_err(TtsNativeFailure::code)?;
    if audio.len() != 19_200 {
        return Err(TtsNativeFailure::ProtocolRejected.code());
    }
    normal.health().map_err(TtsNativeFailure::code)?;
    normal.shutdown().map_err(TtsNativeFailure::code)?;

    let pending = Arc::new(TtsServiceSupervisor::new(PENDING_SCENARIO));
    pending.start().map_err(TtsNativeFailure::code)?;
    pending.prepare().map_err(TtsNativeFailure::code)?;
    let generation = Arc::clone(&pending);
    let pending_segment = segment.clone();
    let worker = thread::spawn(move || generation.synthesize(pending_segment));
    cancel_when_generation_becomes_active(&pending)?;
    if worker
        .join()
        .map_err(|_| TtsNativeFailure::InternalFailure.code())?
        != Err(TtsNativeFailure::Cancelled)
    {
        return Err(TtsNativeFailure::ProtocolRejected.code());
    }

    let crash = TtsServiceSupervisor::new(CRASH_SCENARIO);
    crash.start().map_err(TtsNativeFailure::code)?;
    crash.prepare().map_err(TtsNativeFailure::code)?;
    if crash.synthesize(segment.clone()).is_ok() {
        return Err(TtsNativeFailure::ProtocolRejected.code());
    }
    crash.start().map_err(TtsNativeFailure::code)?;
    crash.shutdown().map_err(TtsNativeFailure::code)?;

    #[cfg(windows)]
    {
        let descendant = Arc::new(TtsServiceSupervisor::new(DESCENDANT_SCENARIO));
        descendant.start().map_err(TtsNativeFailure::code)?;
        descendant.prepare().map_err(TtsNativeFailure::code)?;
        let generation = Arc::clone(&descendant);
        let worker = thread::spawn(move || generation.synthesize(segment));
        cancel_when_generation_becomes_active(&descendant)?;
        let _ = worker.join();
    }
    Ok(())
}

fn diagnostic_segment() -> Result<Value, &'static str> {
    serde_json::from_str::<Value>(include_str!(
        "../../../../../packages/shared/fixtures/contracts/tts-protocol-control/v1/valid-synthesize.json"
    ))
    .map_err(|_| TtsNativeFailure::InternalFailure.code())?
    .get("segment")
    .cloned()
    .ok_or(TtsNativeFailure::InternalFailure.code())
}

fn cancel_when_generation_becomes_active(
    supervisor: &TtsServiceSupervisor,
) -> Result<(), &'static str> {
    let scope = wait_for_generation(supervisor)?;
    supervisor
        .cancel(scope)
        .map(|_| ())
        .map_err(TtsNativeFailure::code)
}

fn wait_for_generation(supervisor: &TtsServiceSupervisor) -> Result<CancelScope, &'static str> {
    let deadline = Instant::now() + HANDSHAKE_TIMEOUT;
    loop {
        match supervisor.active_cancel_scope() {
            Ok(scope) => return Ok(scope),
            Err(TtsNativeFailure::InvalidState) => {}
            Err(error) => return Err(error.code()),
        }
        if Instant::now() >= deadline {
            return Err(TtsNativeFailure::TimedOut.code());
        }
        thread::sleep(POLL_INTERVAL);
    }
}

pub fn run_exact_host() -> Result<(), &'static str> {
    #[cfg(feature = "release-locked-runtime")]
    {
        Err(TtsNativeFailure::ChildUnavailable.code())
    }
    #[cfg(not(feature = "release-locked-runtime"))]
    {
        let runtime = ExactRuntime::from_environment().map_err(TtsNativeFailure::code)?;
        run_profile_host(runtime, verify_exact_capabilities)
    }
}

pub fn run_piper_host() -> Result<(), &'static str> {
    let runtime = ExactRuntime::for_profile(PIPER_SPANISH_PROFILE_ID, None)
        .map_err(TtsNativeFailure::code)?;
    run_profile_host(runtime, verify_piper_capabilities)
}

pub fn run_bilingual_profile_host(profile_id: &str, language: &str) -> Result<(), &'static str> {
    let runtime =
        ExactRuntime::for_profile(profile_id, Some(language)).map_err(TtsNativeFailure::code)?;
    let verify = match profile_id {
        PIPER_SPANISH_PROFILE_ID | PIPER_ENGLISH_PROFILE_ID => verify_piper_capabilities,
        QWEN_SERENA_PROFILE_ID | QWEN_AIDEN_PROFILE_ID | CHATTERBOX_PROFILE_ID => {
            verify_exact_capabilities
        }
        _ => return Err(TtsNativeFailure::InvalidInput.code()),
    };
    run_profile_host(runtime, verify)
}

fn run_profile_host(
    runtime: ExactRuntime,
    verify_capabilities: fn(&[Value]) -> Result<(), &'static str>,
) -> Result<(), &'static str> {
    let segment = diagnostic_segment()?;
    let supervisor = Arc::new(TtsServiceSupervisor::with_child(ServiceChild::Exact(
        runtime,
    )));

    supervisor.start().map_err(TtsNativeFailure::code)?;
    let prepared = supervisor.prepare().map_err(TtsNativeFailure::code)?;
    verify_capabilities(&prepared)?;
    let first = supervisor
        .synthesize(segment.clone())
        .map_err(TtsNativeFailure::code)?;
    verify_exact_audio(&first)?;
    drop(first);
    supervisor.health().map_err(TtsNativeFailure::code)?;

    let generation = Arc::clone(&supervisor);
    let pending_segment = segment.clone();
    let worker = thread::spawn(move || generation.synthesize(pending_segment));
    let scope = wait_for_generation(&supervisor)?;
    if supervisor.synthesize(segment.clone()) != Err(TtsNativeFailure::Busy) {
        return Err(TtsNativeFailure::ProtocolRejected.code());
    }
    supervisor.cancel(scope).map_err(TtsNativeFailure::code)?;
    if worker
        .join()
        .map_err(|_| TtsNativeFailure::InternalFailure.code())?
        != Err(TtsNativeFailure::Cancelled)
    {
        return Err(TtsNativeFailure::ProtocolRejected.code());
    }

    supervisor.start().map_err(TtsNativeFailure::code)?;
    let reloaded = supervisor.prepare().map_err(TtsNativeFailure::code)?;
    verify_capabilities(&reloaded)?;
    let after_reload = supervisor
        .synthesize(segment)
        .map_err(TtsNativeFailure::code)?;
    verify_exact_audio(&after_reload)?;
    drop(after_reload);
    supervisor.shutdown().map_err(TtsNativeFailure::code)?;
    Ok(())
}

fn verify_piper_capabilities(records: &[Value]) -> Result<(), &'static str> {
    let supported = records.iter().any(|record| {
        record.get("kind").and_then(Value::as_str) == Some("capabilities")
            && record
                .pointer("/report/capabilities/localSpeechGeneration")
                .and_then(Value::as_str)
                == Some("supported")
            && record
                .pointer("/report/capabilities/hardwareAcceleration")
                .and_then(Value::as_str)
                == Some("unsupported")
            && record
                .pointer("/report/capabilities/streamingGeneration")
                .and_then(Value::as_str)
                == Some("unsupported")
            && record
                .pointer("/report/capabilities/generationCancellation")
                .and_then(Value::as_str)
                == Some("unsupported")
            && record
                .pointer("/report/capabilities/cpuFallback")
                .and_then(Value::as_str)
                == Some("supported")
    });
    if supported {
        Ok(())
    } else {
        Err(TtsNativeFailure::ProtocolRejected.code())
    }
}

pub(crate) fn verify_exact_capabilities(records: &[Value]) -> Result<(), &'static str> {
    let supported = records.iter().any(|record| {
        record.get("kind").and_then(Value::as_str) == Some("capabilities")
            && record
                .pointer("/report/capabilities/localSpeechGeneration")
                .and_then(Value::as_str)
                == Some("supported")
            && record
                .pointer("/report/capabilities/hardwareAcceleration")
                .and_then(Value::as_str)
                == Some("supported")
            && record
                .pointer("/report/capabilities/streamingGeneration")
                .and_then(Value::as_str)
                == Some("unsupported")
            && record
                .pointer("/report/capabilities/generationCancellation")
                .and_then(Value::as_str)
                == Some("unsupported")
            && record
                .pointer("/report/capabilities/cpuFallback")
                .and_then(Value::as_str)
                == Some("unsupported")
    });
    if supported {
        Ok(())
    } else {
        Err(TtsNativeFailure::ProtocolRejected.code())
    }
}

pub(super) fn verify_exact_audio(audio: &[u8]) -> Result<(), &'static str> {
    if audio.is_empty() || !audio.len().is_multiple_of(4) || audio.len() as u64 > MAX_AUDIO_BYTES {
        return Err(TtsNativeFailure::ProtocolRejected.code());
    }
    Ok(())
}
