import type { HostProfileCompatibilityReportV1 } from "@voxleaf/shared";

import { isProtectedPreferenceStatus } from "../persistence/preference-envelope";
import {
  createWebStorageNarrationLanguagePreferenceRepository,
  type NarrationLanguagePreferenceReadResult,
  type NarrationLanguagePreferenceRepository,
  type NarrationLanguagePreferenceWriteResult,
} from "../persistence/narration-language-preference";
import {
  HostProfileDetectionClient,
  HostProfileDetectionClientError,
} from "./transport/host-profile-client";
import {
  matchHardwareProfilesV1,
  type HardwareProfileMatchV1,
  type HardwareProfileRejectionReasonV1,
} from "./hardware-profile-matcher";
import { HARDWARE_PROFILE_REGISTRY_V1 } from "./hardware-profile-registry";
import type { HardwareProfileRegistryEntryV1 } from "./hardware-profile-authority";
import {
  DEFAULT_NARRATION_LANGUAGE_V2,
  type NarrationLanguageV1,
} from "./narration-language";
import { profileSupportsNarrationLanguageV1 } from "./narration-profile-language-registry";

export type HardwareCompatibilityCheckTriggerV1 =
  | "application-start"
  | "before-profile-start"
  | "explicit-recheck"
  | "operating-system-resume";

export type HardwareCompatibilityStatusV1 =
  "checking" | "busy" | "compatible" | "unavailable" | "unknown" | "failed";

export type NarrationLanguageCompatibilityReasonV1 =
  "no-profile-for-language" | undefined;

export interface HardwareCompatibilitySnapshotV1 {
  readonly status: HardwareCompatibilityStatusV1;
  readonly reason: HardwareProfileRejectionReasonV1 | undefined;
  readonly profiles: readonly HardwareProfileMatchV1[];
  readonly activeProfileId: string | undefined;
  readonly language: NarrationLanguageV1;
  readonly languagePreferenceStatus: NarrationLanguagePreferenceReadResult["status"];
  readonly canPersistLanguage: boolean;
  readonly languageReason: NarrationLanguageCompatibilityReasonV1;
}

export interface HardwareProfileDetectionPort {
  detect(): Promise<HostProfileCompatibilityReportV1>;
}

export interface HardwareProfileCompatibilityDependencies {
  readonly detector?: HardwareProfileDetectionPort;
  readonly languagePreferenceRepository?: NarrationLanguagePreferenceRepository;
  readonly registry?: readonly HardwareProfileRegistryEntryV1[];
}

const INITIAL_SNAPSHOT: HardwareCompatibilitySnapshotV1 = Object.freeze({
  status: "checking",
  reason: undefined,
  profiles: Object.freeze([]),
  activeProfileId: undefined,
  language: DEFAULT_NARRATION_LANGUAGE_V2,
  languagePreferenceStatus: "missing",
  canPersistLanguage: true,
  languageReason: undefined,
});

function canPersistPreference(
  preference: NarrationLanguagePreferenceReadResult,
): boolean {
  return (
    preference.status !== "unavailable" &&
    !isProtectedPreferenceStatus(preference.status)
  );
}

function statusFor(
  active: HardwareProfileMatchV1 | undefined,
  profiles: readonly HardwareProfileMatchV1[],
  previous?: HardwareCompatibilityStatusV1,
): HardwareCompatibilityStatusV1 {
  // Saving a preference alone cannot establish fresh hardware facts.
  if (previous === "busy") return "busy";
  if (active?.supportState === "supported") {
    return "compatible";
  }
  return profiles.some((profile) => profile.state === "unknown")
    ? "unknown"
    : "unavailable";
}

function reasonFor(
  status: HardwareCompatibilityStatusV1,
  profiles: readonly HardwareProfileMatchV1[],
  language: NarrationLanguageV1,
): HardwareProfileRejectionReasonV1 | undefined {
  if (status === "compatible") {
    return undefined;
  }
  const relevant = profiles.find((profile) =>
    profileSupportsNarrationLanguageV1(profile.profileId, language),
  );
  return relevant?.reason;
}

function admittedForLanguage(
  profile: HardwareProfileMatchV1,
  language: NarrationLanguageV1,
): boolean {
  return (
    profileSupportsNarrationLanguageV1(profile.profileId, language) &&
    profile.state === "compatible" &&
    profile.supportState === "supported"
  );
}

