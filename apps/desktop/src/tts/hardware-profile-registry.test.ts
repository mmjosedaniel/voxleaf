// @vitest-environment node

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import type { HardwareProfileEvidenceV1 } from "./hardware-profile-authority";
import {
  HARDWARE_PROFILE_REGISTRY_V1,
  PIPER_CPU_FALLBACK_PROFILE_ID,
  PIPER_ENGLISH_CPU_PROFILE_ID,
} from "./hardware-profile-registry";

const REPOSITORY_ROOT = resolve(import.meta.dirname, "../../../..");

function sha256(path: string): string {
  return createHash("sha256")
    .update(readFileSync(resolve(REPOSITORY_ROOT, path)))
    .digest("hex");
}

// These two ancestry relationships were verified in the original history.
// Bind each one to the profile and all three file digests independently.
const selectionV12 =
  "64f54f73868c145c09752ad19c05f5d4791cd8e51117afad82b3bf21c1e3924d";
type Provenance = Omit<HardwareProfileEvidenceV1, "gates">;
const archived = new Map<string, Provenance>([
  [
    "piper-1-4-2-onnx-cpu-es-es-davefx-medium-v1",
    {
      authorityCommitSha: "9a2f74845853e84635b419a4e65170c9a2c207ee",
      resultCommitSha: "f19f440eb05f63b090bd56113b9d48338779a59f",
      authoritySha256:
        "ec0ef6aceedfc2ed4df199cc276b5c8365f979921311a7d2cd3d813546e1bd48",
      resultSha256:
        "8d8005f3909517276faecacda859db48714a497ccd3a2a92797a7cedb3eb38f8",
      decisionSha256:
        "678104e655ca9ef1b17b7bdfc89c6bb4bf4f4a684045cc15a6d5d0a83f945d8d",
    },
  ],
  [
    "piper-1-4-2-onnx-cpu-en-us-joe-medium-v1",
    {
      authorityCommitSha: "b66fafa743b84e8a995705ec3bbdf8fed6a9a04e",
      resultCommitSha: "bcf6521e13984a65157d8486d77fb6212b0aaa90",
      authoritySha256:
        "84448e70e8b8b2782f22c0e3d874b1b30531084732e0416ab9e83e1ad1e7525a",
      resultSha256:
        "b0144e3cacc0916c02dcb6b56c6bb6af4cfafe19b9c203da1a95ea8ba208b7aa",
      decisionSha256: selectionV12,
    },
  ],
]);

function verifyProvenance(profileId: string, evidence: Provenance): void {
  const expected = archived.get(profileId);
  if (expected) {
    expect(evidence).toMatchObject(expected);
    return;
  }
  execFileSync(
    "git",
    [
      "merge-base",
      "--is-ancestor",
      evidence.authorityCommitSha,
      evidence.resultCommitSha,
    ],
    { cwd: REPOSITORY_ROOT, stdio: "ignore" },
  );
}

