import type {
  NarrationPreparationFailureDetail,
  NarrationPreparationProfileId,
  NarrationPreparationResult,
  OpenedPublication,
  PreparedNarrationSegment,
} from "@voxleaf/epub";
import {
  decodeNarrationSegmentV1,
  type LocatorRangeV1,
  type NarrationSegmentV1,
  type ReadingLocatorV1,
} from "@voxleaf/shared";

import { sameBookIdentity } from "../publication/book-identity";
import type {
  NarrationPlacementRequest,
  ReaderNavigationSettlement,
  ReaderPlacementRequest,
} from "../reader/reader-navigation";
import {
  AdaptiveBufferScheduler,
  type AdaptiveBufferAudioUnitSource,
  type AdaptiveBufferSchedulerAction,
  type AdaptiveBufferStartMode,
  type AdaptiveBufferWorkIdentity,
} from "./adaptive-buffer-scheduler";
import { ADAPTIVE_BUFFER_AUTHORITY_V1 } from "./adaptive-buffer-authority";
import {
  AdaptivePreparationEstimator,
  createAdaptivePreparationUiState,
  type AdaptivePreparationUiState,
} from "./adaptive-preparation";
import {
  AdaptivePcmPlayer,
  PcmPlaybackError,
  WebAudioPcmPlaybackBackend,
  type AdaptivePcmAudibleProgressObservation,
  type PlaybackRateTransition,
} from "./pcm-playback";
import {
  TtsProcessClient,
  TtsProcessClientError,
  type TtsExactDemoAvailability,
  type TtsGenerationScope,
  type TtsProcessClientObservation,
  type TtsProfileCheck,
} from "./process-client";
import {
  CHATTERBOX_BILINGUAL_PROFILE_ID,
  EXACT_QWEN_SERENA_DEVELOPMENT_PROFILE_ID,
  PIPER_CPU_FALLBACK_PROFILE_ID,
  PIPER_ENGLISH_CPU_PROFILE_ID,
} from "./hardware-profile-registry";
import type { HardwareCompatibilityStatusV1 } from "./hardware-profile-compatibility";
import {
  DEFAULT_NARRATION_LANGUAGE_V2,
  type NarrationLanguageV1,
} from "./narration-language";
import { isProtectedPreferenceStatus } from "../persistence/preference-envelope";
import {
  createWebStorageNarrationStartPreferenceRepository,
  DEFAULT_NARRATION_START_PREFERENCE_V1,
  type NarrationStartPreferenceReadResult,
  type NarrationStartPreferenceRepository,
} from "../persistence/narration-start-preference";
import {
  createWebStorageNarrationPlaybackPreferenceRepository,
  DEFAULT_NARRATION_PLAYBACK_RATE_PERCENT_V1,
  type NarrationPlaybackPreferenceReadResult,
  type NarrationPlaybackPreferenceRepository,
} from "../persistence/narration-playback-preference";
import type { NarrationPlaybackRatePercentV3 } from "./narration-playback-rate";
import {
  HARDWARE_PROFILE_AUTHORITY_V1,
  type RecoveryFailureCodeV1,
} from "./hardware-profile-authority";
import {
  OperationalRecoveryController,
  type OperationalRecoverySnapshotV1,
} from "./operational-recovery";
import { PlaybackEpisodeMetrics } from "./playback-episode-metrics";
import { playbackTransitionPauseMsForPreparedSegment } from "./playback-transition-policy";

const TICK_INTERVAL_MS = 250;
const PREPARED_BATCH_SEGMENT_LIMIT = 8;
const NAVIGATION_BOUNDARY_LIMIT = 64;
const PIPER_SPEAKABLE_CONTENT = /[\p{L}\p{N}\p{Sc}%‰ºª°]/u;

function isPiperSpeakableSegment(segment: PreparedNarrationSegment): boolean {
  return PIPER_SPEAKABLE_CONTENT.test(segment.text);
}

function isPiperProfile(profileId: string): boolean {
  return (
    profileId === PIPER_CPU_FALLBACK_PROFILE_ID ||
    profileId === PIPER_ENGLISH_CPU_PROFILE_ID
  );
}

function isChatterboxProfile(profileId: string): boolean {
  return profileId === CHATTERBOX_BILINGUAL_PROFILE_ID;
}

function preparationProfile(profileId: string): NarrationPreparationProfileId {
  if (isPiperProfile(profileId)) return "narration-piper-v2";
  if (isChatterboxProfile(profileId)) return "narration-chatterbox-v1";
  return "narration-bilingual-v2";
}

export type ProductNarrationFailureCode =
  | "audio-playback-failed"
  | "narration-preparation-failed"
  | "tts-profile-unavailable"
  | "tts-service-failed";

export type ProductNarrationCloseOutcome =
  "contained" | "failed" | { readonly profileChecksRetired: Promise<void> };

export interface ProductNarrationMetrics {
  readonly commandToAudibleMs: number | undefined;
  readonly initialPlaybackLeadMs?: number | null;
  readonly activeRefillIndex?: number | undefined;
  readonly refillPlaybackIndex?: number | undefined;
  readonly lastCompletedRefill?:
    { readonly index: number; readonly elapsedMs: number } | undefined;
  readonly lastPlaybackRateTransition?: PlaybackRateTransition | undefined;
  readonly activeSynthesisIndex?: number | undefined;
  readonly stopIndex?: number;
  readonly lastStopCancellation?: ProductNarrationStopCancellation | undefined;
  readonly bufferingMs: number;
  readonly intentionalWaitMs: number;
  readonly playbackMs: number;
  readonly underrunCount: number;
  readonly acceptedAudioUnitCount: number;
  readonly acceptedAudioSampleFrames: number;
  readonly retainedAudioUnitCount: number;
  readonly discardedAudioUnitCount: number;
}

interface ProductNarrationStopCancellation {
  readonly stopIndex: number;
  readonly synthesisIndex: number;
  readonly elapsedMs: number;
}

export interface ProductNarrationSnapshot {
  readonly availability:
    | "checking"
    | "busy"
    | "check-cancelled"
    | "check-failed"
    | "check-timeout"
    | TtsExactDemoAvailability;
  readonly profileCleanupPending?: boolean;
  readonly profileId: string;
  readonly language: NarrationLanguageV1;
  readonly selection: AdaptiveBufferStartMode;
  readonly startPreferenceStatus:
    "loading" | NarrationStartPreferenceReadResult["status"];
  readonly canPersistStartPreference: boolean;
  readonly playbackRatePercent: NarrationPlaybackRatePercentV3;
  readonly playbackRateFallback?: boolean;
  readonly playbackPreferenceStatus:
    "loading" | NarrationPlaybackPreferenceReadResult["status"];
  readonly canPersistPlaybackPreference: boolean;
  readonly state: AdaptivePreparationUiState | undefined;
  readonly failure: ProductNarrationFailureCode | undefined;
  readonly preparationFailure: NarrationPreparationFailureDetail | undefined;
  readonly hasConfirmedRendering: boolean;
  readonly metrics: ProductNarrationMetrics;
  readonly serviceState: TtsProcessClientObservation["state"];
  readonly navigation: ProductNarrationNavigationSnapshot;
  readonly recovery: OperationalRecoverySnapshotV1;
}

export type ProductNarrationAudibleProgressObservation =
  AdaptivePcmAudibleProgressObservation;

export type ProductNarrationPlayIntent = "inactive" | "paused" | "playing";

export interface ProductNarrationNavigationSnapshot {
  readonly canStart?: boolean;
  /** Paused navigation without a live player needs fresh admission on Resume. */
  readonly resumeRequiresStart?: boolean;
  readonly playIntent: ProductNarrationPlayIntent;
  readonly settling: boolean;
  readonly canGoPrevious: boolean;
  readonly canGoNext: boolean;
  readonly feedback?: string;
}

export type ProductNarrationNavigationEvent =
  | "chapter-navigation"
  | "explicit-visual-navigation"
  | "next-segment"
  | "previous-segment";

export interface ProductNarrationServiceClient extends AdaptiveBufferAudioUnitSource {
  exactDemoAvailability(): Promise<TtsExactDemoAvailability>;
  beginProfileCheck(profileId: string): TtsProfileCheck;
  observe(): TtsProcessClientObservation;
  start(
    profileId?: string,
    language?: NarrationLanguageV1,
  ): Promise<TtsProcessClientObservation>;
  prepare(): Promise<TtsProcessClientObservation>;
  synthesize(segment: unknown): Promise<{
    readonly sampleCountSamples: number;
  }>;
  cancel(scope: TtsGenerationScope): Promise<void>;
  shutdown(): Promise<void>;
}

export interface ProductNarrationClock {
  readonly nowMs: number;
}

export interface ProductNarrationProfileCompatibility {
  observe?(): { readonly status: HardwareCompatibilityStatusV1 };
  subscribe?(listener: () => void): () => void;
  /** Settle the initial host/preference probe without starting a model. */
  ensureChecked?(): Promise<unknown>;
  check?(trigger: "before-profile-start"): Promise<unknown>;
  activeProfileId?(): string | undefined;
  activeLanguage?(): NarrationLanguageV1;
  isProfileCurrentlyAllowed(profileId: string): boolean | undefined;
  confirmProviderUnavailable?(
    profileId: string,
    language: NarrationLanguageV1,
  ): Promise<boolean>;
  isProfileContinuationAllowed?(profileId: string): boolean;
  isProfileStartAllowed(
    profileId: string,
    trigger: "application-start" | "before-profile-start",
    language?: NarrationLanguageV1,
  ): Promise<boolean>;
}

export interface ProductNarrationCoordinatorDependencies {
  readonly client?: ProductNarrationServiceClient;
  readonly clock?: ProductNarrationClock;
  readonly profileCompatibility?: ProductNarrationProfileCompatibility;
  readonly startPreferenceRepository?: NarrationStartPreferenceRepository;
  readonly playbackPreferenceRepository?: NarrationPlaybackPreferenceRepository;
  readonly createPlayer?: (
    scheduler: AdaptiveBufferScheduler,
  ) => AdaptivePcmPlayer;
  readonly createIdentifier?: (
    kind: "generation" | "segment" | "session",
    sequence: number,
  ) => string;
  readonly setInterval?: (callback: () => void, intervalMs: number) => unknown;
  readonly clearInterval?: (handle: unknown) => void;
}

export class ProductNarrationRecoveryError extends Error {
  public readonly recoveryCode: RecoveryFailureCodeV1;

  public constructor(recoveryCode: RecoveryFailureCodeV1) {
    super("Local narration recovery failed.");
    this.name = "ProductNarrationRecoveryError";
    this.recoveryCode = recoveryCode;
  }
}

type PreparedSegmentEntry = Readonly<{
  contract: NarrationSegmentV1;
  prepared: PreparedNarrationSegment;
}>;

interface PendingNavigation {
  readonly revision: number;
  readonly event: ProductNarrationNavigationEvent;
  readonly priorIntent: Exclude<ProductNarrationPlayIntent, "inactive">;
  readonly stop: Promise<void>;
  readonly restart: boolean;
  target: ReadingLocatorV1 | undefined;
}

interface PumpOperation {
  promise?: Promise<void>;
  startPreflight: boolean;
}

function defaultIdentifier(
  kind: "generation" | "segment" | "session",
  sequence: number,
): string {
  return `${kind}:${globalThis.crypto.randomUUID()}:${String(sequence)}`;
}

function sameLocator(left: ReadingLocatorV1, right: ReadingLocatorV1): boolean {
  return (
    sameBookIdentity(left.bookIdentity, right.bookIdentity) &&
    left.spineItemId === right.spineItemId &&
    left.spineItemIndex === right.spineItemIndex &&
    left.anchor.kind === right.anchor.kind &&
    left.anchor.formatVersion === right.anchor.formatVersion &&
    left.anchor.value === right.anchor.value &&
    left.anchor.anchorIndex === right.anchor.anchorIndex &&
    left.textOffsetCodePoints === right.textOffsetCodePoints
  );
}

function compareLocatorPosition(
  left: ReadingLocatorV1,
  right: ReadingLocatorV1,
): number {
  if (left.spineItemIndex !== right.spineItemIndex) {
    return left.spineItemIndex - right.spineItemIndex;
  }
  if (left.anchor.anchorIndex !== right.anchor.anchorIndex) {
    return left.anchor.anchorIndex - right.anchor.anchorIndex;
  }
  return left.textOffsetCodePoints - right.textOffsetCodePoints;
}