export class HardwareProfileCompatibilityCoordinator {
  readonly #detector: HardwareProfileDetectionPort;
  readonly #languagePreferenceRepository: NarrationLanguagePreferenceRepository;
  readonly #registry: readonly HardwareProfileRegistryEntryV1[];
  readonly #listeners = new Set<() => void>();
  #snapshot = INITIAL_SNAPSHOT;
  #probe: Promise<HardwareCompatibilitySnapshotV1> | undefined;
  #closed = false;
  #sequence = 0;
  #languageSelection: NarrationLanguagePreferenceReadResult | undefined;
  #pendingLanguageWrite:
    Promise<NarrationLanguagePreferenceWriteResult> | undefined;
  #lastReport: HostProfileCompatibilityReportV1 | undefined;

  public constructor(
    dependencies: HardwareProfileCompatibilityDependencies = {},
  ) {
    this.#detector = dependencies.detector ?? new HostProfileDetectionClient();
    this.#languagePreferenceRepository =
      dependencies.languagePreferenceRepository ??
      createWebStorageNarrationLanguagePreferenceRepository();
    this.#registry = dependencies.registry ?? HARDWARE_PROFILE_REGISTRY_V1;
  }

  public subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  public observe(): HardwareCompatibilitySnapshotV1 {
    return this.#snapshot;
  }

  public activeProfileId(): string | undefined {
    return this.#snapshot.activeProfileId;
  }

  public activeLanguage(): NarrationLanguageV1 {
    return this.#snapshot.language;
  }

  public ensureChecked(): Promise<HardwareCompatibilitySnapshotV1> {
    // A newly attached narrator must see the committed language before Play.
    if (this.#pendingLanguageWrite !== undefined) {
      const resume = () => this.ensureChecked();
      return this.#pendingLanguageWrite.then(resume, resume);
    }
    if (this.#snapshot.status !== "checking") {
      return Promise.resolve(this.#snapshot);
    }
    return this.check("application-start");
  }

  public check(
    trigger: HardwareCompatibilityCheckTriggerV1,
  ): Promise<HardwareCompatibilitySnapshotV1> {
    void trigger;
    if (this.#closed) {
      return Promise.resolve(this.#snapshot);
    }
    if (this.#probe !== undefined) {
      return this.#probe;
    }

    const sequence = ++this.#sequence;
    this.#snapshot = Object.freeze({
      ...this.#snapshot,
      status: "checking",
      reason: undefined,
    });
    this.#publish();
    const probe = this.#runProbe(sequence);
    this.#probe = probe;
    void probe.finally(() => {
      if (this.#probe === probe) {
        this.#probe = undefined;
      }
    });
    return probe;
  }

  public async isProfileStartAllowed(
    profileId: string,
    trigger: "application-start" | "before-profile-start",
    language?: NarrationLanguageV1,
  ): Promise<boolean> {
    const snapshot =
      trigger === "application-start"
        ? await this.ensureChecked()
        : await this.check(trigger);
    const expectedLanguage = language ?? snapshot.language;
    return (
      snapshot.status !== "busy" &&
      snapshot.activeProfileId === profileId &&
      snapshot.language === expectedLanguage &&
      profileSupportsNarrationLanguageV1(profileId, expectedLanguage)
    );
  }

  public isProfileCurrentlyAllowed(profileId: string): boolean | undefined {
    return this.#snapshot.status === "checking"
      ? undefined
      : this.#snapshot.status !== "busy" &&
          this.#snapshot.activeProfileId === profileId &&
          profileSupportsNarrationLanguageV1(
            profileId,
            this.#snapshot.language,
          );
  }

  public isProfileContinuationAllowed(profileId: string): boolean {
    if (
      this.#closed ||
      this.#lastReport === undefined ||
      this.#snapshot.status === "checking" ||
      this.#snapshot.status === "failed" ||
      !profileSupportsNarrationLanguageV1(profileId, this.#snapshot.language)
    )
      return false;
    return matchHardwareProfilesV1({
      report: this.#lastReport,
      registry: this.#registry,
      continuingProfileId: profileId,
    }).profiles.some(
      (profile) =>
        profile.profileId === profileId && profile.state === "compatible",
    );
  }

  public selectLanguage(language: NarrationLanguageV1): Promise<boolean> {
    return this.#saveLanguage(language, () =>
      this.#languagePreferenceRepository.write(language),
    );
  }

