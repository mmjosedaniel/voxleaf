import { Buffer } from "node:buffer";
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import product from "../../../package.json" with { type: "json" };

export const APP_VERSION = product.version;

// Alpha is a channel. Dropping SemVer suffixes would alias distinct builds.
export function msixVersion(version) {
  if (
    typeof version !== "string" ||
    !/^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){2}$/u.test(version)
  )
    fail("version-format");
  const [major, minor, patch] = version.split(".").map(Number);
  if (major >= 65535 || minor > 65535 || patch > 65535) fail("version-range");
  return `${major + 1}.${minor}.${patch}.0`;
}

export function requireNewerVersion(previous, next) {
  const before = msixVersion(previous).split(".").map(Number);
  const after = msixVersion(next).split(".").map(Number);
  const index = after.findIndex((part, i) => part !== before[i]);
  if (index < 0 || after[index] < before[index]) fail("version-not-increasing");
}

const cargoProduct =
  /^\[package\]\r?\nname = "voxleaf-desktop"\r?\nversion = "([^"]+)"$/mu;

async function syncVersion(root) {
  const { desktopPackage, baseConfig, cargoToml } =
    await loadReleaseDocuments(root);
  const src = path.join(root, "apps/desktop/src-tauri");
  const previous = cargoProduct.exec(cargoToml)?.[1];
  for (const version of [
    previous,
    desktopPackage.version,
    baseConfig.version,
  ]) {
    if (version !== APP_VERSION) requireNewerVersion(version, APP_VERSION);
  }
  msixVersion(APP_VERSION);
  for (const file of ["../package.json", "tauri.conf.json"]) {
    const target = path.join(src, file);
    const source = await readFile(target, "utf8");
    const updated = source.replace(
      /^ {2}"version": "[^"]+",$/mu,
      `  "version": "${APP_VERSION}",`,
    );
    if (JSON.parse(updated).version !== APP_VERSION) fail("version-mismatch");
    await writeFile(target, updated);
  }
  await writeFile(
    path.join(src, "Cargo.toml"),
    cargoToml.replace(cargoProduct, (match) =>
      match.replace(previous, APP_VERSION),
    ),
  );
  // Let Cargo refresh the local package entry. Keep dependency updates separate.
  execFileSync(
    "cargo",
    [
      "metadata",
      "--offline",
      "--format-version",
      "1",
      "--filter-platform",
      "x86_64-pc-windows-msvc",
    ],
    {
      cwd: src,
      stdio: ["ignore", "ignore", "inherit"],
      windowsHide: true,
    },
  );
}
export const SIGNATURE_STATUSES = new Set(["unsigned-local", "signed-valid"]);
export const ANTIVIRUS_STATUSES = new Set([
  "not-run",
  "not-available",
  "windows-defender-no-threats",
]);
const LIFECYCLE_PASSED = "local-install-first-start-repair-uninstall-passed";
const LIFECYCLE_RECEIPT_PATH =
  "tmp/evidence/windows-release/windows-lifecycle-receipt-v2.json";
const LIFECYCLE_CHECKS = Object.freeze({
  install: true,
  firstStart: true,
  repair: true,
  defaultUninstallAfterRepair: true,
  cleanupVerified: true,
});
const LIFECYCLE_MATRIX = Object.freeze([
  ["default-preserve", false],
  ["legacy-optional", false],
  ["preferences-and-library", true],
  ["preferences-and-library-with-legacy", true],
  ["legacy-app-data", false],
  ["invalid-values-preserve", false],
]);
const PIPER_CORE_RESOURCE =
  "../../../services/tts/release/core/dist/voxleaf-piper-core-v1/";

const EXPECTED_RESOURCES = Object.freeze({
  "../public/fonts/provenance.json": "resources/notices/fonts/provenance.json",
  "../public/fonts/literata/OFL.txt":
    "resources/notices/fonts/literata/OFL.txt",
  "../public/fonts/ebgaramond/OFL.txt":
    "resources/notices/fonts/ebgaramond/OFL.txt",
  "../public/fonts/sourcesans3/OFL.txt":
    "resources/notices/fonts/sourcesans3/OFL.txt",
  "../public/fonts/atkinsonhyperlegiblenext/OFL.txt":
    "resources/notices/fonts/atkinsonhyperlegiblenext/OFL.txt",
  "../../../LICENSE": "resources/notices/VOXLEAF-MIT.txt",
  "../../../docs/user/windows-release.md": "resources/docs/WINDOWS-RELEASE.md",
  "../../../services/tts/release/component-inventory-v1.json":
    "resources/release/component-inventory-v1.json",
  [PIPER_CORE_RESOURCE]: "resources/tts/voxleaf-piper-core-v1/",
});