function sameRange(left: LocatorRangeV1, right: LocatorRangeV1): boolean {
  return (
    sameLocator(left.start, right.start) && sameLocator(left.end, right.end)
  );
}

function containsLocator(
  range: LocatorRangeV1,
  locator: ReadingLocatorV1,
): boolean {
  return (
    compareLocatorPosition(range.start, locator) <= 0 &&
    compareLocatorPosition(locator, range.end) < 0
  );
}

function isPreparationSuccess(
  result: NarrationPreparationResult,
): result is Extract<
  NarrationPreparationResult,
  { status: "batch" | "complete" }
> {
  return result.status === "batch" || result.status === "complete";
}

function isActivePhase(state: AdaptivePreparationUiState | undefined): boolean {
  return (
    state !== undefined &&
    !["complete", "failed", "stopped"].includes(state.phase)
  );
}

function classifyOperationalFailure(
  productCode: ProductNarrationFailureCode,
  action: "playback" | "prepare-service" | "start-service" | "synthesize",
  error: unknown,
): RecoveryFailureCodeV1 {
  if (error instanceof ProductNarrationRecoveryError) {
    return error.recoveryCode;
  }
  if (productCode === "audio-playback-failed" || action === "playback") {
    return "playback-failed";
  }
  if (productCode === "tts-profile-unavailable") {
    return "provider-unavailable";
  }
  if (error instanceof TtsProcessClientError) {
    if (error.code === "tts-service-resource-limit") {
      return "resource-exhausted";
    }
    if (
      error.code === "tts-service-invalid-input" ||
      error.code === "tts-service-invalid-response" ||
      error.code === "tts-service-invalid-state" ||
      error.code === "tts-service-protocol-rejected"
    ) {
      return "protocol-failed";
    }
  }
  if (action === "start-service") {
    return "model-load-failed";
  }
  if (action === "prepare-service") {
    return "model-warm-failed";
  }
  return "service-crashed";
}

