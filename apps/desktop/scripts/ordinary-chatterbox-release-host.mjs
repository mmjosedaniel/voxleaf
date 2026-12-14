import { createHash } from "node:crypto";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { clearTimeout, setTimeout } from "node:timers";
import {
  access,
  copyFile,
  lstat,
  mkdtemp,
  readFile,
  rename,
  rm,
  rmdir,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  WebDriverClient,
  WebDriverClientError,
} from "./native-webdriver-client.mjs";
import { createAcquisitionFileBarrier } from "./acquisition-file-barrier.mjs";
import { exerciseOptionalDownloadProbe } from "./optional-download-probe.mjs";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(scriptDirectory, "../../..");
const PROFILE_ID = "chatterbox-multilingual-v3-cuda-bf16-default-v4";
const APPLICATION_ID = "com.voxleaf.desktop";
const APPLICATION_NAME = "VoxLeaf";
const DEFAULT_INSTALLER = path.join(
  repositoryRoot,
  "apps/desktop/src-tauri/target/release/bundle/nsis/VoxLeaf_0.1.0_x64-setup.exe",
);
const DEFAULT_RECEIPT = path.join(
  repositoryRoot,
  "apps/desktop/src-tauri/release/ordinary-chatterbox-journey-evidence-v2.json",
);
const STARTUP_TIMEOUT_MS = 90_000;
const ACQUISITION_TIMEOUT_MS = 8 * 60 * 60 * 1_000;
const POLL_INTERVAL_MS = 250;
const OPTIONAL_FAILURE_CODES = Object.freeze([
  "tts-optional-profile-busy",
  "tts-optional-profile-cancelled",
  "tts-optional-profile-cleanup-failed",
  "tts-optional-profile-download-failed",
  "tts-optional-profile-incompatible-host",
  "tts-optional-profile-insufficient-space",
  "tts-optional-profile-invalid",
  "tts-optional-profile-unavailable",
]);
const WEBDRIVER_SHUTDOWN_TIMEOUT_MS = 15_000;
const PROFILE_CLEANUP_ATTEMPTS = 8;
const UNINSTALL_STABLE_ABSENCE_OBSERVATIONS = 5;
const OBSERVABLE_STAGES = new Set([
  "preflight-artifact",
  "preflight-ordinary-session",
  "preflight-ordinary-release-boundary",
  "preflight-ordinary-host-gate",
  "preflight-hostile-session",
  "preflight-hostile-release-boundary",
  "preflight-hostile-host-gate",
  "journey-preflight-artifact",
  "journey-install",
  "journey-ordinary-session",
  "journey-ordinary-release-boundary",
  "journey-ordinary-host-gate",
  "journey-hostile-session",
  "journey-hostile-release-boundary",
  "journey-hostile-host-gate",
  "journey-optional-snapshot",
  "journey-download-cancel",
  "journey-download-retry",
  "journey-cleanup-failure",
  "journey-verification-cancel",
  "journey-chatterbox-es",
  "journey-chatterbox-en",
  "journey-restart",
  "journey-remove",
  "journey-piper-es",
  "journey-piper-en",
  "journey-reinstall",
  "journey-uninstall",
]);
const DEVELOPMENT_ENVIRONMENT_KEYS = Object.freeze([
  "VOXLEAF_TTS_DEV_ENABLED",
  "VOXLEAF_TTS_DEV_PYTHON",
  "VOXLEAF_TTS_DEV_MODEL_ROOT",
  "VOXLEAF_TTS_PIPER_ENABLED",
  "VOXLEAF_TTS_PIPER_PYTHON",
  "VOXLEAF_TTS_PIPER_MODEL_ROOT",
  "VOXLEAF_TTS_PIPER_EN_ENABLED",
  "VOXLEAF_TTS_PIPER_EN_PYTHON",
  "VOXLEAF_TTS_PIPER_EN_MODEL_ROOT",
  "VOXLEAF_TTS_CHATTERBOX_ENABLED",
  "VOXLEAF_TTS_CHATTERBOX_PYTHON",
  "VOXLEAF_TTS_CHATTERBOX_MODEL_ROOT",
  "VOXLEAF_CHATTERBOX_VALIDATION_PACKAGE_ROOT",
  "PYTHONHOME",
  "PYTHONUSERBASE",
  "VIRTUAL_ENV",
  "CONDA_PREFIX",
  "CONDA_DEFAULT_ENV",
]);
const REQUIRED_RESOURCES = Object.freeze([
  "resources/tts/voxleaf-piper-core-v1/runtime-manifest-v1.json",
  "resources/release/optional/chatterbox/optional-package-manifest-v9.json",
  "resources/release/optional/chatterbox/runtime-package-evidence-v9.json",
  "resources/release/optional/chatterbox/source-manifest-v9.json",
  "resources/release/optional/chatterbox/THIRD-PARTY-NOTICES.md",
]);
const FORBIDDEN_ARTIFACT_PATHS = Object.freeze([
  "resources/release/optional/chatterbox/optional-package-validation-overlay-v1.json",
  "resources/release/optional/chatterbox-validation",
]);

function fail(code) {
  throw new Error(`ordinary-chatterbox-release-host:${code}`);
}

export function createStageReporter(
  write = (line) => process.stdout.write(line),
) {
  return Object.freeze({
    mark(stage) {
      if (!OBSERVABLE_STAGES.has(stage)) fail("stage");
      write(`ordinary-chatterbox-release-host:stage=${stage}\n`);
    },
  });
}

function isAbsoluteWindowsPath(value) {
  return typeof value === "string" && path.isAbsolute(value);
}

function option(arguments_, name) {
  const index = arguments_.indexOf(name);
  return index === -1 ? undefined : arguments_[index + 1];
}

