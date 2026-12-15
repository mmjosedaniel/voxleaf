import type { HostProfileCompatibilityReportV1 } from "@voxleaf/shared";

import { isProtectedPreferenceStatus } from "../persistence/preference-envelope";
import {
  createWebStorageHardwareProfilePreferenceRepository,
  type HardwareProfilePreferenceReadResult,
  type HardwareProfilePreferenceRepository,
} from "../persistence/hardware-profile-preference";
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
  type HardwareProfileMatchResultV1,
  type HardwareProfileMatchV1,
  type HardwareProfileRejectionReasonV1,
} from "./hardware-profile-matcher";
import {
  CHATTERBOX_BILINGUAL_PROFILE_ID,
  EXACT_QWEN_AIDEN_DEVELOPMENT_PROFILE_ID,
  EXACT_QWEN_SERENA_DEVELOPMENT_PROFILE_ID,
  HARDWARE_PROFILE_REGISTRY_V1,
} from "./hardware-profile-registry";
import type { HardwareProfileRegistryEntryV1 } from "./hardware-profile-authority";
import {
  DEFAULT_NARRATION_LANGUAGE_V2,
  type NarrationLanguageV1,
} from "./narration-language";
import { profileSupportsNarrationLanguageV1 } from "./narration-profile-language-registry";
import {
  TtsProcessClient,
  type TtsExactDemoAvailability,
} from "./transport/process-client";

export type HardwareCompatibilityCheckTriggerV1 =
  | "application-start"
  | "before-profile-start"
  | "explicit-recheck"
  | "operating-system-resume";

export type HardwareCompatibilityStatusV1 =
  | "checking"
  | "busy"
  | "compatible"
  | "development-only"
  | "unavailable"
  | "unknown"
  | "failed";

export type HardwareCompatibilityPreferenceStatusV1 =
  HardwareProfilePreferenceReadResult["status"] | "stale" | "used";

export type HardwareCompatibilitySelectionSourceV1 =
  "native-development-gate" | "preference" | "recommendation";

export type NarrationLanguageCompatibilityReasonV1 =
  "no-profile-for-language" | undefined;

export interface HardwareCompatibilitySnapshotV1 {
  readonly status: HardwareCompatibilityStatusV1;
  readonly reason: HardwareProfileRejectionReasonV1 | undefined;
  readonly profiles: readonly HardwareProfileMatchV1[];
  readonly activeProfileId: string | undefined;
  readonly selectionSource: HardwareCompatibilitySelectionSourceV1 | undefined;
  readonly preferenceStatus: HardwareCompatibilityPreferenceStatusV1;
  readonly fallbackAvailable: boolean;
  readonly canPersistSelection: boolean;
  readonly language: NarrationLanguageV1;
  readonly languagePreferenceStatus: NarrationLanguagePreferenceReadResult["status"];
  readonly canPersistLanguage: boolean;
  readonly languageReason: NarrationLanguageCompatibilityReasonV1;
}

/**
 * Acquisition has a deliberately narrower presentation gate than narration
 * selection. It is based on the exact Chatterbox profile result, rather than
 * the currently selected profile, so a compatible Piper selection does not
 * hide an eligible optional download.
 */
export interface ChatterboxAcquisitionPresentationV1 {
  readonly allowed: boolean;
  readonly message: string;
}

export function chatterboxAcquisitionPresentation(
  snapshot: HardwareCompatibilitySnapshotV1,
): ChatterboxAcquisitionPresentationV1 {
  if (snapshot.status === "busy") {
    return Object.freeze({
      allowed: false,
      message:
        "Another compatibility check is in progress. Try again when it finishes.",
    });
  }
  if (snapshot.status === "checking") {
    return Object.freeze({
      allowed: false,
      message: "Checking whether this device can run Chatterbox.",
    });
  }
  if (snapshot.status === "failed") {
    return Object.freeze({
      allowed: false,
      message:
        "Chatterbox compatibility could not be checked. Recheck device compatibility.",
    });
  }
  const chatterbox = snapshot.profiles.find(
    (profile) => profile.profileId === CHATTERBOX_BILINGUAL_PROFILE_ID,
  );
  if (
    chatterbox?.state === "compatible" &&
    chatterbox.supportState === "supported"
  ) {
    return Object.freeze({ allowed: true, message: "" });
  }
  if (chatterbox?.state === "incompatible") {
    return Object.freeze({
      allowed: false,
      message:
        "This device does not currently meet the Chatterbox requirements. Recheck device compatibility after its available resources change.",
    });
  }
  return Object.freeze({
    allowed: false,
    message:
      "Chatterbox compatibility is not established. Recheck device compatibility.",
  });
}