export class ProductNarrationCoordinator {
  readonly #publication: OpenedPublication;
  readonly #client: ProductNarrationServiceClient;
  readonly #clock: ProductNarrationClock;
  readonly #profileCompatibility:
    ProductNarrationProfileCompatibility | undefined;
  readonly #startPreferenceRepository: NarrationStartPreferenceRepository;
  readonly #playbackPreferenceRepository: NarrationPlaybackPreferenceRepository;
  readonly #createPlayer: (
    scheduler: AdaptiveBufferScheduler,
  ) => AdaptivePcmPlayer;
  readonly #createIdentifier: ProductNarrationCoordinatorDependencies["createIdentifier"];
  readonly #setInterval: NonNullable<
    ProductNarrationCoordinatorDependencies["setInterval"]
  >;
  readonly #clearInterval: NonNullable<
    ProductNarrationCoordinatorDependencies["clearInterval"]
  >;
  readonly #listeners = new Set<() => void>();
  readonly #audibleProgressListeners = new Set<
    (observation: ProductNarrationAudibleProgressObservation) => void
  >();
  readonly #navigationListeners = new Set<
    (request: NarrationPlacementRequest) => void
  >();
  readonly #estimator = new AdaptivePreparationEstimator();
  readonly #recovery = new OperationalRecoveryController();
  readonly #prepared = new Map<string, PreparedSegmentEntry>();
  #pendingSceneBoundary = false;
  readonly #knownBoundaries: LocatorRangeV1[] = [];
  readonly #knownPredecessors: {
    previous: LocatorRangeV1;
    next: LocatorRangeV1;
  }[] = [];
  #lastPreparedBoundary: LocatorRangeV1 | undefined;
  #playbackRateFallback = false;
  #handledPlaybackRateFallback = 0;
  #playbackPreferenceRevision = 0;
  #segmentationContext: string | undefined;
  #availability: ProductNarrationSnapshot["availability"] = "checking";
  #unsubscribeCompatibility: (() => void) | undefined;
  #availabilityRevision = 0;
  #observingAvailability = false;
  readonly #profileChecks = new Map<
    "availability" | "start",
    TtsProfileCheck
  >();
  readonly #retiringChecks = new Set<Promise<void>>();
  #overdueProfileChecks = 0;
  #resolveClosedChecks: (() => void) | undefined;
  #configurationChanges = 0;
  #profileId = EXACT_QWEN_SERENA_DEVELOPMENT_PROFILE_ID;
  #language = DEFAULT_NARRATION_LANGUAGE_V2;
  #selection: AdaptiveBufferStartMode = DEFAULT_NARRATION_START_PREFERENCE_V1;
  #startPreferenceStatus: ProductNarrationSnapshot["startPreferenceStatus"] =
    "loading";
  #startPreferenceHydration: Promise<void> | undefined;
  #playbackRatePercent: NarrationPlaybackRatePercentV3 =
    DEFAULT_NARRATION_PLAYBACK_RATE_PERCENT_V1;
  #playbackPreferenceStatus: ProductNarrationSnapshot["playbackPreferenceStatus"] =
    "loading";
  #playbackPreferenceHydration: Promise<void> | undefined;
  #activeLocator: ReadingLocatorV1;
  #visibleLocator: ReadingLocatorV1;
  #attemptedStartLocator: ReadingLocatorV1;
  #latestHeardLocator: ReadingLocatorV1 | undefined;
  #audibleRange: LocatorRangeV1 | undefined;
  #playIntent: ProductNarrationPlayIntent = "inactive";
  #resumePreflightToken: number | undefined;
  #readerPlacementAvailable = true;
  #readerPlacementPending = false;
  #readerPlacementRequest: ReaderPlacementRequest | undefined;
  #readerPlacementSuperseded = false;
  #navigationFeedback: string | undefined;
  #pendingNavigation: PendingNavigation | undefined;
  #navigationRevision = 0;
  #pausedNavigationState: AdaptivePreparationUiState | undefined;
  #continuation: ReadingLocatorV1 | undefined;
  #identity: AdaptiveBufferWorkIdentity | undefined;
  #scheduler: AdaptiveBufferScheduler | undefined;
  #player: AdaptivePcmPlayer | undefined;
  #volumePercent: number =
    ADAPTIVE_BUFFER_AUTHORITY_V1.playback.defaultVolumePercent;
  #playerAudibleUnsubscribe: (() => void) | undefined;
  #operation: PumpOperation | undefined;
  #stopOperation: Promise<void> | undefined;
  #recoveryResetPending = false;
  #recoveryOperation: Promise<void> | undefined;
  #tickHandle: unknown;
  #closed = false;
  #closeOperation: Promise<ProductNarrationCloseOutcome> | undefined;
  #runToken = 0;
  #nextSequence = 0;
  #activeScope: TtsGenerationScope | undefined;
  #synthesisIndex = 0;
  #stopIndex = 0;
  #lastStopCancellation: ProductNarrationStopCancellation | undefined;
  #preparationAbort: AbortController | undefined;
  #failure: ProductNarrationFailureCode | undefined;
  #preparationFailure: NarrationPreparationFailureDetail | undefined;
  #terminalState: AdaptivePreparationUiState | undefined;
  #snapshot: ProductNarrationSnapshot;
  #hasConfirmedRendering = false;
  #commandStartedAtMs: number | undefined;
  #commandToAudibleMs: number | undefined;
  readonly #episodeMetrics = new PlaybackEpisodeMetrics();
  #acceptedAudioUnitCount = 0;
  #acceptedAudioSampleFrames = 0;

  public constructor(
    publication: OpenedPublication,
    initialLocator: ReadingLocatorV1,
    dependencies: ProductNarrationCoordinatorDependencies = {},
  ) {
    this.#publication = publication;
    this.#activeLocator = initialLocator;
    this.#visibleLocator = initialLocator;
    this.#attemptedStartLocator = initialLocator;
    this.#client = dependencies.client ?? new TtsProcessClient();
    this.#profileCompatibility = dependencies.profileCompatibility;
    this.#startPreferenceRepository =
      dependencies.startPreferenceRepository ??
      createWebStorageNarrationStartPreferenceRepository();
    this.#playbackPreferenceRepository =
      dependencies.playbackPreferenceRepository ??
      createWebStorageNarrationPlaybackPreferenceRepository();
    this.#clock =
      dependencies.clock ??
      Object.freeze({
        get nowMs() {
          return Math.floor(performance.now());
        },
      });
    this.#createPlayer =
      dependencies.createPlayer ??
      ((scheduler) =>
        new AdaptivePcmPlayer(scheduler, new WebAudioPcmPlaybackBackend()));
    this.#createIdentifier = dependencies.createIdentifier ?? defaultIdentifier;
    this.#setInterval =
      dependencies.setInterval ??
      ((callback, intervalMs) => globalThis.setInterval(callback, intervalMs));
    this.#clearInterval =
      dependencies.clearInterval ??
      ((handle) => globalThis.clearInterval(handle as number));
    this.#snapshot = this.#createSnapshot();
  }

  public subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  public observe(): ProductNarrationSnapshot {
    return this.#snapshot;
  }

  public beginConfigurationChange(): () => void {
    this.#configurationChanges += 1;
    this.#publish();
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.#configurationChanges -= 1;
      this.#publish();
    };
  }

  public isHealthyLoadedProfile(profileId: string): boolean {
    return (
      !this.#closed &&
      this.#configurationChanges === 0 &&
      profileId === this.#profileId &&
      this.#scheduler !== undefined &&
      this.#recovery.observe().phase === "operational" &&
      ["ready", "generating"].includes(this.#client.observe().state) &&
      (this.#profileCompatibility?.activeLanguage?.() ??
        DEFAULT_NARRATION_LANGUAGE_V2) === this.#language &&
      this.#profileCompatibility?.isProfileContinuationAllowed?.(profileId) ===
        true
    );
  }

  public subscribeAudibleProgress(
    listener: (observation: ProductNarrationAudibleProgressObservation) => void,
  ): () => void {
    this.#audibleProgressListeners.add(listener);
    return () => {
      this.#audibleProgressListeners.delete(listener);
    };
  }

  public subscribeNavigationRequests(
    listener: (request: NarrationPlacementRequest) => void,
  ): () => void {
    this.#navigationListeners.add(listener);
    return () => {
      this.#navigationListeners.delete(listener);
    };
  }

  #pendingAdmission(): "checking" | "busy" | undefined {
    const status = this.#profileCompatibility?.observe?.().status;
    return status === "checking" || status === "busy" ? status : undefined;
  }

  #currentAvailability(): ProductNarrationSnapshot["availability"] {
    if (this.#configurationChanges > 0 || this.#recoveryResetPending)
      return "checking";
    // Fresh starts include replacing a loaded run. Keep its configuration
    // result intact so playback and loaded Resume can continue.
    if (
      this.#availability === "checking" ||
      this.#availability === "busy" ||
      (this.#availability === "available" &&
        this.#recovery.observe().phase === "operational")
    )
      return this.#pendingAdmission() ?? this.#availability;
    // Restart must preserve its attempt until the profile is admitted.
    if (
      this.#recovery.observe().canRecover &&
      this.#profileCompatibility?.observe !== undefined
    ) {
      const pending = this.#pendingAdmission();
      if (pending !== undefined) return pending;
      if (
        !this.#profileCompatibility.isProfileCurrentlyAllowed(this.#profileId)
      )
        return "unavailable";
    }
    return this.#availability;
  }

  async #checkProfile(
    profileId: string,
    owner: "availability" | "start",
  ): Promise<ProductNarrationSnapshot["availability"]> {
    const check = this.#client.beginProfileCheck(profileId);
    this.#profileChecks.set(owner, check);
    try {
      return await check.result;
    } catch (error) {
      if (error instanceof TtsProcessClientError) {
        if (error.code === "tts-service-busy") return "busy";
        if (error.code === "tts-service-cancelled") return "check-cancelled";
        if (error.code === "tts-service-timeout") return "check-timeout";
      }
      return "check-failed";
    } finally {
      if (this.#profileChecks.get(owner) === check)
        this.#profileChecks.delete(owner);
    }
  }

  #cleanupDeadline(): number {
    return (
      this.#clock.nowMs +
      HARDWARE_PROFILE_AUTHORITY_V1.cleanup.finalCleanupMaximumMs
    );
  }

  #cancelProfileChecks(deadline: number, availabilityOnly = false): void {
    for (const [owner, check] of this.#profileChecks) {
      if (availabilityOnly && owner !== "availability") continue;
      this.#profileChecks.delete(owner);
      const retirement = check.cancel();
      const cleanup = this.#withinCleanupDeadline(
        retirement,
        deadline,
        "cancellation-timeout",
      ).catch(() => {
        // Count only overdue checks. A later voice's success says nothing
        // about this ticket, and no ticket history is retained here.
        this.#overdueProfileChecks++;
        if (!this.#closed) this.#publish();
        void retirement.then(
          () => {
            if (--this.#overdueProfileChecks !== 0) return;
            this.#resolveClosedChecks?.();
            if (!this.#closed) this.#publish();
          },
          () => undefined,
        );
      });
      this.#retiringChecks.add(cleanup);
      const release = () => this.#retiringChecks.delete(cleanup);
      void cleanup.then(release, release);
    }
  }

  public async checkAvailability(): Promise<void> {
    if (this.#closed || this.#availability !== "checking") {
      return;
    }
    this.#unsubscribeCompatibility ??= this.#profileCompatibility?.subscribe?.(
      () => {
        if (
          !this.#closed &&
          this.#currentAvailability() !== this.#snapshot.availability
        )
          this.#publish();
      },
    );
    const revision = ++this.#availabilityRevision;
    this.#cancelProfileChecks(this.#cleanupDeadline(), true);
    this.#observingAvailability = true;
    try {
      await this.#observeAvailability(revision);
    } finally {
      if (revision === this.#availabilityRevision)
        this.#observingAvailability = false;
    }
  }

  async #observeAvailability(revision: number): Promise<void> {
    const runToken = this.#runToken;
    // A recheck requested during a declined Resume already sees the new
    // token. Wait for its old player to retire before admitting another start.
    const stopping = this.#stopOperation;
    // An explicit readiness request can survive a stopped run. Renew it
    // only after containment, never after a newer selection or close.
    const renew = async () => {
      await this.#stopOperation;
      if (revision === this.#availabilityRevision && !this.#closed)
        await this.checkAvailability();
    };
    await Promise.all([
      stopping,
      this.#hydrateStartPreference(),
      this.#hydratePlaybackPreference(),
      this.#profileCompatibility?.ensureChecked?.(),
    ]);
    if (this.#closed || revision !== this.#availabilityRevision) {
      return;
    }
    if (runToken !== this.#runToken) return renew();
    if (stopping !== undefined && !this.#verifiedStoppedOwnership()) {
      this.#availability = "unavailable";
      this.#publish();
      return;
    }
    let availability: ProductNarrationSnapshot["availability"];
    let nativeCheck = false;
    let profileId = this.#profileId;
    let language = this.#language;
    if (this.#profileCompatibility === undefined) {
      availability = await this.#client.exactDemoAvailability();
    } else {
      language =
        this.#profileCompatibility.activeLanguage?.() ??
        DEFAULT_NARRATION_LANGUAGE_V2;
      const continuing =
        this.#scheduler !== undefined &&
        this.#recovery.observe().phase === "operational" &&
        ["ready", "generating"].includes(this.#client.observe().state) &&
        language === this.#language &&
        this.#profileCompatibility.isProfileContinuationAllowed?.(
          this.#profileId,
        ) === true;
      const selectedProfileId = continuing
        ? this.#profileId
        : this.#profileCompatibility.activeProfileId?.();
      if (selectedProfileId === undefined) {
        availability = this.#pendingAdmission() ?? "unavailable";
      } else {
        profileId = selectedProfileId;
        const current =
          this.#profileCompatibility.isProfileCurrentlyAllowed(profileId);
        const allowed =
          continuing ||
          (current ??
            (await this.#profileCompatibility.isProfileStartAllowed(
              profileId,
              "application-start",
              language,
            )));
        if (this.#closed || revision !== this.#availabilityRevision) return;
        if (runToken !== this.#runToken) return renew();
        // A later probe cannot replace a completed configuration result.
        nativeCheck = allowed;
        availability = allowed
          ? await this.#checkProfile(profileId, "availability")
          : (this.#pendingAdmission() ?? "unavailable");
      }
    }
    if (this.#closed || revision !== this.#availabilityRevision) {
      return;
    }
    if (runToken !== this.#runToken) return renew();
    this.#observingAvailability = false;
    // An indeterminate native recheck blocks fresh starts, but it does
    // not disqualify an unchanged, still admitted loaded voice.
    const keepLoaded =
      nativeCheck &&
      availability !== "available" &&
      availability !== "unavailable" &&
      this.#recovery.observe().phase === "operational" &&
      ["ready", "generating"].includes(this.#client.observe().state) &&
      (this.#profileCompatibility?.isProfileContinuationAllowed?.(profileId) ??
        this.#profileCompatibility?.isProfileCurrentlyAllowed(profileId)) ===
        true;
    if (
      this.#scheduler !== undefined &&
      (profileId !== this.#profileId ||
        language !== this.#language ||
        (availability !== "available" && !keepLoaded))
    ) {
      const stop = this.stopForConfigurationChange();
      const containmentToken = this.#runToken;
      const containment = await stop;
      if (
        containment !== "contained" ||
        this.#closed ||
        revision !== this.#availabilityRevision ||
        containmentToken !== this.#runToken ||
        this.#recovery.observe().phase !== "operational"
      )
        return;
    }
    this.#profileId = profileId;
    this.#language = language;
    this.#selectSegmentationContext(profileId, language);
    this.#availability = availability;
    this.#publish();
  }

  public async refreshSelectedProfile(): Promise<void> {
    if (this.#closed) {
      return;
    }
    this.#availability = "checking";
    const checking = this.checkAvailability();
    this.#publish();
    await checking;
  }

  public async setSelection(
    selection: AdaptiveBufferStartMode,
  ): Promise<boolean> {
    return this.#changeStartPreference(selection, false);
  }

  public async resetStartPreference(): Promise<boolean> {
    return this.#changeStartPreference(
      DEFAULT_NARRATION_START_PREFERENCE_V1,
      true,
    );
  }

  async #changeStartPreference(
    selection: AdaptiveBufferStartMode,
    reset: boolean,
  ): Promise<boolean> {
    await this.#hydrateStartPreference();
    if (
      this.#closed ||
      isActivePhase(this.#snapshot.state) ||
      isProtectedPreferenceStatus(this.#startPreferenceStatus) ||
      (!reset && this.#recovery.observe().phase !== "operational")
    )
      return false;
    const release = this.beginConfigurationChange();
    try {
      if (this.#snapshot.state?.phase === "complete") {
        this.#playIntent = "inactive";
        await this.#stopActiveRun(this.#snapshot.state);
      } else if (
        this.#stopOperation !== undefined ||
        this.#recoveryOperation !== undefined
      ) {
        // Stopped playback can still retain owners until native containment.
        await this.#stopActiveRun();
      }
      if (
        this.#closed ||
        isActivePhase(this.#snapshot.state) ||
        isProtectedPreferenceStatus(this.#startPreferenceStatus)
      )
        return false;
      if (this.#recovery.observe().phase !== "operational") {
        const service = this.#client.observe();
        // Explicit reset may finish a contained episode, but never discard
        // retained cleanup owners or treat a failed shutdown as containment.
        if (
          !reset ||
          this.#player !== undefined ||
          this.#scheduler !== undefined ||
          this.#stopOperation !== undefined ||
          this.#recoveryOperation !== undefined ||
          service.state !== "stopped" ||
          service.serviceInstanceId !== undefined ||
          service.hasActiveGeneration ||
          service.retainedAudioUnits !== 0
        )
          return false;
      }
      const result = reset
        ? await this.#startPreferenceRepository.reset()
        : await this.#startPreferenceRepository.write(selection);
      if (this.#closed) return false;
      if (result.status !== "saved") {
        if (isProtectedPreferenceStatus(result.status)) {
          this.#startPreferenceStatus = result.status;
          this.#publish();
        }
        return false;
      }
      this.#publishStartSelection(selection);
      return true;
    } finally {
      release();
    }
  }

  #publishStartSelection(selection: AdaptiveBufferStartMode): void {
    this.#selection = Object.freeze({ ...selection });
    this.#startPreferenceStatus = "ready";
    this.#failure = undefined;
    this.#preparationFailure = undefined;
    this.#terminalState =
      this.#terminalState?.phase === "complete"
        ? Object.freeze({
            ...this.#terminalState,
            mode: this.#selection,
            targetMs:
              selection.kind === "prepared"
                ? selection.targetMs
                : ADAPTIVE_BUFFER_AUTHORITY_V1.thresholds.quickStartMs,
            activePlaybackRatePercent: null,
            pendingPlaybackRatePercent: null,
          })
        : undefined;
    this.#publish();
  }

  public async setPlaybackRatePercent(
    playbackRatePercent: NarrationPlaybackRatePercentV3,
  ): Promise<boolean> {
    await this.#hydratePlaybackPreference();
    if (
      this.#closed ||
      this.#ownsFailedPlayer() ||
      isProtectedPreferenceStatus(this.#playbackPreferenceStatus)
    ) {
      return false;
    }
    const revision = ++this.#playbackPreferenceRevision;
    const result = await this.#playbackPreferenceRepository
      .write(playbackRatePercent)
      .catch(() => ({ status: "unavailable" as const }));
    if (this.#closed || revision !== this.#playbackPreferenceRevision) {
      return false;
    }
    // A transient storage failure still allows session-only speed changes.
    // Protected data must never displace an active or queued rate.
    if (result.status !== "saved" && result.status !== "unavailable") {
      this.#playbackPreferenceStatus =
        result.status === "invalid-selection" ? "malformed" : result.status;
      this.#publish();
      return false;
    }
    try {
      this.#selectActivePlayerRate(playbackRatePercent);
    } catch {
      return false;
    }
    this.#playbackRateFallback = false;
    this.#playbackRatePercent = playbackRatePercent;
    this.#updateRetainedPlaybackRate();
    this.#playbackPreferenceStatus =
      result.status === "saved" ? "ready" : result.status;
    this.#publish();
    return result.status === "saved";
  }

  public async resetPlaybackPreference(): Promise<boolean> {
    await this.#hydratePlaybackPreference();
    if (
      this.#closed ||
      this.#ownsFailedPlayer() ||
      isProtectedPreferenceStatus(this.#playbackPreferenceStatus)
    ) {
      return false;
    }
    const revision = this.#playbackPreferenceRevision;
    const result = await this.#playbackPreferenceRepository.reset();
    if (this.#closed || revision !== this.#playbackPreferenceRevision) {
      return false;
    }
    if (result.status !== "saved") {
      if (isProtectedPreferenceStatus(result.status)) {
        this.#playbackPreferenceStatus = result.status;
        this.#publish();
      }
      return false;
    }
    try {
      this.#selectActivePlayerRate(DEFAULT_NARRATION_PLAYBACK_RATE_PERCENT_V1);
    } catch {
      return false;
    }
    this.#playbackRatePercent = DEFAULT_NARRATION_PLAYBACK_RATE_PERCENT_V1;
    this.#playbackRateFallback = false;
    this.#playbackPreferenceRevision += 1;
    this.#updateRetainedPlaybackRate();
    this.#playbackPreferenceStatus = "ready";
    this.#publish();
    return true;
  }

  #ownsFailedPlayer(): boolean {
    return (
      this.#identity !== undefined && this.#player?.observe().state === "failed"
    );
  }

  #selectActivePlayerRate(rate: NarrationPlaybackRatePercentV3): void {
    const player = this.#player;
    if (this.#identity === undefined || player === undefined) return;
    const observation = player.observe();
    // A write accepted before playback failed still owns the next run's rate.
    if (observation.state === "failed") return;
    player.setPlaybackRatePercent(rate);
    this.#handledPlaybackRateFallback = observation.playbackRateFallback ?? 0;
  }

  #updateRetainedPlaybackRate(): void {
    const selection = {
      playbackRate: this.#playbackRatePercent / 100,
      selectedPlaybackRatePercent: this.#playbackRatePercent,
    };
    if (this.#terminalState !== undefined) {
      this.#terminalState = Object.freeze({
        ...this.#terminalState,
        ...selection,
      });
    }
    if (this.#pausedNavigationState !== undefined) {
      this.#pausedNavigationState = Object.freeze({
        ...this.#pausedNavigationState,
        ...selection,
      });
    }
  }

  async #hydrateStartPreference(): Promise<void> {
    if (this.#startPreferenceStatus !== "loading") {
      return;
    }
    if (this.#startPreferenceHydration !== undefined) {
      return this.#startPreferenceHydration;
    }
    const hydration = this.#startPreferenceRepository
      .read()
      .then((result) => {
        if (this.#closed) {
          return;
        }
        this.#selection = result.selection;
        this.#startPreferenceStatus = result.status;
        this.#publish();
      })
      .catch(() => {
        if (this.#closed) {
          return;
        }
        this.#selection = DEFAULT_NARRATION_START_PREFERENCE_V1;
        this.#startPreferenceStatus = "unavailable";
        this.#publish();
      });
    this.#startPreferenceHydration = hydration;
    await hydration;
  }

  async #hydratePlaybackPreference(): Promise<void> {
    if (this.#playbackPreferenceStatus !== "loading") {
      return;
    }
    if (this.#playbackPreferenceHydration !== undefined) {
      return this.#playbackPreferenceHydration;
    }
    const hydration = this.#playbackPreferenceRepository
      .read()
      .then((result) => {
        if (this.#closed) {
          return;
        }
        this.#playbackRatePercent = result.playbackRatePercent;
        this.#playbackPreferenceStatus = result.status;
        this.#publish();
      })
      .catch(() => {
        if (this.#closed) {
          return;
        }
        this.#playbackRatePercent = DEFAULT_NARRATION_PLAYBACK_RATE_PERCENT_V1;
        this.#playbackPreferenceStatus = "unavailable";
        this.#publish();
      });
    this.#playbackPreferenceHydration = hydration;
    await hydration;
  }

  public updateVisibleLocator(
    locator: ReadingLocatorV1,
    measuredManual = false,
  ): void {
    if (
      this.#closed ||
      this.#pendingNavigation !== undefined ||
      (measuredManual && this.#readerPlacementPending) ||
      !sameBookIdentity(locator.bookIdentity, this.#publication.book.identity)
    ) {
      return;
    }
    if (measuredManual && !this.#readerPlacementAvailable) {
      this.#readerPlacementAvailable = true;
      this.#navigationFeedback = undefined;
      this.#visibleLocator = locator;
      if (this.#playIntent === "inactive") this.#activeLocator = locator;
      this.#publish();
      return;
    }
    if (sameLocator(locator, this.#visibleLocator)) return;
    this.#visibleLocator = locator;
    if (this.#playIntent === "inactive") {
      this.#activeLocator = locator;
    }
  }

  public async beginExternalNavigation(
    event: "chapter-navigation",
  ): Promise<void> {
    this.beginReaderPlacement();
    if (this.#closed || this.#playIntent === "inactive") {
      return;
    }
    const pending = this.#beginNavigation(event);
    await pending.stop;
  }

  public settleReaderPlacement(
    settlement: ReaderNavigationSettlement,
  ): boolean {
    if (this.#closed) return false;
    const request = settlement.request;
    if (request !== this.#readerPlacementRequest) return false;
    const pending = this.#pendingNavigation;
    const relative = request?.narration;
    const stopped = this.#readerPlacementSuperseded;
    const obsolete =
      (request !== undefined &&
        !sameBookIdentity(
          request.publication,
          this.#publication.book.identity,
        )) ||
      (relative !== undefined &&
        !stopped &&
        (pending === undefined || relative.revision !== pending.revision));
    // A result belongs to one reader request and may be consumed only once.
    this.#readerPlacementRequest = undefined;
    this.#readerPlacementPending = false;
    this.#readerPlacementSuperseded = false;
    if (obsolete) {
      this.#publish();
      return false;
    }
    const exactRelative =
      relative === undefined ||
      relative.event === "paragraph-leaf" ||
      (settlement.status === "settled" &&
        sameLocator(relative.locator, settlement.locator));
    const succeeded = settlement.status === "settled" && exactRelative;
    this.#readerPlacementAvailable =
      succeeded || settlement.status === "approximate";
    if (stopped) {
      if (
        (settlement.status === "settled" && succeeded) ||
        settlement.status === "approximate"
      ) {
        this.#visibleLocator = settlement.locator;
        this.#activeLocator = settlement.locator;
        this.#navigationFeedback = undefined;
      } else {
        this.#navigationFeedback =
          "The requested passage could not be placed. Choose a visible passage to continue.";
      }
      this.#publish();
      return false;
    }
    if (!succeeded) {
      this.#navigationRevision += 1;
      this.#pendingNavigation = undefined;
      this.#pausedNavigationState = undefined;
      this.#audibleRange = undefined;
      this.#playIntent = "inactive";
      this.#navigationFeedback =
        "The requested passage could not be placed. Choose a visible passage to continue.";
      if (settlement.status === "approximate") {
        this.#visibleLocator = settlement.locator;
        this.#activeLocator = settlement.locator;
      }
      if (this.#scheduler !== undefined) void this.stop();
    } else if (request !== undefined) {
      this.#navigationFeedback = undefined;
      this.settleExternalNavigation(settlement.locator);
    }
    this.#publish();
    return settlement.status !== "settled" || succeeded;
  }

  public settleExternalNavigation(locator: ReadingLocatorV1): void {
    if (this.#closed) {
      return;
    }
    this.#readerPlacementPending = false;
    const pending = this.#pendingNavigation;
    if (pending === undefined) {
      this.#activeLocator = locator;
      this.#visibleLocator = locator;
      this.#publish();
      return;
    }
    if (
      (pending.event === "next-segment" ||
        pending.event === "previous-segment") &&
      pending.target !== undefined &&
      !sameLocator(pending.target, locator)
    )
      return;
    pending.target = locator;
    void this.#finishNavigation(pending.revision);
  }

  public preserveActiveLocator(locator: ReadingLocatorV1): void {
    if (this.#closed || this.#pendingNavigation !== undefined) {
      return;
    }
    if (this.#playIntent === "inactive" && this.#scheduler === undefined) {
      this.#activeLocator = locator;
    }
    this.#visibleLocator = locator;
  }

  public startAtVisibleLocator(): void {
    if (
      this.#configurationChanges > 0 ||
      this.#closed ||
      this.#readerPlacementPending ||
      this.#pendingNavigation !== undefined ||
      !this.#readerPlacementAvailable ||
      this.#currentAvailability() !== "available" ||
      this.#recovery.observe().phase !== "operational"
    ) {
      return;
    }
    if (this.#playIntent === "inactive" && this.#scheduler === undefined) {
      this.#activeLocator = this.#visibleLocator;
      this.start();
      return;
    }
    const pending = this.#beginNavigation("explicit-visual-navigation", true);
    pending.target = this.#visibleLocator;
    void this.#finishNavigation(pending.revision);
  }

  public startAtLocator(locator: ReadingLocatorV1): boolean {
    if (
      this.#readerPlacementPending ||
      this.#configurationChanges > 0 ||
      this.#closed ||
      !this.#readerPlacementAvailable ||
      this.#currentAvailability() !== "available" ||
      this.#recovery.observe().phase !== "operational" ||
      this.#pendingNavigation !== undefined ||
      !sameBookIdentity(locator.bookIdentity, this.#publication.book.identity)
    ) {
      return false;
    }
    let target: ReadingLocatorV1;
    try {
      target =
        this.#publication.resolveLocator(locator).locatedBlock.startLocator;
    } catch {
      return false;
    }

    let pending: PendingNavigation;
    if (this.#playIntent === "inactive" && this.#scheduler === undefined) {
      this.#navigationRevision += 1;
      pending = {
        revision: this.#navigationRevision,
        event: "explicit-visual-navigation",
        priorIntent: "playing",
        restart: true,
        stop: Promise.resolve(),
        target,
      };
      this.#playIntent = "playing";
      this.#pendingNavigation = pending;
      this.#publish();
    } else {
      pending = this.#beginNavigation("explicit-visual-navigation", true);
      pending.target = target;
    }
    void pending.stop.then(() => {
      if (this.#closed || this.#pendingNavigation !== pending) {
        return;
      }
      const request = Object.freeze({
        event: "paragraph-leaf" as const,
        revision: pending.revision,
        locator: target,
      });
      for (const listener of this.#navigationListeners) {
        try {
          listener(request);
        } catch {
          // Reader placement failure leaves the invalidated run contained.
        }
      }
    });
    return true;
  }

  public goToPreviousBoundary(): void {
    this.#requestBoundaryNavigation("previous-segment");
  }

  public goToNextBoundary(): void {
    this.#requestBoundaryNavigation("next-segment");
  }

  public start(): void {
    if (
      this.#readerPlacementPending ||
      this.#pendingNavigation !== undefined ||
      this.#configurationChanges > 0 ||
      this.#closed ||
      !this.#readerPlacementAvailable ||
      this.#currentAvailability() !== "available" ||
      this.#scheduler !== undefined ||
      this.#recovery.observe().phase !== "operational"
    ) {
      return;
    }
    this.#startRun();
  }

  public recover(): void {
    if (
      this.#readerPlacementPending ||
      this.#pendingNavigation !== undefined ||
      this.#configurationChanges > 0 ||
      this.#closed ||
      !this.#readerPlacementAvailable ||
      this.#currentAvailability() !== "available" ||
      this.#scheduler !== undefined ||
      !this.#recovery.observe().canRecover ||
      this.#recovery.observe().action === "select-compatible-profile"
    ) {
      return;
    }
    this.#recovery.requestRecovery();
    this.#activeLocator =
      this.#latestHeardLocator ?? this.#attemptedStartLocator;
    this.#publish();
    this.#startRun();
  }

  /**
   * Explicit compatibility work starts a new bounded failure episode. It
   * never starts narration and joins containment before resetting the episode.
   */
  public resetRecoveryEpisode(): void {
    if (this.#closed || this.#recoveryResetPending) {
      return;
    }
    if (
      this.#recoveryOperation !== undefined ||
      this.#stopOperation !== undefined ||
      (this.#recovery.observe().phase !== "operational" &&
        (this.#player !== undefined || this.#scheduler !== undefined))
    ) {
      this.#recoveryResetPending = true;
      this.#availability = "checking";
      this.#publish();
      const containment = this.#recoveryOperation;
      const resetAfterCleanup = async (): Promise<void> => {
        if (containment !== undefined) await containment;
        if (this.#closed) return;
        if (
          this.#stopOperation !== undefined ||
          this.#player !== undefined ||
          this.#scheduler !== undefined
        ) {
          await (this.#stopOperation ?? this.#stopActiveRun());
        }
        if (this.#closed) return;
        this.#recoveryResetPending = false;
        if (this.#player !== undefined || this.#scheduler !== undefined) {
          this.#availability = "unavailable";
          this.#publish();
          return;
        }
        this.resetRecoveryEpisode();
      };
      void resetAfterCleanup();
      return;
    }
    try {
      this.#recovery.resetEpisode();
      this.#episodeMetrics.clearTotals();
      const player = this.#player?.synchronize();
      this.#episodeMetrics.rebase(player);
      this.#failure = undefined;
      this.#preparationFailure = undefined;
      if (
        this.#playIntent !== "paused" ||
        this.#terminalState?.phase !== "paused"
      )
        this.#terminalState = undefined;
      this.#availability = "checking";
      void this.checkAvailability();
      this.#publish();
    } catch {
      // Compatibility UI cannot bypass active cleanup or recovery.
    }
  }

  #startRun(): void {
    const resuming =
      this.#playIntent === "paused" && this.#terminalState?.phase === "paused";
    this.#lastStopCancellation = undefined;
    this.#pendingNavigation = undefined;
    this.#pausedNavigationState = undefined;
    this.#playIntent = "playing";
    if (this.#recovery.observe().phase === "operational") {
      this.#failure = undefined;
    }
    this.#terminalState = undefined;
    this.#preparationFailure = undefined;
    this.#estimator.reset();
    this.#prepared.clear();
    this.#pendingSceneBoundary = false;
    this.#attemptedStartLocator = this.#activeLocator;
    this.#continuation = this.#attemptedStartLocator;
    this.#lastPreparedBoundary = undefined;
    this.#nextSequence = 0;
    this.#acceptedAudioUnitCount = 0;
    this.#acceptedAudioSampleFrames = 0;
    // Interruption totals belong to the recovery episode, not to this player.
    // Only resetRecoveryEpisode clears them; Stop/Play and recovery replace owners.
    this.#episodeMetrics.rebase();
    this.#hasConfirmedRendering = false;
    this.#commandToAudibleMs = undefined;
    this.#commandStartedAtMs = this.#clock.nowMs;
    const runToken = ++this.#runToken;
    this.#resumePreflightToken = resuming ? runToken : undefined;
    const identity = Object.freeze({
      sessionId: this.#createIdentifier!("session", runToken),
      generationId: this.#createIdentifier!("generation", runToken),
    });
    this.#identity = identity;
    this.#scheduler = new AdaptiveBufferScheduler(
      this.#clock,
      identity,
      this.#selection,
      this.#playbackRatePercent,
    );
    this.#player = this.#createPlayer(this.#scheduler);
    this.#handledPlaybackRateFallback = 0;
    this.#player.setVolumePercent(this.#volumePercent);
    this.#playerAudibleUnsubscribe = this.#player.subscribeAudibleProgress(
      (observation) => {
        if (
          observation.sessionId === this.#identity?.sessionId &&
          observation.generationId === this.#identity.generationId
        ) {
          if (observation.kind === "segment-started") {
            if (!this.#hasConfirmedRendering) {
              this.#hasConfirmedRendering = true;
              if (this.#commandStartedAtMs !== undefined) {
                // This is first confirmation, an upper bound when delivery is delayed.
                this.#commandToAudibleMs = Math.max(
                  0,
                  this.#clock.nowMs - this.#commandStartedAtMs,
                );
              }
            }
            this.#audibleRange = observation.sourceRange;
            this.#activeLocator = observation.sourceRange.start;
            this.#rememberBoundary(observation.sourceRange);
            let previous = observation.sourceRange;
            this.#scheduler?.forEachBufferedSourceRange((range) => {
              this.#rememberBoundary(range);
              if (!sameRange(previous, range))
                this.#rememberPredecessor(previous, range);
              previous = range;
            });
            for (const entry of this.#prepared.values())
              this.#rememberBoundary(entry.contract.sourceRange);
            this.#latestHeardLocator = observation.sourceRange.start;
            this.#publish();
          } else if (observation.kind === "segment-completed") {
            this.#latestHeardLocator = observation.sourceRange.end;
          }
          for (const listener of this.#audibleProgressListeners) {
            try {
              listener(observation);
            } catch {
              // A synchronization observer cannot interrupt narration.
            }
          }
        }
      },
    );
    this.#tickHandle = this.#setInterval(() => {
      this.#tick(runToken);
    }, TICK_INTERVAL_MS);
    this.#publish();
    this.#requestPump(runToken);
  }

  public playAvailableAudio(): boolean {
    if (
      this.#closed ||
      this.#playIntent !== "playing" ||
      this.#pendingNavigation !== undefined ||
      this.#player === undefined ||
      this.#scheduler?.playAvailableAudio() !== true
    ) {
      return false;
    }
    this.#tick(this.#runToken);
    return true;
  }

  public pause(): void {
    const runToken = this.#runToken;
    const player = this.#player;
    try {
      if (this.#scheduler === undefined || player === undefined) {
        return;
      }
      player.pause();
      if (runToken !== this.#runToken || player !== this.#player) return;
      this.#playIntent = "paused";
      this.#tick(runToken);
    } catch {
      this.#fail("audio-playback-failed", runToken, "playback", undefined);
    }
  }

  public resume(): void {
    if (
      this.#readerPlacementPending ||
      !this.#readerPlacementAvailable ||
      this.#closed ||
      this.#configurationChanges > 0 ||
      this.#pendingNavigation !== undefined ||
      this.#stopOperation !== undefined ||
      (this.#scheduler !== undefined && this.#identity === undefined) ||
      this.#recovery.observe().phase !== "operational"
    ) {
      return;
    }
    try {
      if (
        this.#scheduler === undefined &&
        this.#playIntent === "paused" &&
        this.#pendingNavigation === undefined
      ) {
        this.start();
        return;
      }
      this.#player?.resume();
      if (this.#scheduler !== undefined) {
        this.#playIntent = "playing";
      }
      this.#tick(this.#runToken);
    } catch {
      this.#fail(
        "audio-playback-failed",
        this.#runToken,
        "playback",
        undefined,
      );
    }
  }

  public setVolumePercent(volumePercent: number): void {
    if (this.#closed) {
      return;
    }
    try {
      if (this.#player === undefined) {
        const bounds = ADAPTIVE_BUFFER_AUTHORITY_V1.playback;
        if (
          !Number.isInteger(volumePercent) ||
          volumePercent < bounds.minimumVolumePercent ||
          volumePercent > bounds.maximumVolumePercent
        ) {
          return;
        }
      }
      this.#player?.setVolumePercent(volumePercent);
      this.#volumePercent = volumePercent;
      if (this.#terminalState !== undefined) {
        this.#terminalState = Object.freeze({
          ...this.#terminalState,
          volumePercent,
        });
      }
      if (this.#pausedNavigationState !== undefined) {
        this.#pausedNavigationState = Object.freeze({
          ...this.#pausedNavigationState,
          volumePercent,
        });
      }
      this.#publish();
    } catch {
      this.#fail(
        "audio-playback-failed",
        this.#runToken,
        "playback",
        undefined,
      );
    }
  }

  public async stop(): Promise<void> {
    this.#readerPlacementSuperseded =
      this.#readerPlacementRequest !== undefined;
    this.#playIntent = "inactive";
    this.#pendingNavigation = undefined;
    this.#pausedNavigationState = undefined;
    if (this.#failure === "narration-preparation-failed") {
      this.#failure = undefined;
      this.#preparationFailure = undefined;
      this.#terminalState = undefined;
    }
    const deadline = this.#cleanupDeadline();
    if (
      this.#observingAvailability &&
      (this.#scheduler === undefined || this.#configurationChanges > 0)
    ) {
      ++this.#availabilityRevision;
      this.#observingAvailability = false;
      this.#availability = "check-cancelled";
      this.#cancelProfileChecks(deadline, true);
    }
    const stopIndex = ++this.#stopIndex;
    this.#lastStopCancellation = undefined;
    const stop = this.#stopActiveRun(undefined, stopIndex, deadline);
    await Promise.all([stop, ...this.#retiringChecks]);
  }

  public beginReaderPlacement(request?: ReaderPlacementRequest): void {
    if (this.#closed) return;
    if (request !== undefined) {
      this.#readerPlacementRequest = request;
      this.#readerPlacementSuperseded = false;
    }
    this.#readerPlacementPending = true;
    this.#publish();
  }

  public async stopForConfigurationChange(): Promise<"contained" | "failed"> {
    const deadline = this.#cleanupDeadline();
    const stopping = this.stop();
    const token = this.#runToken;
    await stopping;
    if (
      token !== this.#runToken ||
      this.#scheduler !== undefined ||
      this.#player !== undefined
    )
      return "failed";
    if (this.#clock.nowMs >= deadline || this.#overdueProfileChecks > 0)
      return this.#verifiedStoppedOwnership() ? "contained" : "failed";
    try {
      await this.#withinCleanupDeadline(this.#client.shutdown(), deadline);
    } catch {
      return "failed";
    }
    this.#publish();
    return token === this.#runToken && this.#verifiedStoppedOwnership()
      ? "contained"
      : "failed";
  }

  #verifiedStoppedOwnership(): boolean {
    const service = this.#client.observe();
    return (
      this.#scheduler === undefined &&
      this.#player === undefined &&
      service.state === "stopped" &&
      service.serviceInstanceId === undefined &&
      !service.hasActiveGeneration &&
      service.retainedAudioUnits === 0
    );
  }

  #stopActiveRun(
    completedState?: AdaptivePreparationUiState,
    stopIndex?: number,
    deadline = this.#cleanupDeadline(),
  ): Promise<void> {
    if (this.#recoveryOperation !== undefined) {
      return this.#recoveryOperation;
    }
    if (this.#stopOperation !== undefined) {
      return this.#stopOperation;
    }
    // A listener can issue Stop again during the first synchronous publication.
    let settle!: (operation: Promise<void>) => void;
    const stop = new Promise<void>((resolve) => {
      settle = resolve;
    });
    this.#stopOperation = stop;
    settle(this.#performStopActiveRun(deadline, completedState, stopIndex));
    const clear = () => {
      if (this.#stopOperation === stop) this.#stopOperation = undefined;
    };
    void stop.then(clear, clear);
    return stop;
  }

  async #performStopActiveRun(
    cleanupDeadline: number,
    completedState?: AdaptivePreparationUiState,
    stopIndex?: number,
  ): Promise<void> {
    if (this.#scheduler === undefined || this.#player === undefined) {
      this.#terminalState = completedState;
      if (!this.#closed) {
        this.#failure = undefined;
        this.#preparationFailure = undefined;
      }
      this.#publish();
      return;
    }
    const operation = this.#operation;
    const scope = this.#activeScope;
    const synthesisIndex = this.#synthesisIndex;
    const stopStartedAtMs = this.#clock.nowMs;
    const stopToken = ++this.#runToken;
    this.#identity = undefined;
    this.#cancelProfileChecks(cleanupDeadline);
    const retiring = [...this.#retiringChecks];
    this.#preparationAbort?.abort();
    this.#preparationAbort = undefined;
    const player = this.#player;
    // A preference-only teardown retains the final heard highlight. A stopped
    // or absent phase would clear it before the new consistent mode is published.
    if (completedState !== undefined) this.#terminalState = completedState;
    const transition = player.close();
    this.#captureFinalMetrics(player);
    this.#playerAudibleUnsubscribe?.();
    this.#playerAudibleUnsubscribe = undefined;
    this.#stopTicker();
    this.#prepared.clear();
    this.#pendingSceneBoundary = false;
    this.#continuation = undefined;
    this.#activeScope = undefined;
    this.#audibleRange = undefined;
    this.#publish();
    let cleanupFailed = false;
    let cancellationMs: number | undefined;
    try {
      if (transition === "cancel" && scope !== undefined) {
        await this.#withinCleanupDeadline(
          this.#client.cancel(scope),
          Math.min(
            cleanupDeadline,
            this.#clock.nowMs +
              HARDWARE_PROFILE_AUTHORITY_V1.cleanup
                .processTreeTerminationMaximumMs,
          ),
        );
        cancellationMs = Math.max(0, this.#clock.nowMs - stopStartedAtMs);
      } else {
        const shutdown = this.#client.shutdown();
        this.#publish();
        await this.#withinCleanupDeadline(shutdown, cleanupDeadline);
      }
    } catch (error) {
      // The typed client deliberately preserves this cancellation error after
      // validated shutdown when native synthesis completed first.
      const completionRace =
        error instanceof TtsProcessClientError &&
        error.code === "tts-service-invalid-state";
      cleanupFailed = !completionRace;
      try {
        await this.#withinCleanupDeadline(
          this.#client.shutdown(),
          cleanupDeadline,
        );
      } catch {
        cleanupFailed = true;
      }
    }
    try {
      await this.#withinCleanupDeadline(
        Promise.all([
          operation?.startPreflight === false
            ? (operation.promise?.catch(() => undefined) ?? Promise.resolve())
            : Promise.resolve(),
          player.waitForCleanup(),
        ]),
        cleanupDeadline,
      );
      const service = this.#client.observe();
      if (
        service.state !== "stopped" ||
        service.serviceInstanceId !== undefined ||
        service.hasActiveGeneration ||
        service.retainedAudioUnits !== 0
      ) {
        cleanupFailed = true;
      }
    } catch {
      cleanupFailed = true;
    }
    if (this.#operation === operation) {
      this.#operation = undefined;
    }
    if (retiring.length > 0) await Promise.all(retiring);
    if (this.#runToken !== stopToken) {
      return;
    }
    try {
      this.#scheduler.settleServiceStop();
    } catch {
      // A failed operation may already have settled the service boundary.
    }
    if (cleanupFailed) {
      if (completedState?.phase === "paused") this.#playIntent = "inactive";
      if (!this.#closed || this.#failure === undefined)
        this.#failure = "tts-service-failed";
      this.#availability = "unavailable";
      this.#terminalState = this.#stateFromActiveOwners();
      if (this.#recovery.observe().phase === "operational") {
        this.#recovery.detectFailure("cleanup-failed", this.#profileId);
        this.#recovery.markIdentityInvalidated();
        this.#recovery.markPlaybackAndPreparationReleased();
        this.#recovery.markServiceContained();
        this.#recovery.markCleanupFailed("cleanup-failed");
      } else if (this.#recovery.observe().phase === "recovering") {
        this.#recovery.markRecoveryFailed();
      }
      this.#publish();
      return;
    }
    // Successful teardown releases ownership, not the explanation of why it
    // happened. Explicit Stop/reset or a new start dismisses preparation errors.
    if (this.#failure === "narration-preparation-failed") {
      this.#terminalState = this.#stateFromActiveOwners();
    } else if (completedState?.phase === "paused") {
      // Stop or close can supersede a rejected Resume during cleanup.
      this.#terminalState =
        this.#playIntent === "paused"
          ? this.#pausedStateFrom(completedState)
          : undefined;
    } else {
      this.#terminalState = completedState;
    }
    if (!this.#closed && this.#failure !== "narration-preparation-failed") {
      this.#failure = undefined;
      this.#preparationFailure = undefined;
    }
    this.#scheduler = undefined;
    this.#player = undefined;
    if (
      cancellationMs !== undefined &&
      stopIndex !== undefined &&
      stopIndex === this.#stopIndex
    ) {
      this.#lastStopCancellation = Object.freeze({
        stopIndex,
        synthesisIndex,
        elapsedMs: cancellationMs,
      });
    }
    if (this.#recovery.observe().phase === "recovering") {
      // Explicit interruption completed the same verified containment boundary.
      // Keep the spent attempt; only an explicit Settings action resets it.
      this.#recovery.markRecoverySucceeded();
    }
    this.#publish();
  }

  public close(): Promise<ProductNarrationCloseOutcome> {
    if (this.#closeOperation !== undefined) return this.#closeOperation;
    this.#closed = true;
    const deadline = this.#cleanupDeadline();
    this.#cancelProfileChecks(deadline);
    this.#unsubscribeCompatibility?.();
    this.#unsubscribeCompatibility = undefined;
    this.#playIntent = "inactive";
    this.#pendingNavigation = undefined;
    this.#pausedNavigationState = undefined;
    this.#closeOperation = Promise.resolve()
      .then(() =>
        Promise.all([
          this.#stopActiveRun(undefined, undefined, deadline),
          ...this.#retiringChecks,
        ]),
      )
      .then((): ProductNarrationCloseOutcome => {
        if (!this.#verifiedStoppedOwnership()) return "failed";
        if (this.#overdueProfileChecks === 0) return "contained";
        return {
          profileChecksRetired: new Promise<void>((resolve) => {
            this.#resolveClosedChecks = resolve;
          }),
        };
      })
      .catch((): ProductNarrationCloseOutcome => "failed")
      .finally(() => {
        this.#listeners.clear();
        this.#audibleProgressListeners.clear();
        this.#navigationListeners.clear();
      });
    return this.#closeOperation;
  }

  #beginNavigation(
    event: ProductNarrationNavigationEvent,
    forceRestart = false,
  ): PendingNavigation {
    const existing = this.#pendingNavigation;
    if (existing !== undefined) {
      const pending: PendingNavigation = {
        ...existing,
        revision: ++this.#navigationRevision,
        event,
        restart: forceRestart || existing.priorIntent === "playing",
        target: undefined,
      };
      this.#pendingNavigation = pending;
      return pending;
    }
    if (this.#playIntent === "inactive" && !forceRestart) {
      throw new Error("content-free-navigation-state");
    }
    this.#navigationRevision += 1;
    // Explicit restart must contain the retained completed run before replacement.
    const priorIntent =
      this.#playIntent === "inactive" ? "playing" : this.#playIntent;
    this.#playIntent = priorIntent;
    this.#pausedNavigationState =
      priorIntent === "paused"
        ? this.#pausedStateFrom(this.#snapshot.state)
        : undefined;
    const pending: PendingNavigation = {
      revision: this.#navigationRevision,
      event,
      priorIntent,
      restart: forceRestart || priorIntent === "playing",
      stop: Promise.resolve(),
      target: undefined,
    };
    const stop = this.#stopActiveRun();
    const active = Object.assign(pending, { stop });
    this.#pendingNavigation = active;
    this.#publish();
    return active;
  }

  async #finishNavigation(revision: number): Promise<void> {
    const pending = this.#pendingNavigation;
    if (pending === undefined || pending.revision !== revision) {
      return;
    }
    await pending.stop;
    if (
      this.#closed ||
      this.#pendingNavigation !== pending ||
      pending.target === undefined
    ) {
      return;
    }
    this.#activeLocator = pending.target;
    this.#visibleLocator = pending.target;
    this.#pendingNavigation = undefined;
    if (this.#recovery.observe().phase !== "operational") {
      this.#pausedNavigationState = undefined;
      this.#playIntent = "inactive";
      this.#publish();
      return;
    }
    if (pending.restart) {
      this.#pausedNavigationState = undefined;
      this.start();
      if (this.#scheduler === undefined) {
        this.#playIntent = "inactive";
        this.#publish();
      }
      return;
    }
    this.#playIntent = "paused";
    this.#terminalState = this.#pausedNavigationState;
    this.#pausedNavigationState = undefined;
    this.#publish();
  }

  #pausedStateFrom(
    state: AdaptivePreparationUiState | undefined,
  ): AdaptivePreparationUiState | undefined {
    if (state === undefined) {
      return undefined;
    }
    return Object.freeze({
      mode: this.#selection,
      phase: "paused",
      readyMs: 0,
      targetMs: state.targetMs,
      estimatedWaitMs: undefined,
      lowBuffer: false,
      allRemainingAudioReady: false,
      resourceCeilingReached: false,
      pauseContinuesPreparation: false,
      canPlayAvailableAudio: false,
      canPause: false,
      canResume: true,
      canStop: true,
      volumePercent: this.#volumePercent,
      playbackRate: this.#playbackRatePercent / 100,
      selectedPlaybackRatePercent: this.#playbackRatePercent,
      activePlaybackRatePercent: null,
      pendingPlaybackRatePercent: null,
    });
  }

  #canNavigateBoundary(): boolean {
    return (
      !this.#closed &&
      !this.#readerPlacementPending &&
      this.#pendingNavigation === undefined &&
      (this.#playIntent === "paused" ||
        (this.#playIntent === "playing" &&
          this.#currentAvailability() === "available"))
    );
  }

  #requestBoundaryNavigation(event: "next-segment" | "previous-segment"): void {
    if (!this.#canNavigateBoundary()) {
      return;
    }
    const target = this.#knownNeighbor(event === "previous-segment" ? -1 : 1);
    if (target === undefined) {
      return;
    }
    const pending = this.#beginNavigation(event);
    pending.target = target.start;
    void pending.stop.then(() => {
      if (this.#closed || this.#pendingNavigation !== pending) {
        return;
      }
      const request = Object.freeze({
        event,
        locator: target.start,
        revision: pending.revision,
      });
      for (const listener of this.#navigationListeners) {
        try {
          listener(request);
        } catch {
          // Reader placement failure leaves the invalidated run contained.
        }
      }
    });
  }

  #selectSegmentationContext(profileId: string, language: string): void {
    const context = `${preparationProfile(profileId)}:${language}`;
    if (this.#segmentationContext === context) return;
    this.#segmentationContext = context;
    this.#knownBoundaries.length = 0;
    this.#knownPredecessors.length = 0;
    this.#audibleRange = undefined;
  }

  #currentBoundaryIndex(): number | undefined {
    if (this.#audibleRange !== undefined) {
      const exact = this.#knownBoundaries.findIndex((candidate) =>
        sameRange(candidate, this.#audibleRange!),
      );
      if (exact >= 0) {
        return exact;
      }
    }
    const containing = this.#knownBoundaries.findIndex((candidate) =>
      containsLocator(candidate, this.#activeLocator),
    );
    return containing >= 0 ? containing : undefined;
  }

  #knownNeighbor(direction: -1 | 1): LocatorRangeV1 | undefined {
    const index = this.#currentBoundaryIndex();
    if (index === undefined) return undefined;
    const current = this.#knownBoundaries[index]!;
    const neighbor = this.#knownBoundaries[index + direction];
    if (neighbor === undefined) return undefined;
    return this.#knownPredecessors.some(
      (edge) =>
        sameRange(edge.previous, direction === -1 ? neighbor : current) &&
        sameRange(edge.next, direction === -1 ? current : neighbor),
    )
      ? neighbor
      : undefined;
  }

  #rememberPredecessor(previous: LocatorRangeV1, next: LocatorRangeV1): void {
    if (
      !this.#knownPredecessors.some(
        (edge) =>
          sameRange(edge.previous, previous) && sameRange(edge.next, next),
      )
    ) {
      this.#knownPredecessors.push({ previous, next });
    }
    const retained = this.#knownPredecessors.filter((edge) =>
      [edge.previous, edge.next].every((range) =>
        this.#knownBoundaries.some((known) => sameRange(known, range)),
      ),
    );
    this.#knownPredecessors.splice(
      0,
      this.#knownPredecessors.length,
      ...retained,
    );
  }

  #rememberBoundary(range: LocatorRangeV1): void {
    if (
      this.#knownBoundaries.some((candidate) => sameRange(candidate, range))
    ) {
      return;
    }
    this.#knownBoundaries.push(range);
    this.#knownBoundaries.sort((left, right) =>
      compareLocatorPosition(left.start, right.start),
    );
    if (this.#knownBoundaries.length > NAVIGATION_BOUNDARY_LIMIT) {
      const current = this.#currentBoundaryIndex();
      // Keep current/next and a bounded recent past. Distant preparation can
      // be borrowed again from the FIFO when the audible range advances.
      if (current !== undefined && current > NAVIGATION_BOUNDARY_LIMIT / 2) {
        this.#knownBoundaries.shift();
      } else {
        this.#knownBoundaries.pop();
      }
    }
  }

  #requestPump(runToken: number): void {
    if (
      this.#operation !== undefined ||
      this.#closed ||
      runToken !== this.#runToken
    ) {
      return;
    }
    queueMicrotask(() => {
      if (
        this.#operation !== undefined ||
        this.#closed ||
        runToken !== this.#runToken
      ) {
        return;
      }
      const action = this.#scheduler?.observe().nextAction;
      if (action === undefined || action.kind === "none") {
        return;
      }
      const operation: PumpOperation = {
        startPreflight: action.kind === "start-service",
      };
      // Install ownership before an action can publish or invoke a callback.
      this.#operation = operation;
      const promise = this.#execute(action, runToken, operation);
      operation.promise = promise;
      void promise.finally(() => {
        if (this.#operation === operation) {
          this.#operation = undefined;
        }
        if (runToken === this.#runToken) {
          this.#tick(runToken);
          this.#requestPump(runToken);
        }
      });
    });
  }

  async #declineServiceStart(
    runToken: number,
    pending:
      | ProductNarrationSnapshot["availability"]
      | undefined = this.#pendingAdmission(),
  ): Promise<void> {
    if (this.#closed || runToken !== this.#runToken) return;
    if (pending !== undefined) {
      // Stop releases preflight ownership without blaming the profile.
      this.#availability = pending;
      if (this.#resumePreflightToken === runToken) {
        this.#playIntent = "paused";
        await this.#stopActiveRun(this.#pausedStateFrom(this.#snapshot.state));
      } else {
        await this.stop();
      }
      return;
    }
    this.#availability = "unavailable";
    this.#fail("tts-profile-unavailable", runToken, "start-service", undefined);
  }

  async #execute(
    action: Exclude<AdaptiveBufferSchedulerAction, { kind: "none" }>,
    runToken: number,
    operation: PumpOperation,
  ): Promise<void> {
    const scheduler = this.#scheduler;
    const isCurrent = () =>
      !this.#closed &&
      runToken === this.#runToken &&
      scheduler === this.#scheduler;
    if (scheduler === undefined || !isCurrent()) {
      return;
    }
    try {
      switch (action.kind) {
        case "start-service": {
          const expectedProfileId =
            this.#profileCompatibility?.activeProfileId?.() ?? this.#profileId;
          const expectedLanguage =
            this.#profileCompatibility?.activeLanguage?.() ?? this.#language;
          const freshObservation = this.#profileCompatibility?.check;
          if (freshObservation !== undefined) {
            await this.#profileCompatibility!.check!("before-profile-start");
            if (!isCurrent()) return;
          }
          const selectedProfileId =
            this.#profileCompatibility?.activeProfileId?.();
          const profileId =
            this.#profileCompatibility === undefined
              ? this.#profileId
              : selectedProfileId;
          const language =
            this.#profileCompatibility?.activeLanguage?.() ?? this.#language;
          if (profileId === undefined) {
            return this.#declineServiceStart(runToken);
          }
          const hardwareAllowed =
            this.#profileCompatibility === undefined ||
            (freshObservation !== undefined
              ? this.#profileCompatibility.isProfileCurrentlyAllowed(
                  profileId,
                ) === true &&
                profileId === expectedProfileId &&
                language === expectedLanguage
              : await this.#profileCompatibility.isProfileStartAllowed(
                  profileId,
                  "before-profile-start",
                  language,
                ));
          const selectionMatches = () =>
            (this.#profileCompatibility?.activeProfileId === undefined ||
              this.#profileCompatibility.activeProfileId() === profileId) &&
            (this.#profileCompatibility?.activeLanguage === undefined ||
              this.#profileCompatibility.activeLanguage() === language);
          if (!isCurrent()) return;
          const configuration =
            hardwareAllowed && selectionMatches()
              ? await this.#checkProfile(profileId, "start")
              : "unavailable";
          if (!isCurrent()) return;
          if (
            configuration !== "available" &&
            configuration !== "unavailable"
          ) {
            return this.#declineServiceStart(runToken, configuration);
          }
          const admissionStillCurrent =
            freshObservation === undefined ||
            this.#profileCompatibility?.isProfileCurrentlyAllowed(profileId) ===
              true;
          if (
            configuration !== "available" ||
            !selectionMatches() ||
            !admissionStillCurrent
          ) {
            return this.#declineServiceStart(runToken);
          }
          if (!isCurrent()) return;
          scheduler.beginServiceStart();
          this.#publish();
          if (!isCurrent()) return;
          this.#profileId = profileId;
          this.#language = language;
          this.#selectSegmentationContext(profileId, language);
          operation.startPreflight = false;
          await this.#client.start(profileId, language);
          if (runToken === this.#runToken) {
            scheduler.markServiceStarted();
          }
          break;
        }
        case "prepare-service":
          scheduler.beginServicePrepare();
          this.#publish();
          await this.#client.prepare();
          if (runToken === this.#runToken) {
            scheduler.markServiceReady();
            if (this.#recovery.observe().phase === "recovering") {
              this.#recovery.markRecoverySucceeded();
              this.#failure = undefined;
              this.#preparationFailure = undefined;
            }
          }
          break;
        case "prepare-narration":
          await this.#prepareNarration(scheduler, runToken);
          break;
        case "synthesize":
          await this.#synthesize(scheduler, action.segmentId, runToken);
          break;
      }
      if (runToken === this.#runToken) {
        this.#publish();
      }
    } catch (error) {
      if (!isCurrent()) return;
      if (
        error instanceof PcmPlaybackError &&
        error.code === "playback-failure"
      ) {
        this.#fail("audio-playback-failed", runToken, "playback", error);
      } else if (action.kind === "prepare-narration") {
        scheduler.failNarrationPreparation();
        this.#failPreparation(runToken);
      } else if (action.kind === "synthesize") {
        if (scheduler.observe().serviceState === "generating")
          scheduler.failActiveSynthesis();
        this.#fail("tts-service-failed", runToken, "synthesize", error);
      } else {
        if (!operation.startPreflight) scheduler.failServiceTransition();
        this.#fail("tts-service-failed", runToken, action.kind, error);
      }
    }
  }

  async #prepareNarration(
    scheduler: AdaptiveBufferScheduler,
    runToken: number,
  ): Promise<void> {
    const startLocator = this.#continuation;
    if (startLocator === undefined) {
      throw new Error("content-free-preparation-state");
    }
    scheduler.beginNarrationPreparation();
    this.#publish();
    if (runToken !== this.#runToken) return;
    const controller = new AbortController();
    this.#preparationAbort = controller;
    let result: NarrationPreparationResult;
    try {
      result = await this.#publication.prepareNarration({
        startLocator,
        profile: preparationProfile(this.#profileId),
        defaultLanguage: this.#language,
        maximumSegments: PREPARED_BATCH_SEGMENT_LIMIT,
        signal: controller.signal,
      });
    } finally {
      if (this.#preparationAbort === controller) {
        this.#preparationAbort = undefined;
      }
    }
    if (runToken !== this.#runToken) {
      return;
    }
    if (!isPreparationSuccess(result)) {
      this.#preparationFailure = result.status;
      throw new Error("content-free-preparation-failure");
    }
    this.#preparationFailure = undefined;
    const preparedSegments = result.segments.flatMap((prepared) => {
      if (
        isPiperProfile(this.#profileId) &&
        !isPiperSpeakableSegment(prepared)
      ) {
        if (prepared.boundaryReason === "scene-break")
          this.#pendingSceneBoundary = true;
        return [];
      }
      const incomingSceneBreak = this.#pendingSceneBoundary;
      this.#pendingSceneBoundary = false;
      return [{ prepared, incomingSceneBreak }];
    });
    if (preparedSegments.length === 0) {
      scheduler.acceptEmptyPreparedRange(result.status === "complete");
      this.#continuation =
        result.status === "batch" ? result.continuation : undefined;
      return;
    }
    if (this.#identity === undefined || this.#prepared.size !== 0) {
      throw new Error("content-free-preparation-state");
    }
    const entries = preparedSegments.map(({ prepared, incomingSceneBreak }) => {
      const sequence = this.#nextSequence;
      this.#nextSequence += 1;
      const segmentId = this.#createIdentifier!("segment", sequence);
      const contract = decodeNarrationSegmentV1({
        schemaVersion: 1,
        segmentId,
        bookIdentity: this.#publication.book.identity,
        sessionId: this.#identity!.sessionId,
        generationId: this.#identity!.generationId,
        sequence,
        sourceRange: prepared.sourceRange,
        text: prepared.text,
      });
      return Object.freeze({ contract, prepared, incomingSceneBreak });
    });
    for (const entry of entries) {
      this.#prepared.set(entry.contract.segmentId, entry);
      this.#rememberBoundary(entry.contract.sourceRange);
      const next = entry.contract.sourceRange;
      const previous = this.#lastPreparedBoundary;
      if (previous !== undefined) this.#rememberPredecessor(previous, next);
      this.#lastPreparedBoundary = next;
    }
    scheduler.acceptPreparedBatch({
      complete: result.status === "complete",
      segments: entries.map(({ contract, prepared, incomingSceneBreak }) =>
        Object.freeze({
          segmentId: contract.segmentId,
          sequence: contract.sequence,
          sourceRange: contract.sourceRange,
          narrationCodePoints: prepared.measurements.narrationCodePoints,
          narrationUtf8Bytes: prepared.measurements.narrationUtf8Bytes,
          sentenceCount: prepared.measurements.sentenceCount,
          transitionPauseMs:
            playbackTransitionPauseMsForPreparedSegment(prepared),
          ...(incomingSceneBreak ? { incomingSceneBreak: true } : {}),
        }),
      ),
    });
    this.#continuation =
      result.status === "batch" ? result.continuation : undefined;
  }

  async #synthesize(
    scheduler: AdaptiveBufferScheduler,
    segmentId: string,
    runToken: number,
  ): Promise<void> {
    const begunSegmentId = scheduler.beginSynthesis();
    const entry = this.#prepared.get(begunSegmentId);
    if (entry === undefined || begunSegmentId !== segmentId) {
      throw new Error("content-free-synthesis-state");
    }
    const scope = Object.freeze({
      sessionId: entry.contract.sessionId,
      generationId: entry.contract.generationId,
      segmentId: entry.contract.segmentId,
    });
    this.#activeScope = scope;
    this.#synthesisIndex += 1;
    const startedAtMs = this.#clock.nowMs;
    this.#publish();
    if (runToken !== this.#runToken || scheduler !== this.#scheduler) return;
    const metadata = await this.#client.synthesize(entry.contract);
    this.#prepared.delete(begunSegmentId);
    if (runToken !== this.#runToken) {
      return;
    }
    this.#activeScope = undefined;
    const outcome = scheduler.takeCompletedUnitFrom(this.#client);
    if (outcome !== "accepted") {
      throw new Error("content-free-audio-rejection");
    }
    const elapsedMs = Math.max(1, this.#clock.nowMs - startedAtMs);
    this.#estimator.record({
      elapsedMs,
      acceptedSampleFrames: metadata.sampleCountSamples,
    });
    this.#acceptedAudioUnitCount += 1;
    this.#acceptedAudioSampleFrames += metadata.sampleCountSamples;
  }

  #tick(runToken: number): void {
    if (
      this.#closed ||
      runToken !== this.#runToken ||
      this.#player === undefined
    ) {
      return;
    }
    try {
      const player = this.#player.synchronize();
      if (player.state === "failed") {
        this.#fail("audio-playback-failed", runToken, "playback", undefined);
        return;
      }
      this.#episodeMetrics.record(player);
      if (
        (player.playbackRateFallback ?? 0) > this.#handledPlaybackRateFallback
      ) {
        this.#handledPlaybackRateFallback = player.playbackRateFallback!;
        // A newer selection on the same player supersedes this fallback.
        if (player.selectedPlaybackRatePercent === 100) {
          this.#playbackRatePercent = 100;
          this.#playbackRateFallback = true;
          this.#updateRetainedPlaybackRate();
          const revision = ++this.#playbackPreferenceRevision;
          if (!isProtectedPreferenceStatus(this.#playbackPreferenceStatus)) {
            void this.#playbackPreferenceRepository
              .write(100)
              .catch(() => ({ status: "unavailable" as const }))
              .then((result) => {
                if (
                  this.#closed ||
                  revision !== this.#playbackPreferenceRevision
                )
                  return;
                this.#playbackPreferenceStatus =
                  result.status === "saved"
                    ? "ready"
                    : result.status === "invalid-selection"
                      ? "malformed"
                      : result.status;
                this.#publish();
              });
          }
        }
      }
      if (player.state === "complete") {
        this.#playIntent = "inactive";
        this.#stopTicker();
        this.#publish();
        return;
      }
      this.#publish();
      this.#requestPump(runToken);
    } catch (error) {
      this.#fail("audio-playback-failed", runToken, "playback", error);
    }
  }

  #captureFinalMetrics(player: AdaptivePcmPlayer | undefined): void {
    try {
      if (player !== undefined) this.#episodeMetrics.record(player.observe());
    } catch {
      // Diagnostic observation must never prevent owner invalidation/cleanup.
    }
  }

  #fail(
    code: ProductNarrationFailureCode,
    runToken: number,
    action: "playback" | "prepare-service" | "start-service" | "synthesize",
    error: unknown,
  ): void {
    if (runToken !== this.#runToken || this.#recoveryOperation !== undefined) {
      return;
    }
    this.#failure = code;
    this.#terminalState = this.#stateFromActiveOwners();
    const recoveryCode = classifyOperationalFailure(code, action, error);
    const phase = this.#recovery.observe().phase;
    if (phase === "operational") {
      this.#recovery.detectFailure(recoveryCode, this.#profileId);
    } else if (phase !== "recovering") return;
    const providerFailure =
      action === "prepare-service" &&
      isChatterboxProfile(this.#profileId) &&
      error instanceof TtsProcessClientError
        ? error.code
        : undefined;
    const operation = this.#containOperationalFailure(
      phase === "recovering",
      providerFailure,
    );
    this.#recoveryOperation = operation;
    void operation.finally(() => {
      if (this.#recoveryOperation === operation) {
        this.#recoveryOperation = undefined;
      }
    });
  }

  async #containOperationalFailure(
    wasRecovering: boolean,
    providerFailure: TtsProcessClientError["code"] | undefined,
  ): Promise<void> {
    const failedProfileId = this.#profileId;
    const failedLanguage = this.#language;
    const cleanupDeadline =
      this.#clock.nowMs +
      HARDWARE_PROFILE_AUTHORITY_V1.cleanup.finalCleanupMaximumMs;
    const operation = this.#operation;
    const scope = this.#activeScope;
    const scheduler = this.#scheduler;
    const player = this.#player;
    const containmentToken = ++this.#runToken;
    this.#identity = undefined;
    this.#cancelProfileChecks(cleanupDeadline);
    if (!wasRecovering) {
      this.#recovery.markIdentityInvalidated();
    }
    this.#playIntent = "inactive";
    this.#pendingNavigation = undefined;
    const transition = player?.close();
    this.#captureFinalMetrics(player);
    this.#playerAudibleUnsubscribe?.();
    this.#playerAudibleUnsubscribe = undefined;
    this.#stopTicker();
    this.#prepared.clear();
    this.#preparationAbort?.abort();
    this.#preparationAbort = undefined;
    this.#continuation = undefined;
    this.#activeScope = undefined;
    this.#audibleRange = undefined;
    if (!wasRecovering) {
      this.#recovery.markPlaybackAndPreparationReleased();
    }
    this.#publish();

    let cleanupFailure: "cancellation-timeout" | "cleanup-failed" | undefined;
    const terminationMaximumMs =
      HARDWARE_PROFILE_AUTHORITY_V1.cleanup.processTreeTerminationMaximumMs;
    try {
      if (transition === "cancel" && scope !== undefined) {
        await this.#withinCleanupDeadline(
          this.#client.cancel(scope),
          Math.min(cleanupDeadline, this.#clock.nowMs + terminationMaximumMs),
          "cancellation-timeout",
        );
      } else {
        await this.#withinCleanupDeadline(
          this.#client.shutdown(),
          Math.min(cleanupDeadline, this.#clock.nowMs + terminationMaximumMs),
        );
      }
      if (operation?.promise !== undefined) {
        await this.#withinCleanupDeadline(
          operation.promise.catch(() => undefined),
          cleanupDeadline,
        );
      }
      if (transition === "cancel" && scope !== undefined) {
        await this.#withinCleanupDeadline(
          this.#client.shutdown(),
          Math.min(cleanupDeadline, this.#clock.nowMs + terminationMaximumMs),
        );
      }
    } catch (error) {
      const completionRace =
        transition === "cancel" &&
        scope !== undefined &&
        error instanceof TtsProcessClientError &&
        error.code === "tts-service-invalid-state";
      cleanupFailure = completionRace
        ? undefined
        : (error instanceof ProductNarrationRecoveryError &&
              error.recoveryCode === "cancellation-timeout") ||
            (transition === "cancel" &&
              error instanceof TtsProcessClientError &&
              error.code === "tts-service-timeout")
          ? "cancellation-timeout"
          : "cleanup-failed";
      try {
        await this.#withinCleanupDeadline(
          this.#client.shutdown(),
          Math.min(cleanupDeadline, this.#clock.nowMs + terminationMaximumMs),
        );
      } catch {
        cleanupFailure ??= "cleanup-failed";
      }
      if (operation?.promise !== undefined) {
        try {
          await this.#withinCleanupDeadline(
            operation.promise.catch(() => undefined),
            cleanupDeadline,
          );
        } catch {
          cleanupFailure ??= "cleanup-failed";
        }
      }
    }
    if (containmentToken !== this.#runToken) {
      return;
    }
    if (!wasRecovering) {
      this.#recovery.markServiceContained();
      this.#publish();
    }

    try {
      if (player !== undefined) {
        await this.#withinCleanupDeadline(
          player.waitForCleanup(),
          cleanupDeadline,
        );
      }
      try {
        scheduler?.settleServiceStop();
      } catch {
        // A rejected scheduler operation may already be in stopped state.
      }
      const service = this.#client.observe();
      const scheduled = scheduler?.observe();
      const playback = player?.synchronize();
      const verified =
        cleanupFailure === undefined &&
        service.state === "stopped" &&
        service.serviceInstanceId === undefined &&
        !service.hasActiveGeneration &&
        service.retainedAudioUnits === 0 &&
        (scheduled === undefined ||
          (scheduled.retainedAudioUnitCount === 0 &&
            scheduled.discardedAudioUnitCount === 0 &&
            Object.values(scheduled.resourceSnapshot).every(
              (value) => value === 0,
            ))) &&
        (playback === undefined ||
          (playback.retainedAudioUnitCount === 0 &&
            playback.discardedAudioUnitCount === 0));
      if (!verified) {
        cleanupFailure ??= "cleanup-failed";
      }
    } catch {
      cleanupFailure ??= "cleanup-failed";
    }

    if (cleanupFailure === undefined) {
      this.#scheduler = undefined;
      this.#player = undefined;
    }
    if (this.#operation === operation) {
      this.#operation = undefined;
    }
    if (wasRecovering) {
      this.#recovery.markRecoveryFailed();
      this.#failure = "tts-service-failed";
    } else if (cleanupFailure !== undefined) {
      this.#recovery.markCleanupFailed(cleanupFailure);
    } else {
      const sameConfiguration =
        this.#profileId === failedProfileId &&
        this.#language === failedLanguage;
      const probe =
        sameConfiguration && providerFailure === "tts-service-internal-failure"
          ? this.#profileCompatibility?.confirmProviderUnavailable?.(
              failedProfileId,
              failedLanguage,
            )
          : undefined;
      const unavailable =
        probe === undefined
          ? providerFailure === "tts-service-torch-cuda-unavailable"
          : await this.#within(
              probe,
              terminationMaximumMs,
              "cleanup-failed",
            ).catch(() => false);
      if (containmentToken !== this.#runToken || this.#closed) return;
      this.#recovery.markCleanupVerified(
        true,
        unavailable &&
          this.#profileId === failedProfileId &&
          this.#language === failedLanguage,
      );
    }
    this.#publish();
  }

  async #within<T>(
    operation: Promise<T>,
    maximumMs: number,
    failureCode: "cancellation-timeout" | "cleanup-failed",
  ): Promise<T> {
    let timeout: ReturnType<typeof globalThis.setTimeout> | undefined;
    try {
      return await Promise.race([
        operation,
        new Promise<never>((_, reject) => {
          timeout = globalThis.setTimeout(() => {
            reject(new ProductNarrationRecoveryError(failureCode));
          }, maximumMs);
        }),
      ]);
    } finally {
      if (timeout !== undefined) {
        globalThis.clearTimeout(timeout);
      }
    }
  }

  async #withinCleanupDeadline<T>(
    operation: Promise<T>,
    deadline: number,
    failureCode: "cancellation-timeout" | "cleanup-failed" = "cleanup-failed",
  ): Promise<T> {
    const remaining = deadline - this.#clock.nowMs;
    // Inclusive authority: exact deadline is admitted, maximum plus one fails.
    const result = await this.#within(
      operation,
      Math.max(0, remaining) + 1,
      failureCode,
    );
    if (this.#clock.nowMs > deadline)
      throw new ProductNarrationRecoveryError(failureCode);
    return result;
  }

  #failPreparation(runToken: number): void {
    if (runToken !== this.#runToken || this.#failure !== undefined) {
      return;
    }
    this.#failure = "narration-preparation-failed";
    this.#terminalState = this.#stateFromActiveOwners();
    this.#playIntent = "inactive";
    this.#pendingNavigation = undefined;
    this.#publish();
    void this.#stopActiveRun();
  }

  #stateFromActiveOwners(): AdaptivePreparationUiState | undefined {
    const scheduler = this.#scheduler;
    if (scheduler === undefined) {
      return undefined;
    }
    try {
      const player = this.#player?.observe();
      const projected = createAdaptivePreparationUiState({
        mode: this.#selection,
        scheduler: scheduler.observe(),
        ...(player === undefined
          ? {}
          : {
              intentionalBoundaryWait: player.intentionalTransitionPauseActive,
              volumePercent: player.volumePercent,
            }),
      });
      return Object.freeze({
        ...projected,
        phase: "failed",
        canPause: false,
        canResume: false,
        canPlayAvailableAudio: false,
        pauseContinuesPreparation: false,
      });
    } catch {
      return undefined;
    }
  }

  #stopTicker(): void {
    if (this.#tickHandle !== undefined) {
      this.#clearInterval(this.#tickHandle);
      this.#tickHandle = undefined;
    }
  }

  #createSnapshot(): ProductNarrationSnapshot {
    const runToken = this.#runToken;
    const schedulerOwner = this.#scheduler;
    const player = this.#player;
    const playerObservation =
      this.#failure === undefined ? player?.synchronize() : player?.observe();
    if (
      runToken !== this.#runToken ||
      player !== this.#player ||
      schedulerOwner !== this.#scheduler
    )
      return this.#snapshot;
    const scheduler = schedulerOwner?.observe();
    let state = this.#pausedNavigationState ?? this.#terminalState;
    if (
      state === undefined &&
      scheduler !== undefined &&
      playerObservation !== undefined
    ) {
      let estimatedWaitMs: number | undefined;
      try {
        estimatedWaitMs = this.#estimator.estimate(scheduler);
      } catch {
        estimatedWaitMs = undefined;
      }
      state = createAdaptivePreparationUiState({
        mode: this.#selection,
        scheduler,
        ...(estimatedWaitMs === undefined ? {} : { estimatedWaitMs }),
        intentionalBoundaryWait:
          playerObservation.intentionalTransitionPauseActive,
        hasUnfinishedAudioSection:
          playerObservation.activeSequence !== undefined,
        volumePercent: playerObservation.volumePercent,
      });
    }
    const currentBoundaryIndex = this.#currentBoundaryIndex();
    const paused = state?.phase === "paused";
    const retiring =
      schedulerOwner !== undefined && this.#identity === undefined;
    const navigationActive =
      this.#canNavigateBoundary() && currentBoundaryIndex !== undefined;
    return Object.freeze({
      availability: this.#currentAvailability(),
      ...(this.#overdueProfileChecks > 0 && { profileCleanupPending: true }),
      profileId: this.#profileId,
      language: this.#language,
      selection: this.#selection,
      startPreferenceStatus: this.#startPreferenceStatus,
      canPersistStartPreference: !isProtectedPreferenceStatus(
        this.#startPreferenceStatus,
      ),
      playbackRatePercent: this.#playbackRatePercent,
      playbackRateFallback: this.#playbackRateFallback,
      playbackPreferenceStatus: this.#playbackPreferenceStatus,
      canPersistPlaybackPreference: !isProtectedPreferenceStatus(
        this.#playbackPreferenceStatus,
      ),
      state,
      failure: this.#failure,
      preparationFailure: this.#preparationFailure,
      hasConfirmedRendering: this.#hasConfirmedRendering,
      serviceState: this.#client.observe().state,
      metrics: Object.freeze({
        commandToAudibleMs: this.#commandToAudibleMs,
        initialPlaybackLeadMs: scheduler?.initialPlaybackLeadMs ?? null,
        activeRefillIndex: scheduler?.activeRefillIndex,
        refillPlaybackIndex:
          scheduler === undefined ? undefined : this.#runToken,
        lastCompletedRefill: scheduler?.lastCompletedRefill,
        lastPlaybackRateTransition:
          playerObservation?.lastPlaybackRateTransition,
        activeSynthesisIndex:
          this.#activeScope === undefined ? undefined : this.#synthesisIndex,
        stopIndex: this.#stopIndex,
        lastStopCancellation: this.#lastStopCancellation,
        ...this.#episodeMetrics.preview(
          playerObservation,
          ADAPTIVE_BUFFER_AUTHORITY_V1.audioFormat.sampleRateHz,
        ),
        acceptedAudioUnitCount: this.#acceptedAudioUnitCount,
        acceptedAudioSampleFrames: this.#acceptedAudioSampleFrames,
        retainedAudioUnitCount: scheduler?.retainedAudioUnitCount ?? 0,
        discardedAudioUnitCount: scheduler?.discardedAudioUnitCount ?? 0,
      }),
      navigation: Object.freeze({
        canStart:
          this.#readerPlacementAvailable &&
          !this.#readerPlacementPending &&
          this.#pendingNavigation === undefined &&
          (!paused ||
            (!this.#closed && !retiring && this.#configurationChanges === 0)),
        ...(paused && {
          resumeRequiresStart: schedulerOwner === undefined || retiring,
        }),
        playIntent: this.#playIntent,
        settling:
          this.#pendingNavigation !== undefined || this.#readerPlacementPending,
        canGoPrevious:
          navigationActive && this.#knownNeighbor(-1) !== undefined,
        canGoNext: navigationActive && this.#knownNeighbor(1) !== undefined,
        ...(this.#navigationFeedback === undefined
          ? {}
          : { feedback: this.#navigationFeedback }),
      }),
      recovery: this.#recovery.observe(),
    });
  }

  #publish(): void {
    this.#snapshot = this.#createSnapshot();
    for (const listener of this.#listeners) {
      listener();
    }
  }
}