function fail(code) {
  throw new Error(`windows-release:${code}`);
}

async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

function sortedEntries(value) {
  return Object.entries(value ?? {}).sort(([left], [right]) =>
    left.localeCompare(right),
  );
}

export function repositoryRoot() {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
}

export function releaseResourceSources(requireCore = false) {
  return Object.keys(EXPECTED_RESOURCES).filter(
    (source) => requireCore || source !== PIPER_CORE_RESOURCE,
  );
}

export async function loadReleaseDocuments(root) {
  const srcTauri = path.join(root, "apps/desktop/src-tauri");
  return {
    rootPackage: await readJson(path.join(root, "package.json")),
    desktopPackage: await readJson(
      path.join(root, "apps/desktop/package.json"),
    ),
    cargoToml: await readFile(path.join(srcTauri, "Cargo.toml"), "utf8"),
    cargoLock: await readFile(path.join(srcTauri, "Cargo.lock"), "utf8"),
    baseConfig: await readJson(path.join(srcTauri, "tauri.conf.json")),
    releaseConfig: await readJson(
      path.join(srcTauri, "tauri.release.conf.json"),
    ),
    buildScript: await readFile(
      path.join(root, "scripts/build-windows-release.ps1"),
      "utf8",
    ),
    nsisHooks: await readFile(
      path.join(srcTauri, "windows/nsis-hooks.nsh"),
      "utf8",
    ),
    lifecycleScript: await readFile(
      path.join(root, "scripts/test-windows-package-lifecycle.ps1"),
      "utf8",
    ),
  };
}

const UNINSTALL_FLAGS = Object.freeze([
  "/REMOVE_CHATTERBOX_DATA=1",
  "/REMOVE_PREFERENCES_AND_RECOVERY=1",
  "/REMOVE_APP_DATA=1",
]);
const LIBRARY_DIRECTORY =
  "EBWebView\\Default\\IndexedDB\\http_tauri.localhost_0.indexeddb.leveldb";

export function validateUninstallAuthority({
  nsisHooks,
  lifecycleScript,
  identity,
}) {
  const normalizedHooks = nsisHooks.replaceAll("\\\\", "\\");
  for (const value of [
    "NSIS_HOOK_PREUNINSTALL",
    "NSIS_HOOK_POSTUNINSTALL",
    'DeleteAppDataCheckboxState "0"',
    "/REMOVE_PREFERENCES_AND_RECOVERY=",
    "EBWebView\\Default\\Local Storage",
    LIBRARY_DIRECTORY,
    'StrCmp $PassiveMode "1" suppress_tauri_broad_cleanup',
    "CheckPreferencesAbsent",
    "GetFileAttributesW(w R0)",
    ".R1",
    "0x400",
  ]) {
    if (!normalizedHooks.includes(value)) fail("uninstall-authority");
  }
  const recursive = normalizedHooks.match(/^\s*RMDir\s+\/r\b.*$/gim) ?? [];
  const allowed = ["EBWebView\\Default\\Local Storage", LIBRARY_DIRECTORY];
  if (
    recursive.length !== allowed.length ||
    !allowed.every((relative) =>
      recursive.some(
        (command) =>
          command.trim() ===
          `RMDir /r "$LOCALAPPDATA\\${identity}\\${relative}"`,
      ),
    ) ||
    /\/REMOVE_(CHATTERBOX|APP)_DATA=|\\tts\\/i.test(normalizedHooks) ||
    !normalizedHooks.includes('StrCpy $DeleteAppDataCheckboxState "0"')
  ) {
    fail("uninstall-scope");
  }
  if (!lifecycleScript.includes(LIBRARY_DIRECTORY))
    fail("lifecycle-matrix-coverage");
  for (const flag of UNINSTALL_FLAGS) {
    if (!lifecycleScript.includes(flag)) fail("lifecycle-flag-coverage");
  }
  for (const [scenario] of LIFECYCLE_MATRIX) {
    if (!lifecycleScript.includes(`"${scenario}"`))
      fail("lifecycle-matrix-coverage");
  }

  if (/not-exercised/i.test(lifecycleScript)) fail("lifecycle-not-exercised");
  if (!/product\s*=\s*\$productName\b/.test(lifecycleScript)) {
    fail("lifecycle-product-identity");
  }
}

