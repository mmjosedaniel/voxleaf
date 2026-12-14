use std::io::Cursor;

use super::frozen_authority::*;
use super::*;
use crate::tts_service_protocol::{
    HEADER_BYTES, MAX_AUDIO_PAYLOAD_BYTES, MAX_CONTROL_PAYLOAD_BYTES,
};

fn frame_bytes(kind: FrameKind, payload: &[u8]) -> Vec<u8> {
    let mut bytes = Vec::new();
    write_frame(&mut bytes, kind, payload).expect("frame should encode");
    bytes
}

fn declared_frame(kind: FrameKind, declared_bytes: usize) -> Vec<u8> {
    let mut header = *b"VLTP\x00\x01\x00\x00\x00\x00\x00\x00";
    header[6] = match kind {
        FrameKind::Control => 1,
        FrameKind::Audio => 2,
    };
    header[8..12].copy_from_slice(&(declared_bytes as u32).to_be_bytes());
    header.to_vec()
}

#[test]
fn accepts_exact_control_and_audio_payload_limits() {
    for (kind, payload_bytes) in [
        (FrameKind::Control, MAX_CONTROL_PAYLOAD_BYTES),
        (FrameKind::Audio, MAX_AUDIO_PAYLOAD_BYTES),
    ] {
        let payload = vec![0_u8; payload_bytes];
        let bytes = frame_bytes(kind, &payload);
        let parsed = read_frame(&mut Cursor::new(bytes)).expect("exact frame should pass");
        assert_eq!(parsed.kind, kind);
        assert_eq!(parsed.payload.len(), payload_bytes);
    }
}

#[test]
fn rejects_maximum_plus_one_before_reading_a_payload() {
    for (kind, payload_bytes) in [
        (FrameKind::Control, MAX_CONTROL_PAYLOAD_BYTES + 1),
        (FrameKind::Audio, MAX_AUDIO_PAYLOAD_BYTES + 1),
    ] {
        let bytes = declared_frame(kind, payload_bytes);
        assert_eq!(
            read_frame(&mut Cursor::new(bytes)),
            Err(ProbeFailure::ResourceLimit)
        );
        assert_eq!(
            write_frame(&mut std::io::sink(), kind, &vec![0; payload_bytes]),
            Err(ProbeFailure::ResourceLimit)
        );
    }
}

#[test]
fn rejects_below_minimum_payload_lengths_before_allocation() {
    for (kind, payload_bytes) in [
        (FrameKind::Control, 0),
        (FrameKind::Audio, size_of::<f32>() - 1),
    ] {
        let bytes = declared_frame(kind, payload_bytes);
        assert_eq!(
            read_frame(&mut Cursor::new(bytes)),
            Err(ProbeFailure::ProtocolRejected)
        );
    }
}

#[test]
fn rejects_partial_unknown_or_mutated_headers() {
    let valid = b"VLTP\x00\x01\x01\x00\x00\x00\x00\x02{}".to_vec();
    assert_eq!(frame_bytes(FrameKind::Control, b"{}"), valid);
    assert_eq!(read_frame(&mut valid.as_slice()).unwrap().payload, b"{}");
    let mut wrong_magic = valid.clone();
    wrong_magic[0] = b"X"[0];
    let mut wrong_version = valid.clone();
    wrong_version[5] = 2;
    let mut wrong_kind = valid.clone();
    wrong_kind[6] = 9;
    let mut wrong_flags = valid.clone();
    wrong_flags[7] = 1;

    for bytes in [
        Vec::new(),
        valid[..HEADER_BYTES - 1].to_vec(),
        wrong_magic,
        wrong_version,
        wrong_kind,
        wrong_flags,
    ] {
        assert_eq!(
            read_frame(&mut Cursor::new(bytes)),
            Err(ProbeFailure::ProtocolRejected)
        );
    }
}

#[test]
fn rejects_truncated_payloads_without_partial_publication() {
    let bytes = b"VLTP\x00\x01\x02\x00\x00\x00\x00\x04\x00\x00\x80\x3f";
    assert_eq!(frame_bytes(FrameKind::Audio, &1.0_f32.to_le_bytes()), bytes);
    let mut full: &mut [u8] = &mut [];
    assert_eq!(
        write_frame(&mut full, FrameKind::Audio, &bytes[12..]),
        Err(ProbeFailure::ChildUnavailable)
    );
    assert_eq!(
        read_frame(&mut Cursor::new(&bytes[..bytes.len() - 1])),
        Err(ProbeFailure::ProtocolRejected)
    );
}