export function parseArguments(arguments_, environment = process.env) {
  const mode = option(arguments_, "--mode") ?? "preflight";
  const userProfile = environment.USERPROFILE;
  const installedRoot =
    option(arguments_, "--installed-root") ??
    (environment.LOCALAPPDATA === undefined
      ? undefined
      : path.join(environment.LOCALAPPDATA, APPLICATION_NAME));
  const installer = option(arguments_, "--installer") ?? DEFAULT_INSTALLER;
  const receipt = option(arguments_, "--receipt") ?? DEFAULT_RECEIPT;
  const tauriDriver =
    option(arguments_, "--tauri-driver") ??
    environment.VOXLEAF_TAURI_DRIVER_PATH ??
    (userProfile === undefined
      ? undefined
      : path.join(userProfile, ".cargo", "bin", "tauri-driver.exe"));
  const edgeDriver =
    option(arguments_, "--edge-driver") ??
    environment.VOXLEAF_EDGE_DRIVER_PATH ??
    (userProfile === undefined
      ? undefined
      : path.join(userProfile, ".cargo", "bin", "msedgedriver.exe"));
  if (!new Set(["preflight", "journey", "download-probe"]).has(mode))
    fail("mode");
  if (
    mode === "download-probe" &&
    arguments_.includes("--exercise-acquisition-corrections")
  )
    fail("probe-cannot-run-full-corrections");
  if (!isAbsoluteWindowsPath(installedRoot)) fail("installed-root");
  if (mode !== "preflight" && !isAbsoluteWindowsPath(installer))
    fail("installer");
  if (mode !== "preflight" && !isAbsoluteWindowsPath(receipt)) fail("receipt");
  for (const [name, value] of [
    ["tauri-driver", tauriDriver],
    ["edge-driver", edgeDriver],
  ]) {
    if (value !== undefined && !isAbsoluteWindowsPath(value)) fail(name);
  }
  return Object.freeze({
    mode,
    exerciseAcquisitionCorrections: arguments_.includes(
      "--exercise-acquisition-corrections",
    ),
    installedRoot: path.resolve(installedRoot),
    installer: installer === undefined ? undefined : path.resolve(installer),
    receipt: path.resolve(receipt),
    tauriDriver:
      tauriDriver === undefined ? undefined : path.resolve(tauriDriver),
    edgeDriver: edgeDriver === undefined ? undefined : path.resolve(edgeDriver),
  });
}

async function sha256(file) {
  return createHash("sha256")
    .update(await readFile(file))
    .digest("hex");
}

export function releaseEnvironment(
  environment,
  { tauriDriver, edgeDriver } = {},
) {
  const sanitized = { ...environment };
  for (const key of DEVELOPMENT_ENVIRONMENT_KEYS) delete sanitized[key];
  // Keep only OS-owned tooling needed by the measurement harness. A decoy is
  // first and no Python, Rust, Cargo, Node, uv, pip, or repository path is kept.
  const systemRoot = environment.SystemRoot ?? "C:\\Windows";
  sanitized.PATH = [
    path.join(tmpdir(), "voxleaf-ordinary-release-no-path"),
    path.join(systemRoot, "System32"),
    path.join(systemRoot, "System32", "WindowsPowerShell", "v1.0"),
  ].join(path.delimiter);
  if (tauriDriver !== undefined)
    sanitized.VOXLEAF_TAURI_DRIVER_PATH = tauriDriver;
  if (edgeDriver !== undefined) sanitized.VOXLEAF_EDGE_DRIVER_PATH = edgeDriver;
  return Object.freeze(sanitized);
}

export function hostileReleaseEnvironment(environment, options = {}) {
  const hostile = { ...releaseEnvironment(environment, options) };
  const decoyRoot = path.join(tmpdir(), "voxleaf-ordinary-release-hostile");
  for (const key of DEVELOPMENT_ENVIRONMENT_KEYS) {
    hostile[key] = key.endsWith("_ENABLED") ? "1" : decoyRoot;
  }
  return Object.freeze(hostile);
}

export function assertNoDevelopmentEnvironment(environment) {
  for (const key of DEVELOPMENT_ENVIRONMENT_KEYS) {
    if (environment[key] !== undefined) fail("development-environment");
  }
  if (!environment.PATH?.includes("voxleaf-ordinary-release-no-path")) {
    fail("hostile-path");
  }
}

export function assertHostileDevelopmentEnvironment(environment) {
  for (const key of DEVELOPMENT_ENVIRONMENT_KEYS) {
    if (environment[key] === undefined) fail("hostile-development-environment");
  }
  if (!environment.PATH?.includes("voxleaf-ordinary-release-no-path")) {
    fail("hostile-path");
  }
}

function isMissing(error) {
  return error && typeof error === "object" && error.code === "ENOENT";
}

async function existingFile(file, code) {
  try {
    const metadata = await lstat(file);
    if (!metadata.isFile() || metadata.isSymbolicLink()) fail(code);
  } catch (error) {
    if (error?.message?.includes(`ordinary-chatterbox-release-host:${code}`))
      throw error;
    fail(code);
  }
}

async function existingDirectory(directory, code) {
  try {
    const metadata = await lstat(directory);
    if (!metadata.isDirectory() || metadata.isSymbolicLink()) fail(code);
  } catch (error) {
    if (error?.message?.includes(`ordinary-chatterbox-release-host:${code}`))
      throw error;
    fail(code);
  }
}

export async function validateOrdinaryArtifact(installedRoot) {
  await existingDirectory(installedRoot, "installed-root-missing");
  await existingFile(
    path.join(installedRoot, "voxleaf-desktop.exe"),
    "binary-missing",
  );
  const manifestPath = path.join(
    installedRoot,
    "resources/release/optional/chatterbox/optional-package-manifest-v9.json",
  );
  for (const resource of REQUIRED_RESOURCES) {
    await existingFile(path.join(installedRoot, resource), "resource-missing");
  }
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  if (
    manifest?.availability !== "downloadable" ||
    manifest?.identity?.packageVersion !== "9" ||
    manifest?.layout?.installed !== "cb/9" ||
    manifest?.runtime?.releaseTag !== "chatterbox-runtime-v9" ||
    manifest?.runtimeCorrection !== undefined ||
    manifest?.withholdingReason !== undefined ||
    manifest?.measurements?.downloadBytes !== 8_240_887_439 ||
    manifest?.measurements?.installedBytes !== 8_237_316_655 ||
    manifest?.measurements?.temporaryBytes !== 13_272_822_954 ||
    manifest?.measurements?.minimumFreeBytes !== 20_000_000_000
  ) {
    fail("ordinary-manifest-authority");
  }
  for (const relativePath of FORBIDDEN_ARTIFACT_PATHS) {
    try {
      await access(path.join(installedRoot, relativePath));
      fail("validation-artifact-present");
    } catch (error) {
      if (error?.message?.includes("validation-artifact-present")) throw error;
      if (!isMissing(error)) fail("validation-artifact-check");
    }
  }
  return Object.freeze({
    executable: path.join(installedRoot, "voxleaf-desktop.exe"),
    manifest,
  });
}

export function journeySteps() {
  return Object.freeze([
    "preflight",
    "install",
    "gate",
    "consent",
    "cancel-download",
    "verify-staging-cleanup",
    "retry-download",
    "activate",
    "offline-chatterbox-es",
    "offline-chatterbox-en",
    "restart",
    "remove",
    "offline-piper-after-removal-es",
    "offline-piper-after-removal-en",
    "reinstall-optional-package",
    "verify-reinstalled-package",
    "uninstall",
  ]);
}