export function validateClosedReleaseValues(documents) {
  const {
    rootPackage,
    desktopPackage,
    cargoToml,
    cargoLock,
    baseConfig,
    releaseConfig,
    buildScript,
    nsisHooks,
    lifecycleScript,
  } = documents;
  msixVersion(APP_VERSION);
  const locked = cargoLock
    .split(/^\[\[package\]\]\r?\n/mu)
    .filter((entry) => /^name = "voxleaf-desktop"$/mu.test(entry));
  if (
    rootPackage.version !== APP_VERSION ||
    desktopPackage.version !== APP_VERSION ||
    cargoProduct.exec(cargoToml)?.[1] !== APP_VERSION ||
    locked.length !== 1 ||
    /^version = "([^"]+)"$/mu.exec(locked[0])?.[1] !== APP_VERSION ||
    baseConfig.version !== APP_VERSION
  ) {
    fail("version-mismatch");
  }
  if (
    baseConfig.productName !== "VoxLeaf" ||
    baseConfig.identifier !== "com.voxleaf.desktop" ||
    baseConfig.app?.windows?.[0]?.title !== "VoxLeaf" ||
    baseConfig.bundle?.active !== false ||
    !hasFields(releaseConfig, ["bundle"])
  ) {
    fail("application-identity");
  }
  if (
    !/^release-locked-runtime = \[\]$/m.test(cargoToml) ||
    !buildScript.includes(
      '"tauri" "build" "--features" "release-locked-runtime" @BuildArguments',
    ) ||
    !buildScript.includes(
      'Invoke-PrivateWindowsTauriBuild @("--config", $configArgument)',
    ) ||
    !/Invoke-PrivateWindowsTauriBuild @\([^)]*"src-tauri\/tauri\.msix\.conf\.json"[^)]*"--no-bundle"/u.test(
      buildScript,
    ) ||
    /chatterbox|qwen/i.test(
      cargoToml +
        buildScript +
        JSON.stringify([rootPackage.scripts, desktopPackage.scripts]),
    ) ||
    !rootPackage.scripts?.["package:windows:evidence"]?.includes(
      `-LifecycleReceipt ${LIFECYCLE_RECEIPT_PATH}`,
    ) ||
    !rootPackage.scripts?.["test:rust"]?.includes(
      "--features release-locked-runtime",
    )
  ) {
    fail("release-runtime-boundary");
  }

  const bundle = releaseConfig.bundle;
  const windows = bundle?.windows;
  const nsis = windows?.nsis;
  if (
    bundle?.active !== true ||
    JSON.stringify(bundle.targets) !== JSON.stringify(["nsis"]) ||
    bundle.createUpdaterArtifacts !== false ||
    bundle.category !== "Reference" ||
    windows?.allowDowngrades !== false ||
    windows?.webviewInstallMode?.type !== "embedBootstrapper" ||
    windows?.webviewInstallMode?.silent !== true ||
    nsis?.installMode !== "currentUser" ||
    JSON.stringify(nsis.languages) !== JSON.stringify(["English", "Spanish"]) ||
    nsis.displayLanguageSelector !== true ||
    nsis.installerHooks !== "windows/nsis-hooks.nsh"
  ) {
    fail("bundle-authority");
  }
  if (
    !matchesRecord(nsis.customLanguageFiles, {
      English: "windows/nsis-English.nsh",
      Spanish: "windows/nsis-Spanish.nsh",
    })
  ) {
    fail("uninstall-language-authority");
  }
  if (
    JSON.stringify(sortedEntries(bundle.resources)) !==
    JSON.stringify(sortedEntries(EXPECTED_RESOURCES))
  ) {
    fail("resource-closure");
  }
  validateUninstallAuthority({
    nsisHooks,
    lifecycleScript,
    identity: "com.voxleaf.desktop",
  });
  if (/\.pfx|\.p12|certificateThumbprint|signCommand/i.test(nsisHooks)) {
    fail("tracked-signing-credential");
  }
}