export interface HardwareProfileDetectionPort {
  detect(): Promise<HostProfileCompatibilityReportV1>;
}

export interface HardwareDevelopmentGatePort {
  exactDemoAvailability(): Promise<TtsExactDemoAvailability>;
}

export interface HardwareProfileCompatibilityDependencies {
  readonly detector?: HardwareProfileDetectionPort;
  readonly developmentGate?: HardwareDevelopmentGatePort;
  readonly preferenceRepository?: HardwareProfilePreferenceRepository;
  readonly languagePreferenceRepository?: NarrationLanguagePreferenceRepository;
  readonly registry?: readonly HardwareProfileRegistryEntryV1[];
}

const INITIAL_SNAPSHOT: HardwareCompatibilitySnapshotV1 = Object.freeze({
  status: "checking",
  reason: undefined,
  profiles: Object.freeze([]),
  activeProfileId: undefined,
  selectionSource: undefined,
  preferenceStatus: "missing",
  fallbackAvailable: false,
  canPersistSelection: true,
  language: DEFAULT_NARRATION_LANGUAGE_V2,
  languagePreferenceStatus: "missing",
  canPersistLanguage: true,
  languageReason: undefined,
});

function preferenceInput(
  result: HardwareProfilePreferenceReadResult,
): string | undefined {
  return result.status === "ready" ? result.profileId : undefined;
}

function preferenceStatus(
  result: HardwareProfilePreferenceReadResult,
  matches: HardwareProfileMatchResultV1,
): HardwareCompatibilityPreferenceStatusV1 {
  if (result.status !== "ready") {
    return result.status;
  }
  return matches.preferenceState;
}

function canPersistPreference(
  preference:
    HardwareProfilePreferenceReadResult | NarrationLanguagePreferenceReadResult,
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
  if (active?.supportState === "development-only") {
    return "development-only";
  }
  if (active?.supportState === "supported") {
    return "compatible";
  }
  return profiles.some((profile) => profile.state === "unknown")
    ? "unknown"
    : "unavailable";
}

function reasonFor(
  status: HardwareCompatibilityStatusV1,
  matches: HardwareProfileMatchResultV1,
): HardwareProfileRejectionReasonV1 | undefined {
  if (status === "compatible" || status === "development-only") {
    return undefined;
  }
  const relevant =
    matches.profiles.find(
      (profile) =>
        profile.supportState === "supported" && profile.state !== "compatible",
    ) ??
    matches.profiles.find(
      (profile) =>
        profile.supportState === "development-only" &&
        profile.state !== "compatible",
    ) ??
    matches.profiles.find((profile) => profile.state !== "compatible");
  return relevant?.reason;
}

export function admittedForLanguage(
  profile: HardwareProfileMatchV1,
  language: NarrationLanguageV1,
): boolean {
  return (
    profileSupportsNarrationLanguageV1(profile.profileId, language) &&
    profile.state === "compatible" &&
    (profile.supportState === "supported" ||
      profile.supportState === "development-only")
  );
}

export function canSelectNarrationProfile(
  snapshot: HardwareCompatibilitySnapshotV1,
  profileId: string,
): boolean {
  return (
    snapshot.status !== "busy" &&
    snapshot.canPersistSelection &&
    snapshot.preferenceStatus !== "unavailable" &&
    snapshot.profiles.some(
      (profile) =>
        profile.profileId === profileId &&
        admittedForLanguage(profile, snapshot.language),
    )
  );
}