export async function createJourneyReceipt({ installer, executable }) {
  const installerMetadata = await stat(installer);
  const executableMetadata = await stat(executable);
  return Object.freeze({
    schemaVersion: 1,
    application: Object.freeze({
      identifier: APPLICATION_ID,
      platform: "windows-x86_64",
      version: "0.1.0",
    }),
    artifact: Object.freeze({
      installer: Object.freeze({
        fileName: path.basename(installer),
        sizeBytes: installerMetadata.size,
        sha256: await sha256(installer),
      }),
      applicationBinary: Object.freeze({
        fileName: path.basename(executable),
        sizeBytes: executableMetadata.size,
        sha256: await sha256(executable),
      }),
    }),
    result: "passed",
    steps: journeySteps(),
    outcomes: Object.freeze({
      releaseLockedRuntime: true,
      cleanDevelopmentEnvironmentPassed: true,
      hostileDevelopmentEnvironmentPassed: true,
      nativeCompatibilityGatePassed: true,
      downloadCancellationCleanupPassed: true,
      bilingualOfflineNarrationPassed: true,
      restartDiscoveryPassed: true,
      removalPassed: true,
      piperAfterRemovalPassed: true,
      optionalPackageReinstallPassed: true,
      privateBookTextLogged: false,
    }),
  });
}

export function evaluateHostGate(report, requirements) {
  const knownAtLeast = (quantity, minimum) =>
    quantity?.status === "known" &&
    Number.isSafeInteger(quantity.value) &&
    Number.isSafeInteger(minimum) &&
    minimum > 0 &&
    quantity.value >= minimum;
  const cuda = report?.providers?.cuda;
  const capability = report?.cudaComputeCapability;
  return (
    report?.schemaVersion === 1 &&
    requirements?.profileId === PROFILE_ID &&
    report?.probeStatus === "complete" &&
    report?.platform?.operatingSystem === "windows" &&
    report?.platform?.architecture === "x86_64" &&
    knownAtLeast(
      report?.processor?.logicalProcessorCount,
      requirements.minimumLogicalProcessors,
    ) &&
    knownAtLeast(
      report?.memory?.totalPhysicalMiB,
      requirements.minimumTotalRamMiB,
    ) &&
    knownAtLeast(
      report?.memory?.availablePhysicalMiB,
      requirements.minimumAvailableRamMiB,
    ) &&
    cuda?.availability === "available" &&
    cuda?.deviceClass === "discrete-gpu" &&
    cuda?.precisions?.bfloat16 === "available" &&
    capability?.status === "known" &&
    capability.major === 12 &&
    capability.minor === 0 &&
    knownAtLeast(
      cuda?.dedicatedMemoryMiB,
      requirements.minimumTotalDedicatedVramMiB,
    ) &&
    knownAtLeast(
      cuda?.availableDedicatedMemoryMiB,
      requirements.minimumAvailableDedicatedVramMiB,
    )
  );
}

function appDataRoot() {
  if (!process.env.LOCALAPPDATA) fail("local-app-data");
  return path.join(process.env.LOCALAPPDATA, APPLICATION_ID);
}

function installRoot() {
  if (!process.env.LOCALAPPDATA) fail("local-app-data");
  return path.join(process.env.LOCALAPPDATA, APPLICATION_NAME);
}

function assertExactRootWithin(parent, candidate, expectedName, code) {
  const resolvedParent = path.resolve(parent);
  const resolvedCandidate = path.resolve(candidate);
  if (
    path.dirname(resolvedCandidate).toLowerCase() !==
      resolvedParent.toLowerCase() ||
    path.basename(resolvedCandidate).toLowerCase() !==
      expectedName.toLowerCase()
  ) {
    fail(code);
  }
}

async function waitFor(condition, timeoutMs, code) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await condition()) return;
    await delay(POLL_INTERVAL_MS);
  }
  fail(code);
}

export function processTerminated(child) {
  return child.exitCode !== null || child.signalCode !== null;
}

async function waitForProcessExit(child) {
  if (processTerminated(child)) return;
  await Promise.race([
    new Promise((resolve) => child.once("exit", resolve)),
    delay(WEBDRIVER_SHUTDOWN_TIMEOUT_MS),
  ]);
  if (!processTerminated(child)) fail("webdriver-shutdown");
}

export async function removeWebDriverProfile(
  directory,
  removeDirectory = rm,
  wait = delay,
) {
  let lastError;
  for (let attempt = 0; attempt < PROFILE_CLEANUP_ATTEMPTS; attempt += 1) {
    try {
      await removeDirectory(directory, {
        recursive: true,
        force: true,
        maxRetries: 4,
        retryDelay: 200,
      });
      return;
    } catch (error) {
      lastError = error;
      if (error?.code !== "EBUSY" && error?.code !== "EPERM") throw error;
      await wait((attempt + 1) * POLL_INTERVAL_MS);
    }
  }
  throw lastError;
}

export async function waitForStableInstallRootAbsence(
  installedRoot,
  inspect = lstat,
  wait = delay,
) {
  let consecutiveMissing = 0;
  const deadline = Date.now() + WEBDRIVER_SHUTDOWN_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      await inspect(installedRoot);
      consecutiveMissing = 0;
    } catch (error) {
      if (!isMissing(error)) throw error;
      consecutiveMissing += 1;
      if (consecutiveMissing >= UNINSTALL_STABLE_ABSENCE_OBSERVATIONS) return;
    }
    await wait(POLL_INTERVAL_MS);
  }
  fail("uninstall-root-retained");
}

async function reserveLoopbackPorts() {
  const { createServer } = await import("node:net");
  const servers = [];
  try {
    const reservations = await Promise.allSettled(
      [0, 1].map(async () => {
        const server = createServer();
        servers.push(server);
        server.unref();
        await new Promise((resolve, reject) => {
          const listening = () => {
            server.off("error", failed);
            resolve();
          };
          const failed = (error) => {
            server.off("listening", listening);
            server.off("error", failed);
            reject(error);
          };
          server.once("error", failed);
          server.once("listening", listening);
          try {
            server.listen(0, "127.0.0.1");
          } catch (error) {
            failed(error);
          }
        });
        const address = server.address();
        if (typeof address !== "object" || address === null)
          fail("driver-port");
        return address.port;
      }),
    );
    return reservations.map((reservation) => {
      if (reservation.status !== "fulfilled") fail("driver-port");
      return reservation.value;
    });
  } finally {
    const closed = await Promise.allSettled(
      servers
        .filter((server) => server.listening)
        .map(
          (server) =>
            new Promise((resolve, reject) => {
              server.close((error) => (error ? reject(error) : resolve()));
            }),
        ),
    );
    if (closed.some((result) => result.status === "rejected"))
      fail("driver-port");
  }
}

class SessionCleanupError extends AggregateError {
  constructor(errors) {
    super(errors, "ordinary-chatterbox-release-host:session-close");
  }
}

export function createOrdinarySessionCloser({
  client,
  driverProcess,
  profileDirectory,
}) {
  let closing;
  return () => {
    closing ??= (async () => {
      const errors = [];
      await client.deleteSession().catch((error) => errors.push(error));
      try {
        // A failed spawn never acquired a process. Do not mistake its null
        // exit fields for an uncertain still-running driver.
        if (driverProcess.pid !== undefined) {
          if (!processTerminated(driverProcess)) driverProcess.kill();
          await waitForProcessExit(driverProcess);
        }
        await removeWebDriverProfile(profileDirectory);
      } catch (error) {
        errors.push(error);
      }
      if (errors.length > 0) throw new SessionCleanupError(errors);
    })();
    return closing;
  };
}