export function validateNsisSourcePaths(root, files) {
  // Tauri passes the literal "../../../" segments to makensis. Resolving
  // the sources first would undercount the UTF-16 units used by Windows.
  const sources = [
    ...releaseResourceSources(),
    `${PIPER_CORE_RESOURCE}runtime-manifest-v1.json`,
    ...files.map((file) => PIPER_CORE_RESOURCE + file.path),
  ];
  const srcTauri = path.join(root, "apps/desktop/src-tauri");
  const longest = sources.reduce(
    (maximum, source) => Math.max(maximum, `${srcTauri}/${source}`.length),
    0,
  );
  const limit = 259; // MAX_PATH includes a terminating null.
  if (longest > limit) {
    const maxRoot = root.length - (longest - limit);
    const advice =
      maxRoot < 3
        ? "Shorten the packaged resource paths before building the installer."
        : `Use a shorter checkout path (at most ${maxRoot} characters) and retry.`;
    fail(`nsis-source-path-too-long (${longest} > ${limit}). ${advice}`);
  }
}

export async function validateReleaseConfiguration(
  root,
  requireCore = false,
  { forInstaller = false } = {},
) {
  const documents = await loadReleaseDocuments(root);
  validateClosedReleaseValues(documents);
  const trackedManifest = path.join(
    root,
    "services/tts/release/core/runtime-manifest-v1.json",
  );
  if (forInstaller) {
    validateNsisSourcePaths(root, (await readJson(trackedManifest)).files);
  }
  const srcTauri = path.join(root, "apps/desktop/src-tauri");
  for (const source of releaseResourceSources(requireCore)) {
    const resolved = path.resolve(srcTauri, source);
    if (
      !(await stat(resolved)).isFile() &&
      !(await stat(resolved)).isDirectory()
    ) {
      fail("resource-missing");
    }
  }
  if (requireCore) {
    const builtManifest = path.join(
      root,
      "services/tts/release/core/dist/voxleaf-piper-core-v1/runtime-manifest-v1.json",
    );
    if (
      (await readFile(builtManifest)).compare(
        await readFile(trackedManifest),
      ) !== 0
    ) {
      fail("piper-core-manifest-stale");
    }
  }
}

async function sha256(file) {
  return createHash("sha256")
    .update(await readFile(file))
    .digest("hex");
}

function option(arguments_, name, fallback = undefined) {
  const index = arguments_.indexOf(name);
  return index === -1 ? fallback : arguments_[index + 1];
}

function hasFields(value, fields) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === fields.length &&
    fields.every((key) => Object.hasOwn(value, key))
  );
}

function matchesRecord(value, expected) {
  return (
    hasFields(value, Object.keys(expected)) &&
    Object.entries(expected).every(([key, item]) => value[key] === item)
  );
}

function utcMilliseconds(value) {
  if (typeof value !== "string") return Number.NaN;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value
    ? parsed
    : Number.NaN;
}

function validateLifecycleReceipt(receipt, installerIdentity, installerStats) {
  const installedBinary = receipt?.installedApplicationBinary;
  if (
    !hasFields(installedBinary, ["fileName", "sizeBytes", "sha256"]) ||
    installedBinary.fileName !== "voxleaf-desktop.exe" ||
    !Number.isSafeInteger(installedBinary.sizeBytes) ||
    installedBinary.sizeBytes <= 0 ||
    typeof installedBinary.sha256 !== "string" ||
    !/^[a-f0-9]{64}$/.test(installedBinary.sha256) ||
    !hasFields(receipt, [
      "schemaVersion",
      "status",
      "installer",
      "installedApplicationBinary",
      "startedAtUtc",
      "completedAtUtc",
      "checks",
      "uninstallOptionMatrix",
    ]) ||
    receipt.schemaVersion !== 2 ||
    receipt.status !== "passed" ||
    !matchesRecord(receipt.installer, {
      ...installerIdentity,
      // PowerShell's millisecond format truncates the finer NTFS timestamp.
      modifiedAtUtc: new Date(Math.trunc(installerStats.mtimeMs)).toISOString(),
    }) ||
    !matchesRecord(receipt.checks, LIFECYCLE_CHECKS) ||
    !Array.isArray(receipt.uninstallOptionMatrix) ||
    receipt.uninstallOptionMatrix.length !== LIFECYCLE_MATRIX.length ||
    !LIFECYCLE_MATRIX.every(
      ([scenario, preferencesAndRecoveryRemoved], index) =>
        matchesRecord(receipt.uninstallOptionMatrix[index], {
          scenario,
          legacyDataPreserved: true,
          preferencesAndRecoveryRemoved,
          unrelatedDataPreserved: true,
        }),
    )
  ) {
    fail("lifecycle-receipt");
  }
  const started = utcMilliseconds(receipt.startedAtUtc);
  const completed = utcMilliseconds(receipt.completedAtUtc);
  if (
    !Number.isFinite(started) ||
    !Number.isFinite(completed) ||
    started < Math.trunc(installerStats.mtimeMs) ||
    completed < started ||
    completed > Date.now()
  ) {
    fail("lifecycle-receipt");
  }
}