#[test]
fn accepts_only_the_active_complete_identity_and_finite_audio() {
    let valid_metadata = Frame {
        kind: FrameKind::Control,
        payload: probe_metadata(),
    };
    let valid_audio = Frame {
        kind: FrameKind::Audio,
        payload: probe_audio(),
    };
    assert_eq!(
        validate_child_frames(valid_metadata, valid_audio)
            .expect("valid response should pass")
            .len(),
        PROBE_AUDIO_BYTES
    );

    let mut stale_metadata = probe_metadata();
    let generation = b"probe-generation";
    let start = stale_metadata
        .windows(generation.len())
        .position(|window| window == generation)
        .expect("fixed generation should exist");
    stale_metadata[start] = b"X"[0];
    assert_eq!(
        validate_child_frames(
            Frame {
                kind: FrameKind::Control,
                payload: stale_metadata,
            },
            Frame {
                kind: FrameKind::Audio,
                payload: probe_audio(),
            },
        ),
        Err(ProbeFailure::ProtocolRejected)
    );

    let mut non_finite_audio = probe_audio();
    non_finite_audio[0..4].copy_from_slice(&f32::NAN.to_le_bytes());
    assert_eq!(
        validate_child_frames(
            Frame {
                kind: FrameKind::Control,
                payload: probe_metadata(),
            },
            Frame {
                kind: FrameKind::Audio,
                payload: non_finite_audio,
            },
        ),
        Err(ProbeFailure::ProtocolRejected)
    );
}

#[test]
fn exposes_only_fixed_content_free_failure_codes() {
    assert_eq!(
        [
            ProbeFailure::Busy,
            ProbeFailure::ChildUnavailable,
            ProbeFailure::InternalFailure,
            ProbeFailure::ProtocolRejected,
            ProbeFailure::ResourceLimit,
            ProbeFailure::TimedOut,
        ]
        .map(ProbeFailure::code),
        [
            "tts-probe-busy",
            "tts-probe-child-unavailable",
            "tts-probe-internal-failure",
            "tts-probe-protocol-rejected",
            "tts-probe-resource-limit",
            "tts-probe-timeout",
        ]
    );
}

#[test]
fn pins_historical_authority_values_and_audio_dimensions() {
    let metadata: serde_json::Value = serde_json::from_slice(&probe_metadata()).unwrap();
    assert_eq!(metadata["sampleRateHz"], 24_000);
    assert_eq!(metadata["channelCount"], 1);
    assert_eq!(metadata["sampleCountSamples"], 4_800);
    assert_eq!(metadata["payloadBytes"], 19_200);
    assert_eq!(MAX_AUDIO_PAYLOAD_BYTES, 1_920_000);

    // These are historical authority values, independent of runtime enforcement.
    for (actual, frozen) in [
        (MAX_AUDIO_RECORDS, 1),
        (MAX_ACTIVE_REQUESTS, 1),
        (MAX_QUEUED_REQUESTS, 0),
        (MAX_PENDING_CONTROL_WRITES, 1),
        (MAX_PENDING_AUDIO_WRITES, 1),
        (MAX_NATIVE_RETAINED_AUDIO_UNITS, 1),
        (MAX_RENDERER_RETAINED_AUDIO_UNITS, 1),
        (MAX_AUTOMATIC_SYNTHESIS_RETRIES, 0),
        (MAX_AUTOMATIC_RESTARTS, 0),
        (MAX_RETAINED_STDERR_BYTES, 0),
    ] {
        assert_eq!(actual, frozen);
    }

    for (actual, frozen) in [
        (HANDSHAKE_TIMEOUT_MS, 5_000),
        (LOAD_TIMEOUT_MS, 120_000),
        (WARM_TIMEOUT_MS, 120_000),
        (SYNTHESIS_TIMEOUT_MS, 120_000),
        (HEALTH_TIMEOUT_MS, 2_000),
        (INVALIDATION_TIMEOUT_MS, 500),
        (TERMINATION_TIMEOUT_MS, 2_000),
        (SHUTDOWN_TIMEOUT_MS, 5_000),
        (CLEANUP_TIMEOUT_MS, 5_000),
    ] {
        assert_eq!(actual, frozen);
    }
}

#[test]
fn rejects_a_second_active_probe_without_queueing() {
    let first = ActiveProbeGuard::acquire().expect("first probe should acquire");
    assert!(matches!(
        ActiveProbeGuard::acquire(),
        Err(ProbeFailure::Busy)
    ));
    drop(first);
    assert!(ActiveProbeGuard::acquire().is_ok());
}