async function createOrdinarySession({ executable, environment }) {
  const tauriDriver = environment.VOXLEAF_TAURI_DRIVER_PATH;
  const edgeDriver = environment.VOXLEAF_EDGE_DRIVER_PATH;
  if (
    !isAbsoluteWindowsPath(tauriDriver) ||
    !isAbsoluteWindowsPath(edgeDriver)
  ) {
    fail("webdriver-path");
  }
  const [driverPort, nativePort] = await reserveLoopbackPorts();
  const profileDirectory = await mkdtemp(
    path.join(tmpdir(), "voxleaf-ordinary-webdriver-"),
  );
  const driverProcess = spawn(
    tauriDriver,
    [
      "--port",
      String(driverPort),
      "--native-port",
      String(nativePort),
      "--native-driver",
      edgeDriver,
    ],
    {
      cwd: repositoryRoot,
      env: environment,
      stdio: "ignore",
      windowsHide: true,
    },
  );
  const started = new Promise((resolve, reject) => {
    driverProcess.once("spawn", resolve);
    driverProcess.once("error", reject);
  });
  const client = new WebDriverClient(`http://127.0.0.1:${driverPort}`, {
    requestTimeoutMs: STARTUP_TIMEOUT_MS,
  });
  const close = createOrdinarySessionCloser({
    client,
    driverProcess,
    profileDirectory,
  });
  try {
    await started;
    await waitFor(
      () => client.isReady(),
      STARTUP_TIMEOUT_MS,
      "webdriver-startup",
    );
    await client.createSession(executable, profileDirectory);
    await waitFor(
      async () =>
        (await client.execute(
          'return document.querySelector("#root")?.childElementCount > 0;',
        )) === true,
      STARTUP_TIMEOUT_MS,
      "application-startup",
    );
  } catch (error) {
    try {
      await close();
    } catch (cleanupError) {
      throw new SessionCleanupError([error, cleanupError]);
    }
    throw error;
  }
  return Object.freeze({
    client,
    close,
  });
}

async function invoke(client, command, payload = undefined) {
  return await client.execute(
    `return globalThis.__TAURI_INTERNALS__?.invoke(${JSON.stringify(command)}, ${JSON.stringify(payload)});`,
  );
}

async function waitForOptionalState(
  client,
  expected,
  timeout = STARTUP_TIMEOUT_MS,
  attempt,
) {
  let snapshot;
  await waitFor(
    async () => {
      if (attempt !== undefined) await assertDownloadPending(client, attempt);
      snapshot = await invoke(client, "optional_chatterbox_snapshot");
      if (snapshot?.state === "failed" && expected !== "failed") {
        fail(`acquisition-${optionalFailureCode(snapshot.failure)}`);
      }
      return snapshot?.state === expected;
    },
    timeout,
    `optional-${expected}`,
  );
  return snapshot;
}

function optionalFailureCode(error) {
  return OPTIONAL_FAILURE_CODES.includes(error) ? error : "unclassified";
}

async function reviewAcquisition(client) {
  let result;
  try {
    result = await client.execute(`
      return Promise.resolve().then(() => globalThis.__TAURI_INTERNALS__.invoke(
        "select_optional_chatterbox", ${JSON.stringify({ profileId: PROFILE_ID })}
      )).then(
        snapshot => ({ confirmationId: snapshot?.state === "confirming" ? snapshot.confirmationId : null }),
        error => ({ failure: ${JSON.stringify(OPTIONAL_FAILURE_CODES)}.includes(error) ? error : "unclassified" })
      );`);
  } catch {
    fail("review-bridge-failed");
  }
  if (result?.failure !== undefined)
    fail(`review-${optionalFailureCode(result.failure)}`);
  if (
    typeof result?.confirmationId !== "string" ||
    !/^[1-9][0-9]{0,19}$/u.test(result.confirmationId)
  )
    fail("consent-state");
  return result.confirmationId;
}

let acquisitionAttempt = 0;

// Installed is published before native cleanup completes. Observe the exact
// invocation's outcome alongside progress, and retain only bounded codes.
async function startAcquisition(client, confirmationId) {
  const attempt = ++acquisitionAttempt;
  try {
    await client.execute(`
      const owned = { attempt: ${attempt}, status: "pending" };
      globalThis.__voxleafOwnedDownload = owned;
      Promise.resolve().then(() => globalThis.__TAURI_INTERNALS__.invoke(
        "download_optional_chatterbox", ${JSON.stringify({ profileId: PROFILE_ID, confirmationId })}
      )).then(
        result => {
          owned.state = ["absent", "installed"].includes(result?.state) ? result.state : null;
          owned.status = "fulfilled";
        },
        error => {
          owned.failure = ${JSON.stringify(OPTIONAL_FAILURE_CODES)}.includes(error) ? error : "unclassified";
          owned.status = "rejected";
        }
      ); return true;`);
  } catch {
    fail("download-bridge-failed");
  }
  return attempt;
}

async function observeDownload(client, attempt) {
  let result;
  try {
    result = await client.execute("return globalThis.__voxleafOwnedDownload;");
  } catch {
    fail("download-observation-bridge-failed");
  }
  if (result?.attempt !== attempt) fail("download-attempt-replaced");
  return result;
}

async function assertDownloadPending(client, attempt) {
  const result = await observeDownload(client, attempt);
  if (result.status === "rejected")
    fail(`download-${optionalFailureCode(result.failure)}`);
  if (result.status !== "pending") fail("download-progress-ended");
}

async function waitForDownloadSettlement(client, attempt, timeout) {
  let result;
  await waitFor(
    async () => {
      result = await observeDownload(client, attempt);
      return result.status !== "pending";
    },
    timeout,
    "download-terminal-timeout",
  );
  return result;
}

async function requireDownloadState(client, attempt, expected, timeout) {
  const result = await waitForDownloadSettlement(client, attempt, timeout);
  if (result.status === "rejected")
    fail(`download-${optionalFailureCode(result.failure)}`);
  if (result.status !== "fulfilled" || result.state !== expected)
    fail("download-terminal-failed");
}

async function completeAcquisition(client) {
  const attempt = await startAcquisition(
    client,
    await reviewAcquisition(client),
  );
  await requireDownloadState(
    client,
    attempt,
    "installed",
    ACQUISITION_TIMEOUT_MS,
  );
}

async function assertAbsent(file, code, inspect = lstat) {
  try {
    await inspect(file);
  } catch (error) {
    if (isMissing(error)) return;
    throw error;
  }
  fail(code);
}