export async function createPackageEvidence({
  root,
  installer,
  binary,
  signatureStatus,
  antivirusStatus,
  lifecycleStatus = "not-run",
  lifecycleReceipt,
}) {
  if (!SIGNATURE_STATUSES.has(signatureStatus)) fail("signature-status");
  if (!ANTIVIRUS_STATUSES.has(antivirusStatus)) fail("antivirus-status");
  if (lifecycleStatus !== "not-run") fail("lifecycle-status");
  const installerName = path.basename(installer);
  if (installerName !== `VoxLeaf_${APP_VERSION}_x64-setup.exe`) {
    fail("installer-identity");
  }
  const installerStats = await stat(installer);
  const binaryStats = await stat(binary);
  const signed = signatureStatus === "signed-valid";
  const installerIdentity = {
    fileName: installerName,
    sizeBytes: installerStats.size,
    sha256: await sha256(installer),
  };
  const binaryIdentity = {
    fileName: path.basename(binary),
    sizeBytes: binaryStats.size,
    sha256: await sha256(binary),
  };
  if (lifecycleReceipt !== undefined) {
    validateLifecycleReceipt(
      lifecycleReceipt,
      installerIdentity,
      installerStats,
    );
  }
  const lifecycleOutcome =
    lifecycleReceipt === undefined ? "not-run" : LIFECYCLE_PASSED;
  return {
    schemaVersion: 3,
    application: {
      identifier: "com.voxleaf.desktop",
      platform: "windows-x86_64",
      version: APP_VERSION,
    },
    authority: {
      releaseConfigSha256: await sha256(
        path.join(root, "apps/desktop/src-tauri/tauri.release.conf.json"),
      ),
      piperRuntimeManifestSha256: await sha256(
        path.join(root, "services/tts/release/core/runtime-manifest-v1.json"),
      ),
    },
    package: {
      target: "nsis",
      installMode: "current-user",
      webview2Bootstrapper: "embedded",
      updaterIncluded: false,
      installer: installerIdentity,
      applicationBinary: binaryIdentity,
      ...(lifecycleReceipt && {
        installedApplicationBinary: lifecycleReceipt.installedApplicationBinary,
      }),
    },
    payload: {
      releaseLockedRuntime: true,
      piperCoreBundled: true,
      spanishVoiceBundled: true,
      englishVoiceBundled: true,
      benchmarkToolsBundled: false,
      generatedAudioOrBooksBundled: false,
    },
    signature: {
      status: signatureStatus,
      executableAndInstallerVerified: signed,
      publicPublicationAllowed: false,
      checksumFileName: `${installerName}.sha256`,
      credentialStoredInRepository: false,
    },
    lifecycle: {
      status: lifecycleOutcome,
      representativeNormalUserHostRequired: true,
      installedPlaybackVerified: false,
      explicitPreferencesRemovalStructurallyVerified: true,
      silentUninstallPreservesApplicationData: true,
    },
    observations: {
      antivirus: antivirusStatus,
      smartScreen: "not-observed",
      universalReputationClaimed: false,
    },
    limitations: [
      "The installer lifecycle does not establish offline playback or authorize publication.",
      signed
        ? "A valid local signature does not by itself authorize publication before all release gates pass."
        : "This unsigned artifact is restricted to local or maintainer-operated portfolio validation.",
      "WebView2 installation can require Microsoft network access when the Windows prerequisite is absent.",
    ],
  };
}

