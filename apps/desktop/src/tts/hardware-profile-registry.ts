import type { HardwareProfileRegistryEntryV1 } from "./hardware-profile-authority";

export const PIPER_CPU_FALLBACK_PROFILE_ID =
  "piper-1-4-2-onnx-cpu-es-es-davefx-medium-v1";
export const PIPER_ENGLISH_CPU_PROFILE_ID =
  "piper-1-4-2-onnx-cpu-en-us-joe-medium-v1";

function profileEntry(
  entry: HardwareProfileRegistryEntryV1,
): HardwareProfileRegistryEntryV1 {
  return Object.freeze({
    ...entry,
    identity: Object.freeze({ ...entry.identity }),
    requirements: Object.freeze({
      ...entry.requirements,
      operatingSystems: Object.freeze([...entry.requirements.operatingSystems]),
      architectures: Object.freeze([...entry.requirements.architectures]),
      deviceClasses: Object.freeze([...entry.requirements.deviceClasses]),
    }),
    evidence: Object.freeze({
      ...entry.evidence,
      gates: Object.freeze({ ...entry.evidence.gates }),
    }),
  });
}

/**
 * Product-owned profile registry v1.
 *
 * The resource observations are rounded up from the byte measurements in the
 * bound result records. A registry entry is evidence, not a support claim:
 * only the supportState and the deterministic matcher may admit it.
 */
export const HARDWARE_PROFILE_REGISTRY_V1 = Object.freeze([
  profileEntry({
    registryVersion: 1,
    identity: {
      profileId: PIPER_CPU_FALLBACK_PROFILE_ID,
      engineId: "piper-tts",
      engineVersion: "1.4.2",
      modelId: "rhasspy/piper-voices",
      modelRevision: "0d907f158acc877ddeebcbf827659ee13bea8bcd",
      voiceId: "es_ES-davefx-medium",
      runtimeId: "cpython-onnxruntime-cpu",
      runtimeVersion: "python-3.12.10|piper-tts-1.4.2|onnxruntime-1.27.0",
      generationConfigurationSha256:
        "9e9b1a93aed70cfdbdd8dd8141d2a7edb363530372387d7596bb4ef8d46bd918",
    },
    supportState: "supported",
    requirements: {
      operatingSystems: ["windows"],
      architectures: ["x86_64"],
      minimumLogicalProcessors: 1,
      provider: "cpu",
      precision: "float32",
      deviceClasses: ["cpu"],
      measuredPeakRamMiB: 393,
      measuredArtifactFootprintMiB: 166,
    },
    evidence: {
      authorityCommitSha: "9a2f74845853e84635b419a4e65170c9a2c207ee",
      authoritySha256:
        "ec0ef6aceedfc2ed4df199cc276b5c8365f979921311a7d2cd3d813546e1bd48",
      resultCommitSha: "f19f440eb05f63b090bd56113b9d48338779a59f",
      resultSha256:
        "8d8005f3909517276faecacda859db48714a497ccd3a2a92797a7cedb3eb38f8",
      decisionSha256:
        "678104e655ca9ef1b17b7bdfc89c6bb4bf4f4a684045cc15a6d5d0a83f945d8d",
      gates: {
        startup: "pass",
        throughput: "pass",
        cancellation: "pass",
        memory: "pass",
        quality: "pass",
        offline: "pass",
        cleanup: "pass",
        license: "pass",
        packaging: "pass",
      },
    },
  }),
  profileEntry({
    registryVersion: 1,
    identity: {
      profileId: PIPER_ENGLISH_CPU_PROFILE_ID,
      engineId: "piper-tts",
      engineVersion: "1.4.2",
      modelId: "rhasspy/piper-voices",
      modelRevision: "0d907f158acc877ddeebcbf827659ee13bea8bcd",
      voiceId: "en_US-joe-medium",
      runtimeId: "cpython-onnxruntime-cpu",
      runtimeVersion: "python-3.12.10|piper-tts-1.4.2|onnxruntime-1.27.0",
      generationConfigurationSha256:
        "be801c25b081523bcdffe299ecc0bb09a13c4fe3e10474c7c3d5ac953c18ace2",
    },
    supportState: "supported",
    requirements: {
      operatingSystems: ["windows"],
      architectures: ["x86_64"],
      minimumLogicalProcessors: 4,
      provider: "cpu",
      precision: "float32",
      deviceClasses: ["cpu"],
      measuredPeakRamMiB: 412,
      measuredArtifactFootprintMiB: 167,
      minimumTotalRamMiB: 8_192,
    },
    evidence: {
      authorityCommitSha: "b66fafa743b84e8a995705ec3bbdf8fed6a9a04e",
      authoritySha256:
        "84448e70e8b8b2782f22c0e3d874b1b30531084732e0416ab9e83e1ad1e7525a",
      resultCommitSha: "bcf6521e13984a65157d8486d77fb6212b0aaa90",
      resultSha256:
        "b0144e3cacc0916c02dcb6b56c6bb6af4cfafe19b9c203da1a95ea8ba208b7aa",
      decisionSha256:
        "64f54f73868c145c09752ad19c05f5d4791cd8e51117afad82b3bf21c1e3924d",
      gates: {
        startup: "pass",
        throughput: "pass",
        cancellation: "pass",
        memory: "pass",
        quality: "pass",
        offline: "pass",
        cleanup: "pass",
        license: "pass",
        packaging: "pass",
      },
    },
  }),
] as const satisfies readonly HardwareProfileRegistryEntryV1[]);