// Real OS file handles exercise the ordinary installed binary. There are no
// injected native commands, altered artifacts, or development runtime overlays.
async function exerciseAcquisitionCorrections(client, dataRoot, stages) {
  const staging = path.join(dataRoot, "tts", "staging", PROFILE_ID);
  const operation = path.join(staging, "operation");
  stages.mark("journey-cleanup-failure");
  const cleanupDownload = await startAcquisition(
    client,
    await reviewAcquisition(client),
  );
  await waitForOptionalState(
    client,
    "downloading",
    STARTUP_TIMEOUT_MS,
    cleanupDownload,
  );
  await waitFor(
    async () => {
      await assertDownloadPending(client, cleanupDownload);
      try {
        return (await lstat(path.join(operation, "downloads"))).isDirectory();
      } catch (error) {
        if (isMissing(error)) return false;
        throw error;
      }
    },
    STARTUP_TIMEOUT_MS,
    "cleanup-barrier-directory",
  );
  const cleanup = createAcquisitionFileBarrier(
    "cleanup",
    path.join(operation, "cancellation-cleanup-probe.lock"),
  );
  let failed;
  try {
    await cleanup.waitFor("ready");
    await invoke(client, "cancel_optional_chatterbox", {
      profileId: PROFILE_ID,
    });
    failed = await waitForOptionalState(client, "failed");
    if (failed.failure !== "tts-optional-profile-cleanup-failed")
      fail("cleanup-failure-code");
    const settled = await waitForDownloadSettlement(
      client,
      cleanupDownload,
      STARTUP_TIMEOUT_MS,
    );
    if (settled.status !== "rejected" || settled.failure !== failed.failure)
      fail("cleanup-terminal-state");
    // Selection must be admitted after the worker has terminated.
    await reviewAcquisition(client);
  } finally {
    await cleanup.close();
  }
  await invoke(client, "cancel_optional_chatterbox", { profileId: PROFILE_ID });
  await waitForOptionalState(client, "absent");
  await assertAbsent(staging, "cleanup-retry-staging-retained");

  stages.mark("journey-verification-cancel");
  const verificationDownload = await startAcquisition(
    client,
    await reviewAcquisition(client),
  );
  const lastModel = path.join(
    operation,
    "package",
    "models",
    "Cangjie5_TC.json",
  );
  await waitFor(
    async () => {
      await assertDownloadPending(client, verificationDownload);
      const snapshot = await invoke(client, "optional_chatterbox_snapshot");
      if (snapshot?.state === "failed")
        fail(`verification-download-${optionalFailureCode(snapshot.failure)}`);
      if (snapshot?.state === "installed")
        fail("verification-barrier-window-missed");
      try {
        return (await lstat(lastModel)).isFile();
      } catch (error) {
        if (isMissing(error)) return false;
        throw error;
      }
    },
    ACQUISITION_TIMEOUT_MS,
    "verification-model-staged",
  );
  const verification = createAcquisitionFileBarrier("verification", lastModel);
  let cancelLatencyMs;
  try {
    await verification.waitFor("ready");
    await verification.waitFor("reached");
    await waitForOptionalState(client, "verifying");
    const started = performance.now();
    const cancelled = await invoke(client, "cancel_optional_chatterbox", {
      profileId: PROFILE_ID,
    });
    cancelLatencyMs = Math.round(performance.now() - started);
    if (cancelled?.state !== "verifying" || cancelLatencyMs > 5_000)
      fail("verification-cancel-not-responsive");
    const removal = await client.execute(
      `return globalThis.__TAURI_INTERNALS__.invoke("remove_optional_chatterbox", { profileId: ${JSON.stringify(PROFILE_ID)} }).then(() => "unexpected-success", error => error);`,
    );
    if (removal !== "tts-optional-profile-busy")
      fail("verification-removal-not-busy");
  } finally {
    await verification.close();
  }
  await waitForOptionalState(client, "absent");
  await requireDownloadState(
    client,
    verificationDownload,
    "absent",
    STARTUP_TIMEOUT_MS,
  );
  await assertAbsent(staging, "verification-staging-retained");
  await assertAbsent(
    path.join(dataRoot, "tts", "cb", "9"),
    "cancelled-package-installed",
  );
  return {
    cleanupFailure: failed.failure,
    retryAdmitted: true,
    verificationCancelLatencyMs: cancelLatencyMs,
    cancelledBeforeCommit: true,
    stagingRemoved: true,
  };
}

export function isRetriableHostGateError(error) {
  return (
    error instanceof WebDriverClientError &&
    error.code === "webdriver-command-failed"
  );
}

async function hostGate(client) {
  // The renderer starts its own native probe at mount. The native guard rejects
  // overlap, so retry only that content-free WebDriver failure until the first
  // probe releases the guard. Other driver failures remain immediate errors.
  // The installed snapshot projects the same manifest requirements and
  // effective capacity reserve used by native acquisition.
  const requirements = await invoke(client, "optional_chatterbox_snapshot");
  let report;
  await waitFor(
    async () => {
      try {
        report = await invoke(client, "detect_host_profile_compatibility");
        return true;
      } catch (error) {
        if (isRetriableHostGateError(error)) return false;
        throw error;
      }
    },
    STARTUP_TIMEOUT_MS,
    "host-probe-unavailable",
  );
  if (!evaluateHostGate(report, requirements)) fail("host-gate");
  return report;
}

async function releaseBoundary(client) {
  const enabled = await invoke(client, "release_locked_runtime_enabled");
  if (enabled !== true) fail("release-runtime-not-locked");
  const qwenAvailable = await invoke(
    client,
    "tts_profile_configuration_available",
    { profileId: "qwen3-tts-1-7b-customvoice-cuda-bf16-serena-es-v8" },
  );
  if (qwenAvailable !== false) fail("development-profile-available");
}

export async function runNativeSmoke(
  executable,
  arguments_,
  environment,
  code,
) {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [executable, ...arguments_], {
      cwd: repositoryRoot,
      env: environment,
      stdio: ["inherit", "inherit", "inherit", "ipc"],
      windowsHide: true,
    });
    let receiptCount = 0;
    let cleanupConfirmed = false;
    let processError;
    child.on("message", (message) => {
      if (message?.type !== "voxleaf-native-cleanup") return;
      receiptCount += 1;
      cleanupConfirmed = message.ok === true;
    });
    child.once("error", (error) => {
      processError = error;
    });
    child.once("close", (exitCode) => {
      const failure =
        processError ?? new Error(`ordinary-chatterbox-release-host:${code}`);
      if (processError && child.pid === undefined) reject(failure);
      else if (processError || receiptCount !== 1 || !cleanupConfirmed)
        reject(new SessionCleanupError([failure]));
      else if (exitCode !== 0) reject(failure);
      else resolve();
    });
  });
}