function chooseActiveProfile(
  matches: HardwareProfileMatchResultV1,
  language: NarrationLanguageV1,
): Readonly<{
  profileId: string | undefined;
  source: HardwareCompatibilitySelectionSourceV1 | undefined;
}> {
  if (
    matches.selectedProfileId !== undefined &&
    matches.profiles.some(
      (profile) =>
        profile.profileId === matches.selectedProfileId &&
        admittedForLanguage(profile, language),
    )
  ) {
    return Object.freeze({
      profileId: matches.selectedProfileId,
      source: "preference",
    });
  }
  if (
    matches.recommendedProfileId !== undefined &&
    matches.profiles.some(
      (profile) =>
        profile.profileId === matches.recommendedProfileId &&
        admittedForLanguage(profile, language),
    )
  ) {
    return Object.freeze({
      profileId: matches.recommendedProfileId,
      source: "recommendation",
    });
  }
  const lightweightSupported = matches.profiles.find(
    (profile) =>
      admittedForLanguage(profile, language) &&
      profile.supportState === "supported" &&
      profile.role === "cpu-fallback",
  );
  if (lightweightSupported !== undefined) {
    return Object.freeze({
      profileId: lightweightSupported.profileId,
      source: "recommendation",
    });
  }
  const exactQwenProfileId =
    language === "en"
      ? EXACT_QWEN_AIDEN_DEVELOPMENT_PROFILE_ID
      : EXACT_QWEN_SERENA_DEVELOPMENT_PROFILE_ID;
  if (
    matches.compatibleProfileIds.includes(exactQwenProfileId) &&
    profileSupportsNarrationLanguageV1(exactQwenProfileId, language)
  ) {
    return Object.freeze({
      profileId: exactQwenProfileId,
      source: "native-development-gate",
    });
  }
  return Object.freeze({ profileId: undefined, source: undefined });
}

function chooseReplacementProfile(
  profiles: readonly HardwareProfileMatchV1[],
  currentProfileId: string | undefined,
  language: NarrationLanguageV1,
): HardwareProfileMatchV1 | undefined {
  const current = profiles.find(
    (profile) =>
      profile.profileId === currentProfileId &&
      admittedForLanguage(profile, language),
  );
  if (current !== undefined) {
    return current;
  }
  return (
    profiles.find(
      (profile) =>
        admittedForLanguage(profile, language) &&
        profile.supportState === "supported" &&
        profile.role === "cpu-fallback",
    ) ??
    profiles.find(
      (profile) =>
        admittedForLanguage(profile, language) &&
        profile.supportState === "supported",
    ) ??
    profiles.find((profile) => admittedForLanguage(profile, language))
  );
}

export class HardwareProfileCompatibilityCoordinator {
  readonly #detector: HardwareProfileDetectionPort;
  readonly #developmentGate: HardwareDevelopmentGatePort;
  readonly #preferenceRepository: HardwareProfilePreferenceRepository;
  readonly #languagePreferenceRepository: NarrationLanguagePreferenceRepository;
  readonly #registry: readonly HardwareProfileRegistryEntryV1[];
  readonly #listeners = new Set<() => void>();
  #snapshot = INITIAL_SNAPSHOT;
  #probe: Promise<HardwareCompatibilitySnapshotV1> | undefined;
  #closed = false;
  #sequence = 0;
  #profileSelection: HardwareProfilePreferenceReadResult | undefined;
  #languageSelection: NarrationLanguagePreferenceReadResult | undefined;
  #pendingLanguageWrite:
    Promise<NarrationLanguagePreferenceWriteResult> | undefined;
  #lastReport: HostProfileCompatibilityReportV1 | undefined;
  #lastNativeGate = false;
  #profileWriteActive = false;