async function main(arguments_) {
  const [command, ...rest] = arguments_;
  const root = repositoryRoot();
  if (command === "sync-version") {
    await syncVersion(root);
    return;
  }
  if (command === "msix-version") {
    await validateReleaseConfiguration(root, true);
    const override = await readJson(
      path.join(root, "apps/desktop/src-tauri/tauri.msix.conf.json"),
    );
    if (
      !matchesRecord(override, { identifier: "com.voxleaf.desktop.msixtest" })
    )
      fail("msix-identity");
    process.stdout.write(msixVersion(APP_VERSION));
    return;
  }
  if (command === "check") {
    await validateReleaseConfiguration(root, rest.includes("--require-core"), {
      forInstaller: rest.includes("--for-installer"),
    });
    process.stdout.write("windows-release:current\n");
    return;
  }
  if (command === "evidence") {
    await validateReleaseConfiguration(root, true);
    const lifecyclePath = option(rest, "--lifecycle-receipt");
    const installer = option(rest, "--installer");
    const binary = option(rest, "--binary");
    const evidencePath = `${installer}.evidence.json`;
    let lifecycleReceipt;
    if (lifecyclePath !== undefined) {
      try {
        lifecycleReceipt = await readJson(path.resolve(root, lifecyclePath));
      } catch {
        fail("lifecycle-receipt");
      }
    }
    const evidence = await createPackageEvidence({
      root,
      installer,
      binary,
      signatureStatus: option(rest, "--signature-status", "unsigned-local"),
      antivirusStatus: option(rest, "--antivirus-status", "not-run"),
      lifecycleStatus: option(rest, "--lifecycle-status", "not-run"),
      lifecycleReceipt,
    });
    const rendered = `${JSON.stringify(evidence, null, 2)}\n`;
    if (rest.includes("--write")) {
      const buildAuthorityPath = option(rest, "--build-authority");
      let buildAuthority;
      try {
        if (buildAuthorityPath !== undefined)
          buildAuthority = await readJson(
            path.resolve(root, buildAuthorityPath),
          );
      } catch {
        fail("build-authority");
      }
      await writePackageEvidence({
        evidencePath,
        rendered,
        evidence,
        installer,
        binary,
        attach: lifecyclePath !== undefined,
        buildAuthority,
        verifiedInstaller: option(rest, "--verified-installer-sha256"),
        verifiedBinary: option(rest, "--verified-binary-sha256"),
        scannedInstaller: option(rest, "--scanned-installer-sha256"),
      });
    }
    process.stdout.write(rendered);
    return;
  }
  fail("command");
}

export async function writePackageEvidence({
  evidencePath,
  rendered,
  evidence,
  installer,
  binary,
  attach,
  buildAuthority,
  verifiedInstaller,
  verifiedBinary,
  scannedInstaller,
}) {
  const expectedInstaller = evidence.package.installer.sha256;
  const expectedBinary = evidence.package.applicationBinary.sha256;
  if (
    verifiedInstaller !== expectedInstaller ||
    verifiedBinary !== expectedBinary
  ) {
    fail("artifact-verification");
  }
  if (
    evidence.observations.antivirus === "windows-defender-no-threats" &&
    scannedInstaller !== expectedInstaller
  )
    fail("antivirus-observation-unverified");
  const authorityFields = Object.entries(evidence.authority);
  if (
    buildAuthority?.schemaVersion !== 1 ||
    buildAuthority.installerSha256 !== expectedInstaller ||
    buildAuthority.binarySha256 !== expectedBinary ||
    Object.keys(buildAuthority.authority ?? {}).length !==
      authorityFields.length ||
    authorityFields.some(
      ([name, digest]) => buildAuthority.authority[name] !== digest,
    )
  ) {
    fail("build-authority");
  }
  if (attach) {
    const checksum = Buffer.from(
      `${expectedInstaller} *${path.basename(installer)}\n`,
    );
    const checksumPath = `${installer}.sha256`;
    try {
      if (
        (await stat(checksumPath)).size !== checksum.length ||
        !(await readFile(checksumPath)).equals(checksum)
      )
        fail("checksum");
    } catch {
      fail("checksum");
    }
    let previous;
    try {
      previous = await readJson(evidencePath);
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    if (
      previous?.package?.installer?.sha256 === expectedInstaller &&
      previous.observations?.antivirus === "windows-defender-no-threats" &&
      evidence.observations.antivirus !== "windows-defender-no-threats"
    ) {
      fail("antivirus-observation-unverified");
    }
  }
  const temporary = `${evidencePath}.${randomUUID()}.tmp`;
  let owned = false;
  try {
    await writeFile(temporary, rendered, { encoding: "utf8", flag: "wx" });
    owned = true;
    if (
      (await sha256(installer)) !== expectedInstaller ||
      (await sha256(binary)) !== expectedBinary
    ) {
      fail("artifact-drift");
    }
    await rename(temporary, evidencePath);
  } finally {
    if (owned) await rm(temporary, { force: true });
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(
      `${error instanceof Error ? error.message : "windows-release:failed"}\n`,
    );
    process.exitCode = 1;
  });
}