async function runBilingualSmoke(executable, profileId, language, environment) {
  await runNativeSmoke(
    path.join(scriptDirectory, "native-startup-smoke.mjs"),
    [
      "--adaptive-tts-exact-host",
      `--tts-profile=${profileId}`,
      `--tts-language=${language}`,
      "--executable",
      executable,
    ],
    environment,
    "offline-narration",
  );
}

const installerSpawnFailures = new WeakSet();
const installerContainmentFailures = new WeakSet();

async function runOwnedInstaller(
  installer,
  environment,
  { timeoutMilliseconds = 120_000 } = {},
) {
  if (
    !Number.isSafeInteger(timeoutMilliseconds) ||
    timeoutMilliseconds < 1 ||
    timeoutMilliseconds > 120_000
  ) {
    fail("installer-timeout-budget");
  }
  await new Promise((resolve, reject) => {
    let settled = false;
    let output = "";
    const child = spawn(
      path.join(
        environment.SystemRoot ?? "C:\\Windows",
        "System32",
        "WindowsPowerShell",
        "v1.0",
        "powershell.exe",
      ),
      [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        path.join(repositoryRoot, "scripts/run-owned-windows-installer.ps1"),
        "-InstallerPath",
        installer,
        "-TimeoutMilliseconds",
        String(timeoutMilliseconds),
      ],
      {
        cwd: repositoryRoot,
        env: environment,
        stdio: ["ignore", "pipe", "ignore"],
        windowsHide: true,
      },
    );
    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(watchdog);
      if (error === undefined) resolve();
      else reject(error);
    };
    const unverified = () => {
      const error = new Error(
        "ordinary-chatterbox-release-host:installer-containment-unverified",
      );
      installerContainmentFailures.add(error);
      finish(error);
    };
    // The helper owns a kill-on-close Job before the target is resumed. Failure
    // to receive its containment receipt must never authorize data restoration.
    const watchdog = setTimeout(() => {
      child.kill();
      child.stdout.destroy();
      child.unref();
      unverified();
    }, timeoutMilliseconds + 20_000);
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      output += chunk;
      if (output.length > 4096) {
        child.kill();
        child.stdout.destroy();
        unverified();
      }
    });
    child.once("error", (error) => {
      // A failed helper spawn cannot have started an installer. Errors after
      // process creation still require a verified containment receipt.
      if (
        child.pid === undefined &&
        /^spawn(?: |$)/u.test(error.syscall ?? "")
      ) {
        installerSpawnFailures.add(error);
        finish(error);
      } else {
        unverified();
      }
    });
    child.once("close", (exitCode) => {
      if (settled) return;
      let receipt;
      try {
        receipt = JSON.parse(output);
      } catch {
        unverified();
        return;
      }
      if (
        exitCode !== 0 ||
        receipt?.contained !== true ||
        typeof receipt.created !== "boolean" ||
        ![
          null,
          "installer-spawn",
          "installer-timeout",
          "installer-failed",
        ].includes(receipt.failure)
      ) {
        unverified();
        return;
      }
      if (
        receipt.created &&
        receipt.exitCode === 0 &&
        receipt.failure === null
      ) {
        finish();
        return;
      }
      const error = new Error(
        `ordinary-chatterbox-release-host:${receipt.failure ?? "installer-failed"}`,
      );
      if (!receipt.created && receipt.failure === "installer-spawn") {
        error.code = [2, 3].includes(receipt.nativeError) ? "ENOENT" : "EINVAL";
        error.syscall = "spawn owned-installer";
        installerSpawnFailures.add(error);
      }
      finish(error);
    });
  });
}

export async function runInstaller(installer, environment, options) {
  await runOwnedInstaller(installer, environment, options);
}

export async function runUninstaller(installedRoot, environment, options) {
  const uninstaller = path.join(installedRoot, "uninstall.exe");
  await existingFile(uninstaller, "uninstaller-missing");
  await runOwnedInstaller(uninstaller, environment, options);
  // NSIS can hand cleanup to a temporary child after its visible parent exits.
  // Do not let the wrapper restore application state until the installation root
  // has remained absent across a short, bounded observation window.
  await waitForStableInstallRootAbsence(installedRoot);
}

async function backupApplicationData() {
  const root = appDataRoot();
  assertExactRootWithin(
    process.env.LOCALAPPDATA,
    root,
    APPLICATION_ID,
    "application-data-root",
  );
  try {
    const metadata = await lstat(root);
    if (!metadata.isDirectory() || metadata.isSymbolicLink())
      fail("existing-data-root");
  } catch (error) {
    if (error?.message?.includes("existing-data-root")) throw error;
    if (!isMissing(error)) fail("existing-data-root-check");
    return Object.freeze({ root, backup: undefined });
  }
  const backup = `${root}.ordinary-chatterbox-harness-backup-${process.pid}`;
  try {
    await lstat(backup);
    fail("backup-occupied");
  } catch (error) {
    if (error?.message?.includes("backup-occupied")) throw error;
    if (!isMissing(error)) fail("backup-check");
  }
  await rename(root, backup);
  return Object.freeze({ root, backup });
}

async function restoreApplicationData(
  { root, backup },
  { requireAbsent = false } = {},
) {
  assertExactRootWithin(
    process.env.LOCALAPPDATA,
    root,
    APPLICATION_ID,
    "application-data-root",
  );
  if (requireAbsent) {
    await assertAbsent(
      root,
      "unexpected-data-root-after-installer-spawn-failure",
    );
    if (backup !== undefined) await rename(backup, root);
    return;
  }
  try {
    const current = await lstat(root);
    if (!current.isDirectory() || current.isSymbolicLink()) {
      fail("unsafe-application-data-restore-root");
    }
  } catch (error) {
    if (
      error?.message?.includes("unsafe-application-data-restore-root") ||
      !isMissing(error)
    ) {
      throw error;
    }
  }
  await rm(root, { recursive: true, force: true });
  if (backup !== undefined) await rename(backup, root);
}

export async function runPreflight(options, environment = process.env) {
  const artifact = await validateOrdinaryArtifact(options.installedRoot);
  const releaseEnv = releaseEnvironment(environment, options);
  const hostileEnv = hostileReleaseEnvironment(environment, options);
  assertNoDevelopmentEnvironment(releaseEnv);
  assertHostileDevelopmentEnvironment(hostileEnv);
  return Object.freeze({
    artifact,
    environment: releaseEnv,
    hostileEnvironment: hostileEnv,
  });
}

export async function finalizeJourney({
  dataBackup,
  closeSession,
  uninstall,
  journeyError,
  restoreData = restoreApplicationData,
}) {
  const cleanupErrors = [];
  try {
    await closeSession();
  } catch (error) {
    cleanupErrors.push(error);
  }
  try {
    await uninstall();
  } catch (error) {
    cleanupErrors.push(error);
  }
  const priorCleanupFailed = journeyError instanceof SessionCleanupError;
  if (cleanupErrors.length === 0 && !priorCleanupFailed) {
    try {
      await restoreData(dataBackup);
    } catch (error) {
      cleanupErrors.push(error);
    }
  }
  if (cleanupErrors.length > 0 || priorCleanupFailed) {
    throw new AggregateError(
      [...(journeyError === undefined ? [] : [journeyError]), ...cleanupErrors],
      `ordinary-chatterbox-release-host:recovery-required:${dataBackup.backup ?? dataBackup.root}`,
    );
  }
}