  public constructor(
    dependencies: HardwareProfileCompatibilityDependencies = {},
  ) {
    this.#detector = dependencies.detector ?? new HostProfileDetectionClient();
    this.#developmentGate =
      dependencies.developmentGate ?? new TtsProcessClient();
    this.#preferenceRepository =
      dependencies.preferenceRepository ??
      createWebStorageHardwareProfilePreferenceRepository();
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

  public async confirmProviderUnavailable(
    profileId: string,
    language: NarrationLanguageV1,
  ): Promise<boolean> {
    if (
      this.#closed ||
      profileId !== CHATTERBOX_BILINGUAL_PROFILE_ID ||
      this.#snapshot.activeProfileId !== profileId ||
      this.#snapshot.language !== language
    )
      return false;
    const snapshot = this.#snapshot;
    const report = await this.#detector.detect();
    return (
      !this.#closed &&
      this.#snapshot === snapshot &&
      report.probeStatus === "complete" &&
      report.providers.cuda.availability === "unavailable"
    );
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
      !profileSupportsNarrationLanguageV1(profileId, this.#snapshot.language) ||
      (this.#snapshot.selectionSource === "preference" &&
        this.#snapshot.activeProfileId !== profileId)
    )
      return false;
    return matchHardwareProfilesV1({
      report: this.#lastReport,
      registry: this.#registry,
      nativeDevelopmentGate: this.#lastNativeGate,
      continuingProfileId: profileId,
    }).profiles.some(
      (profile) =>
        profile.profileId === profileId && profile.state === "compatible",
    );
  }

  public async selectProfile(
    profileId: string,
    isCurrent?: () => boolean,
  ): Promise<boolean> {
    if (
      this.#closed ||
      this.#profileWriteActive ||
      isCurrent?.() === false ||
      (isCurrent !== undefined &&
        this.#preferenceRepository.writeReversible === undefined) ||
      !canSelectNarrationProfile(this.#snapshot, profileId)
    ) {
      return false;
    }

    this.#profileWriteActive = true;
    try {
      const language = this.#snapshot.language;
      const result = await (isCurrent === undefined
        ? this.#preferenceRepository.write(profileId)
        : this.#preferenceRepository.writeReversible!(profileId));
      if (result.status !== "saved") {
        if (result.status !== "invalid-profile")
          this.#protectProfile(result.status);
        return false;
      }
      const selected = this.#snapshot.profiles.find(
        (profile) =>
          profile.profileId === profileId &&
          admittedForLanguage(profile, this.#snapshot.language),
      );
      if (
        this.#closed ||
        isCurrent?.() === false ||
        language !== this.#snapshot.language ||
        selected === undefined
      ) {
        if (isCurrent !== undefined && result.restore?.().status !== "saved") {
          this.#protectProfile("unavailable");
        }
        return false;
      }
      this.#profileSelection = Object.freeze({ status: "ready", profileId });
      this.#snapshot = Object.freeze({
        ...this.#snapshot,
        status: statusFor(
          selected,
          this.#snapshot.profiles,
          this.#snapshot.status,
        ),
        reason: undefined,
        activeProfileId: profileId,
        selectionSource: "preference",
        preferenceStatus: "used",
      });
      this.#publish();
      return true;
    } finally {
      this.#profileWriteActive = false;
    }
  }

  #protectProfile(
    status: "unavailable" | "over-limit" | "unsupported-version",
  ): void {
    if (this.#closed) return;
    // A probe that read before the failed write cannot unlock the preference.
    this.#profileSelection = Object.freeze({ status });
    this.#snapshot = Object.freeze({
      ...this.#snapshot,
      canPersistSelection: false,
      preferenceStatus: status,
    });
    this.#publish();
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
    const replacement = chooseReplacementProfile(
      this.#snapshot.profiles,
      this.#snapshot.activeProfileId,
      language,
    );
    const status = statusFor(
      replacement,
      this.#snapshot.profiles,
      this.#snapshot.status,
    );
    this.#snapshot = Object.freeze({
      ...this.#snapshot,
      status,
      reason:
        status === "compatible" || status === "development-only"
          ? undefined
          : this.#snapshot.reason,
      activeProfileId: replacement?.profileId,
      selectionSource:
        replacement === undefined
          ? undefined
          : replacement.profileId !== this.#snapshot.activeProfileId
            ? "recommendation"
            : this.#snapshot.selectionSource,
      fallbackAvailable: this.#snapshot.profiles.some(
        (profile) =>
          profile.supportState === "supported" &&
          profile.role === "cpu-fallback" &&
          admittedForLanguage(profile, language),
      ),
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
    const profileSelection = this.#profileSelection;
    const languageSelection = this.#languageSelection;
    let preference: HardwareProfilePreferenceReadResult | undefined;
    let languagePreference: NarrationLanguagePreferenceReadResult | undefined;
    try {
      const [hardware, readPreference, readLanguagePreference] =
        await Promise.all([
          Promise.all([
            this.#detector.detect(),
            this.#developmentGate.exactDemoAvailability(),
          ]).catch((error: unknown) =>
            error instanceof HostProfileDetectionClientError
              ? error
              : undefined,
          ),
          this.#preferenceRepository.read(),
          this.#languagePreferenceRepository.read(),
        ]);
      // Only choices completed during this probe supersede its captured reads.
      // Fresh hardware facts still decide whether the resulting choice is admitted.
      preference =
        this.#profileSelection !== profileSelection
          ? (this.#profileSelection ?? readPreference)
          : readPreference;
      languagePreference =
        this.#languageSelection !== languageSelection
          ? (this.#languageSelection ?? readLanguagePreference)
          : readLanguagePreference;
      if (hardware === undefined) throw new Error("compatibility-unavailable");
      if (hardware instanceof HostProfileDetectionClientError) throw hardware;
      const [report, nativeGate] = hardware;
      const language = languagePreference.language;
      const preferredProfileId = preferenceInput(preference);
      const matches = matchHardwareProfilesV1({
        report,
        registry: this.#registry,
        nativeDevelopmentGate: nativeGate === "available",
        ...(preferredProfileId === undefined ? {} : { preferredProfileId }),
      });
      const choice = chooseActiveProfile(matches, language);
      const active =
        choice.profileId === undefined
          ? undefined
          : matches.profiles.find(
              (profile) => profile.profileId === choice.profileId,
            );
      const status = statusFor(active, matches.profiles);
      const snapshot = Object.freeze({
        status,
        reason: reasonFor(status, matches),
        profiles: matches.profiles,
        activeProfileId: choice.profileId,
        selectionSource: choice.source,
        preferenceStatus: preferenceStatus(preference, matches),
        fallbackAvailable:
          matches.fallbackAvailable &&
          matches.profiles.some(
            (profile) =>
              profile.role === "cpu-fallback" &&
              admittedForLanguage(profile, language),
          ),
        canPersistSelection: canPersistPreference(preference),
        language,
        languagePreferenceStatus: languagePreference.status,
        canPersistLanguage: canPersistPreference(languagePreference),
        languageReason:
          choice.profileId === undefined
            ? "no-profile-for-language"
            : undefined,
      }) satisfies HardwareCompatibilitySnapshotV1;
      if (!this.#closed && sequence === this.#sequence) {
        this.#lastReport = report;
        this.#lastNativeGate = nativeGate === "available";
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
      // A failed preference rollback stays protected until a successful probe.
      const snapshot = Object.freeze({
        ...this.#snapshot,
        status: busy ? "busy" : "failed",
        reason: undefined,
        ...(!busy && {
          profiles: Object.freeze([]),
          activeProfileId: undefined,
          selectionSource: undefined,
          fallbackAvailable: false,
        }),
        preferenceStatus:
          !this.#snapshot.canPersistSelection ||
          (busy &&
            preference?.status === "ready" &&
            this.#snapshot.preferenceStatus === "used")
            ? this.#snapshot.preferenceStatus
            : (preference?.status ?? this.#snapshot.preferenceStatus),
        canPersistSelection:
          this.#snapshot.canPersistSelection &&
          (preference === undefined || canPersistPreference(preference)),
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