  public resetLanguage(): Promise<boolean> {
    return this.#saveLanguage(DEFAULT_NARRATION_LANGUAGE_V2, () =>
      this.#languagePreferenceRepository.reset(),
    );
  }

  async #saveLanguage(
    language: NarrationLanguageV1,
    write: () => Promise<NarrationLanguagePreferenceWriteResult>,
  ): Promise<boolean> {
    if (this.#closed || !this.#snapshot.canPersistLanguage) {
      return false;
    }
    const pending = write();
    this.#pendingLanguageWrite = pending;
    try {
      const result = await pending;
      if (
        this.#closed ||
        this.#pendingLanguageWrite !== pending ||
        result.status !== "saved"
      ) {
        return false;
      }
      this.#applyLanguage(language);
      return true;
    } finally {
      if (this.#pendingLanguageWrite === pending)
        this.#pendingLanguageWrite = undefined;
    }
  }

  #applyLanguage(language: NarrationLanguageV1): void {
    this.#languageSelection = Object.freeze({ status: "ready", language });
    const replacement = this.#snapshot.profiles.find((profile) =>
      admittedForLanguage(profile, language),
    );
    const status = statusFor(
      replacement,
      this.#snapshot.profiles,
      this.#snapshot.status,
    );
    this.#snapshot = Object.freeze({
      ...this.#snapshot,
      status,
      reason: reasonFor(status, this.#snapshot.profiles, language),
      activeProfileId: replacement?.profileId,
      language,
      languagePreferenceStatus: "ready",
      languageReason:
        replacement === undefined ? "no-profile-for-language" : undefined,
    });
    this.#publish();
  }

  public close(): void {
    this.#closed = true;
    this.#sequence += 1;
    this.#listeners.clear();
  }

  async #runProbe(sequence: number): Promise<HardwareCompatibilitySnapshotV1> {
    const languageSelection = this.#languageSelection;
    let languagePreference: NarrationLanguagePreferenceReadResult | undefined;
    try {
      const [hardware, readLanguagePreference] = await Promise.all([
        this.#detector
          .detect()
          .catch((error: unknown) =>
            error instanceof HostProfileDetectionClientError
              ? error
              : undefined,
          ),
        this.#languagePreferenceRepository.read(),
      ]);
      // Only choices completed during this probe supersede its captured reads.
      // Fresh hardware facts still decide whether the resulting choice is admitted.
      languagePreference =
        this.#languageSelection !== languageSelection
          ? (this.#languageSelection ?? readLanguagePreference)
          : readLanguagePreference;
      if (hardware === undefined) throw new Error("compatibility-unavailable");
      if (hardware instanceof HostProfileDetectionClientError) throw hardware;
      const report = hardware;
      const language = languagePreference.language;
      const matches = matchHardwareProfilesV1({
        report,
        registry: this.#registry,
      });
      const active = matches.profiles.find((profile) =>
        admittedForLanguage(profile, language),
      );
      const status = statusFor(active, matches.profiles);
      const snapshot = Object.freeze({
        status,
        reason: reasonFor(status, matches.profiles, language),
        profiles: matches.profiles,
        activeProfileId: active?.profileId,
        language,
        languagePreferenceStatus: languagePreference.status,
        canPersistLanguage: canPersistPreference(languagePreference),
        languageReason:
          active === undefined ? "no-profile-for-language" : undefined,
      }) satisfies HardwareCompatibilitySnapshotV1;
      if (!this.#closed && sequence === this.#sequence) {
        this.#lastReport = report;
        this.#snapshot = snapshot;
        this.#publish();
      }
      return this.#closed || sequence !== this.#sequence
        ? this.#snapshot
        : snapshot;
    } catch (error) {
      const busy =
        error instanceof HostProfileDetectionClientError &&
        error.code === "host-profile-probe-busy";
      languagePreference =
        this.#languageSelection !== languageSelection
          ? this.#languageSelection
          : languagePreference;
      // Keep the last measurements only for existing playback on contention.
      const snapshot = Object.freeze({
        ...this.#snapshot,
        status: busy ? "busy" : "failed",
        reason: undefined,
        ...(!busy && {
          profiles: Object.freeze([]),
          activeProfileId: undefined,
        }),
        language: languagePreference?.language ?? this.#snapshot.language,
        languagePreferenceStatus:
          languagePreference?.status ?? this.#snapshot.languagePreferenceStatus,
        canPersistLanguage:
          languagePreference === undefined
            ? this.#snapshot.canPersistLanguage
            : canPersistPreference(languagePreference),
        languageReason: busy ? undefined : "no-profile-for-language",
      }) satisfies HardwareCompatibilitySnapshotV1;
      if (!this.#closed && sequence === this.#sequence) {
        if (!busy) this.#lastReport = undefined;
        this.#snapshot = snapshot;
        this.#publish();
      }
      return this.#closed || sequence !== this.#sequence
        ? this.#snapshot
        : snapshot;
    }
  }

  #publish(): void {
    for (const listener of this.#listeners) {
      try {
        listener();
      } catch {
        // Compatibility observers cannot alter the probe or selection.
      }
    }
  }
}