export async function runJourney(
  options,
  environment = process.env,
  {
    checkInstallRegistration = async () => {
      await promisify(execFile)(
        path.join(
          process.env.SystemRoot,
          "System32/WindowsPowerShell/v1.0/powershell.exe",
        ),
        [
          "-NoProfile",
          "-NonInteractive",
          "-ExecutionPolicy",
          "Bypass",
          "-File",
          path.join(repositoryRoot, "scripts/run-owned-windows-installer.ps1"),
          "-CheckRegistration",
        ],
        { windowsHide: true, timeout: 15000 },
      );
    },
    runInstaller: install = runInstaller,
    runUninstaller: uninstall = runUninstaller,
    runPreflight: preflight = runPreflight,
    createOrdinarySession: createSession = createOrdinarySession,
    runBilingualSmoke: bilingualSmoke = runBilingualSmoke,
    inspectStaging = lstat,
  } = {},
) {
  const stages = createStageReporter();
  stages.mark("journey-preflight-artifact");
  await existingFile(options.installer, "installer-missing");
  const expectedInstallRoot = installRoot();
  if (
    path.resolve(options.installedRoot).toLowerCase() !==
    expectedInstallRoot.toLowerCase()
  ) {
    fail("unexpected-install-root");
  }
  const releaseEnv = releaseEnvironment(environment, options);
  const hostileEnv = hostileReleaseEnvironment(environment, options);
  assertNoDevelopmentEnvironment(releaseEnv);
  assertHostileDevelopmentEnvironment(hostileEnv);
  if (
    !isAbsoluteWindowsPath(releaseEnv.VOXLEAF_TAURI_DRIVER_PATH) ||
    !isAbsoluteWindowsPath(releaseEnv.VOXLEAF_EDGE_DRIVER_PATH)
  ) {
    fail("webdriver-path");
  }
  await existingFile(
    releaseEnv.VOXLEAF_TAURI_DRIVER_PATH,
    "webdriver-tauri-missing",
  );
  await existingFile(
    releaseEnv.VOXLEAF_EDGE_DRIVER_PATH,
    "webdriver-edge-missing",
  );
  try {
    await access(options.installedRoot);
    fail("preexisting-install-root");
  } catch (error) {
    if (error?.message?.includes("preexisting-install-root")) throw error;
    if (!isMissing(error)) fail("install-root-check");
  }
  await checkInstallRegistration();
  const installerDirectory = await mkdtemp(
    path.join(tmpdir(), "voxleaf-installer-"),
  );
  const ownedInstaller = path.join(
    installerDirectory,
    path.basename(options.installer),
  );
  const removeOwnedInstaller = async () => {
    await rm(ownedInstaller, { force: true });
    await rmdir(installerDirectory);
  };
  let installerSha256;
  let dataBackup;
  try {
    await copyFile(options.installer, ownedInstaller);
    installerSha256 = await sha256(ownedInstaller);
    dataBackup = await backupApplicationData();
  } catch (error) {
    await removeOwnedInstaller();
    throw error;
  }
  let session;
  let applicationInstalled = false;
  let installerDidNotSpawn = false;
  let journeyError;
  let journeyReceipt;
  let corrections;
  try {
    stages.mark("journey-install");
    // Even a rejected installer may have created a partial installation.
    applicationInstalled = true;
    try {
      await install(ownedInstaller, releaseEnv);
    } catch (error) {
      installerDidNotSpawn =
        install === runInstaller && installerSpawnFailures.has(error);
      throw error;
    }
    const { artifact } = await preflight(options, environment);
    stages.mark("journey-ordinary-session");
    session = await createSession({
      executable: artifact.executable,
      environment: releaseEnv,
    });
    stages.mark("journey-ordinary-release-boundary");
    await releaseBoundary(session.client);
    stages.mark("journey-ordinary-host-gate");
    await hostGate(session.client);
    await session.close();
    session = undefined;
    stages.mark("journey-hostile-session");
    session = await createSession({
      executable: artifact.executable,
      environment: hostileEnv,
    });
    stages.mark("journey-hostile-release-boundary");
    await releaseBoundary(session.client);
    stages.mark("journey-hostile-host-gate");
    await hostGate(session.client);
    stages.mark("journey-optional-snapshot");
    const initial = await invoke(
      session.client,
      "optional_chatterbox_snapshot",
    );
    if (initial?.state !== "absent") fail("initial-optional-state");
    if (options.mode === "download-probe") {
      const probe = await exerciseOptionalDownloadProbe({
        client: session.client,
        dataRoot: dataBackup.root,
        profileId: PROFILE_ID,
        repositoryRoot,
        invoke,
      });
      await assertAbsent(
        path.join(dataBackup.root, "tts", "staging", PROFILE_ID),
        "probe-staging-retained",
      );
      await session.close();
      session = await createSession({
        executable: artifact.executable,
        environment: releaseEnv,
      });
      const restarted = await invoke(
        session.client,
        "optional_chatterbox_download_diagnostic",
      );
      if (restarted !== null) fail("probe-diagnostic-persisted");
      return {
        kind: "bounded-download-probe",
        artifact: {
          installerSha256,
          installedBinarySha256: await sha256(artifact.executable),
          packageVersion: artifact.manifest.identity.packageVersion,
        },
        ...probe,
        clearedOnRestart: true,
      };
    }
    if (options.exerciseAcquisitionCorrections) {
      corrections = await exerciseAcquisitionCorrections(
        session.client,
        dataBackup.root,
        stages,
      );
    }
    const confirmationId = await reviewAcquisition(session.client);
    stages.mark("journey-download-cancel");
    const cancelledAttempt = await startAcquisition(
      session.client,
      confirmationId,
    );
    await waitForOptionalState(
      session.client,
      "downloading",
      STARTUP_TIMEOUT_MS,
      cancelledAttempt,
    );
    await invoke(session.client, "cancel_optional_chatterbox", {
      profileId: PROFILE_ID,
    });
    await requireDownloadState(
      session.client,
      cancelledAttempt,
      "absent",
      STARTUP_TIMEOUT_MS,
    );
    await assertAbsent(
      path.join(dataBackup.root, "tts", "staging", PROFILE_ID),
      "staging-retained",
      inspectStaging,
    );
    stages.mark("journey-download-retry");
    await completeAcquisition(session.client);
    if (corrections !== undefined) {
      const lateCancel = await invoke(
        session.client,
        "cancel_optional_chatterbox",
        { profileId: PROFILE_ID },
      );
      if (lateCancel?.state !== "installed")
        fail("late-cancellation-lost-installation");
      corrections.lateCancellationPreservesInstallation = true;
    }
    await session.close();
    session = undefined;
    stages.mark("journey-chatterbox-es");
    await bilingualSmoke(artifact.executable, PROFILE_ID, "es", hostileEnv);
    stages.mark("journey-chatterbox-en");
    await bilingualSmoke(artifact.executable, PROFILE_ID, "en", hostileEnv);
    stages.mark("journey-restart");
    session = await createSession({
      executable: artifact.executable,
      environment: hostileEnv,
    });
    await releaseBoundary(session.client);
    const restarted = await invoke(
      session.client,
      "optional_chatterbox_snapshot",
    );
    if (restarted?.state !== "installed") fail("restart-discovery");
    stages.mark("journey-remove");
    await invoke(session.client, "remove_optional_chatterbox", {
      profileId: PROFILE_ID,
    });
    await waitFor(
      async () =>
        (await invoke(session.client, "optional_chatterbox_snapshot"))
          ?.state === "absent",
      STARTUP_TIMEOUT_MS,
      "removal",
    );
    await session.close();
    session = undefined;
    stages.mark("journey-piper-es");
    await bilingualSmoke(
      artifact.executable,
      "piper-1-4-2-onnx-cpu-es-es-davefx-medium-v1",
      "es",
      hostileEnv,
    );
    stages.mark("journey-piper-en");
    await bilingualSmoke(
      artifact.executable,
      "piper-1-4-2-onnx-cpu-en-us-joe-medium-v1",
      "en",
      hostileEnv,
    );
    stages.mark("journey-reinstall");
    session = await createSession({
      executable: artifact.executable,
      environment: hostileEnv,
    });
    await releaseBoundary(session.client);
    await hostGate(session.client);
    await completeAcquisition(session.client);
    journeyReceipt = await createJourneyReceipt({
      installer: ownedInstaller,
      executable: artifact.executable,
    });
    if (journeyReceipt.artifact.installer.sha256 !== installerSha256) {
      fail("owned-installer-changed");
    }
    await session.close();
    session = undefined;
    stages.mark("journey-uninstall");
    await uninstall(options.installedRoot, releaseEnv);
    applicationInstalled = false;
  } catch (error) {
    journeyError = error;
    // Only fixed paths inside the isolated test root are inspected. Preserve
    // content-free failure evidence before the finally block restores user data.
    const downloadDiagnostic = session?.client.hasSession
      ? await invoke(
          session.client,
          "optional_chatterbox_download_diagnostic",
        ).catch(() => undefined)
      : undefined;
    const paths = [
      "tts/cb/9",
      "tts/cb/.previous",
      `tts/staging/${PROFILE_ID}`,
      `tts/staging/${PROFILE_ID}/operation/package`,
      `tts/staging/${PROFILE_ID}/operation/runtime.zip`,
      `tts/staging/${PROFILE_ID}/operation/downloads/runtime`,
    ];
    const managedPaths = await Promise.all(
      paths.map(async (relative) => {
        try {
          const metadata = await lstat(path.join(dataBackup.root, relative));
          return {
            path: relative,
            exists: true,
            directory: metadata.isDirectory(),
            symbolicLink: metadata.isSymbolicLink(),
            bytes: metadata.size,
          };
        } catch (inspectionError) {
          return {
            path: relative,
            exists: isMissing(inspectionError) ? false : null,
          };
        }
      }),
    );
    try {
      await writeFile(
        `${options.receipt}.failure.json`,
        `${JSON.stringify({ corrections, managedPaths, downloadDiagnostic }, null, 2)}\n`,
        "utf8",
      );
    } catch {
      process.stderr.write(
        "ordinary-chatterbox-release-host:failure-diagnostic-unavailable\n",
      );
    }
    throw error;
  } finally {
    const safePrelaunchCleanup = installerDidNotSpawn && session === undefined;
    await finalizeJourney({
      dataBackup,
      journeyError,
      closeSession: async () => {
        await session?.close();
      },
      uninstall: async () => {
        if (installerContainmentFailures.has(journeyError)) throw journeyError;
        if (applicationInstalled && !safePrelaunchCleanup) {
          await uninstall(options.installedRoot, releaseEnv);
        }
      },
      restoreData: safePrelaunchCleanup
        ? async (backup) => {
            await assertAbsent(
              options.installedRoot,
              "unexpected-install-root-after-installer-spawn-failure",
            );
            await restoreApplicationData(backup, { requireAbsent: true });
          }
        : undefined,
    });
    await removeOwnedInstaller();
  }
  if (journeyReceipt === undefined) fail("journey-receipt");
  await writeFile(
    options.receipt,
    `${JSON.stringify(journeyReceipt, null, 2)}\n`,
    "utf8",
  );
  if (corrections !== undefined) {
    await writeFile(
      `${options.receipt}.corrections.json`,
      `${JSON.stringify({ ...corrections, artifact: journeyReceipt.artifact }, null, 2)}\n`,
      "utf8",
    );
  }
  return journeyReceipt;
}