describe("hardware profile registry v1", () => {
  it("contains only the two admitted Piper voices", () => {
    expect(
      HARDWARE_PROFILE_REGISTRY_V1.map((entry) => [
        entry.identity.profileId,
        entry.supportState,
      ]),
    ).toEqual([
      [PIPER_CPU_FALLBACK_PROFILE_ID, "supported"],
      [PIPER_ENGLISH_CPU_PROFILE_ID, "supported"],
    ]);
    expect(
      HARDWARE_PROFILE_REGISTRY_V1.some(
        (entry) => entry.supportState === "supported",
      ),
    ).toBe(true);
    expect(
      HARDWARE_PROFILE_REGISTRY_V1.some(
        (entry) =>
          entry.requirements.provider === "cpu" &&
          entry.supportState === "supported",
      ),
    ).toBe(true);
    expect(Object.isFrozen(HARDWARE_PROFILE_REGISTRY_V1)).toBe(true);
    for (const entry of HARDWARE_PROFILE_REGISTRY_V1) {
      expect(Object.isFrozen(entry)).toBe(true);
      expect(Object.isFrozen(entry.identity)).toBe(true);
      expect(Object.isFrozen(entry.requirements)).toBe(true);
      expect(Object.isFrozen(entry.evidence)).toBe(true);
      expect(Object.isFrozen(entry.evidence.gates)).toBe(true);
    }
  });

  it("binds every entry to byte-identical authority, result, and decision evidence", () => {
    const authorityFiles = new Map([
      [
        "ec0ef6aceedfc2ed4df199cc276b5c8365f979921311a7d2cd3d813546e1bd48",
        "benchmarks/tts/profile-v6.json",
      ],
      [
        "84448e70e8b8b2782f22c0e3d874b1b30531084732e0416ab9e83e1ad1e7525a",
        "benchmarks/tts/profile-v8.json",
      ],
    ]);
    const resultFiles = new Map([
      [
        "8d8005f3909517276faecacda859db48714a497ccd3a2a92797a7cedb3eb38f8",
        "benchmarks/tts/cpu-fallback-result-v6.json",
      ],
      [
        "b0144e3cacc0916c02dcb6b56c6bb6af4cfafe19b9c203da1a95ea8ba208b7aa",
        "benchmarks/tts/piper-english-result-v8.json",
      ],
    ]);
    const decisions = new Map([
      [
        "678104e655ca9ef1b17b7bdfc89c6bb4bf4f4a684045cc15a6d5d0a83f945d8d",
        "docs/architecture/decisions/ADR-0020-admit-piper-cpu-fallback.md",
      ],
      [
        "64f54f73868c145c09752ad19c05f5d4791cd8e51117afad82b3bf21c1e3924d",
        "benchmarks/tts/selection-v12.md",
      ],
    ]);

    for (const entry of HARDWARE_PROFILE_REGISTRY_V1) {
      const authorityPath = authorityFiles.get(entry.evidence.authoritySha256);
      const resultPath = resultFiles.get(entry.evidence.resultSha256);
      const decisionPath = decisions.get(entry.evidence.decisionSha256);
      expect(authorityPath).toBeDefined();
      expect(resultPath).toBeDefined();
      expect(decisionPath).toBeDefined();
      expect(sha256(authorityPath!)).toBe(entry.evidence.authoritySha256);
      expect(sha256(resultPath!)).toBe(entry.evidence.resultSha256);
      expect(sha256(decisionPath!)).toBe(entry.evidence.decisionSha256);
      verifyProvenance(entry.identity.profileId, entry.evidence);
    }
  });

  it("rejects substituted commits, digests and profiles for archived evidence", () => {
    const evidence = archived.get(PIPER_ENGLISH_CPU_PROFILE_ID)!;
    for (const key of Object.keys(evidence)) {
      expect(() =>
        verifyProvenance(PIPER_ENGLISH_CPU_PROFILE_ID, {
          ...evidence,
          [key]: archived.get(PIPER_CPU_FALLBACK_PROFILE_ID)![
            key as keyof Provenance
          ],
        }),
      ).toThrow();
    }
    expect(() =>
      verifyProvenance(PIPER_CPU_FALLBACK_PROFILE_ID, evidence),
    ).toThrow();
  });

  it("rounds measured byte resources upward into integer MiB", () => {
    const byId = new Map(
      HARDWARE_PROFILE_REGISTRY_V1.map((entry) => [
        entry.identity.profileId,
        entry,
      ]),
    );
    expect(byId.get(PIPER_ENGLISH_CPU_PROFILE_ID)?.requirements).toMatchObject({
      measuredPeakRamMiB: 412,
      measuredArtifactFootprintMiB: 167,
    });
    expect(byId.get(PIPER_CPU_FALLBACK_PROFILE_ID)?.requirements).toMatchObject(
      {
        measuredPeakRamMiB: 393,
        measuredArtifactFootprintMiB: 166,
      },
    );
  });
});