async function main(arguments_) {
  const options = parseArguments(arguments_);
  if (options.mode === "preflight") {
    const stages = createStageReporter();
    stages.mark("preflight-artifact");
    const { artifact, environment, hostileEnvironment } =
      await runPreflight(options);
    stages.mark("preflight-ordinary-session");
    let session = await createOrdinarySession({
      executable: artifact.executable,
      environment,
    });
    try {
      stages.mark("preflight-ordinary-release-boundary");
      await releaseBoundary(session.client);
      stages.mark("preflight-ordinary-host-gate");
      await hostGate(session.client);
    } finally {
      await session.close();
    }
    stages.mark("preflight-hostile-session");
    session = await createOrdinarySession({
      executable: artifact.executable,
      environment: hostileEnvironment,
    });
    try {
      stages.mark("preflight-hostile-release-boundary");
      await releaseBoundary(session.client);
      stages.mark("preflight-hostile-host-gate");
      await hostGate(session.client);
    } finally {
      await session.close();
    }
    process.stdout.write("ordinary-chatterbox-release-host:preflight-passed\n");
    return;
  }
  const result = await runJourney(options);
  if (options.mode === "download-probe") {
    await writeFile(
      options.receipt,
      `${JSON.stringify(result, null, 2)}\n`,
      "utf8",
    );
    if (!result.passed) fail("bounded-transfer-failed-see-receipt");
    process.stdout.write(
      "ordinary-chatterbox-release-host:download-probe-passed\n",
    );
    return;
  }
  process.stdout.write("ordinary-chatterbox-release-host:journey-passed\n");
}

if (
  process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url
) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(
      `${error instanceof Error ? error.message : "ordinary-chatterbox-release-host:failed"}\n`,
    );
    process.exitCode = 1;
  });
}
