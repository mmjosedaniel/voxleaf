import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { setTimeout } from "node:timers";
import {
  mkdtemp,
  copyFile,
  mkdir,
  readFile,
  rename,
  rm,
  rmdir,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import test, { after } from "node:test";
import { fileURLToPath, URL } from "node:url";
import { createContext, runInContext } from "node:vm";

import {
  assertNoDevelopmentEnvironment,
  createStageReporter,
  assertHostileDevelopmentEnvironment,
  createJourneyReceipt,
  evaluateHostGate,
  finalizeJourney,
  createOrdinarySessionCloser,
  hostileReleaseEnvironment,
  isRetriableHostGateError,
  journeySteps,
  parseArguments,
  processTerminated,
  removeWebDriverProfile,
  releaseEnvironment,
  runJourney as runReleaseJourney,
  runNativeSmoke,
  runInstaller,
  runUninstaller,
  validateOrdinaryArtifact,
  waitForStableInstallRootAbsence,
} from "./ordinary-chatterbox-release-host.mjs";
import { WebDriverClientError } from "./native-webdriver-client.mjs";
import {
  boundedDownloadInPage,
  exerciseOptionalDownloadProbe,
} from "./optional-download-probe.mjs";

const repositoryRoot = fileURLToPath(new URL("../../../", import.meta.url));
const root = await mkdtemp(path.join(tmpdir(), "voxleaf-ordinary-host-test-"));
function runJourney(options, environment, dependencies) {
  return runReleaseJourney(options, environment, {
    checkInstallRegistration: async () => {},
    ...dependencies,
  });
}

test("VF-0100 ordinary validator checks registration before touching data", async () => {
  const owned = await mkdtemp(path.join(root, "admission-"));
  const prior = process.env.LOCALAPPDATA;
  const fixture = path.join(owned, "fixture.exe");
  const data = path.join(owned, "com.voxleaf.desktop");
  await mkdir(data);
  await writeFile(path.join(data, "marker"), "original");
  await writeFile(fixture, "synthetic");
  process.env.LOCALAPPDATA = owned;
  try {
    await assert.rejects(
      runJourney(
        {
          installedRoot: path.join(owned, "VoxLeaf"),
          installer: fixture,
          tauriDriver: fixture,
          edgeDriver: fixture,
          receipt: path.join(owned, "receipt.json"),
          mode: "journey",
        },
        process.env,
        {
          checkInstallRegistration: async () => {
            throw new Error("registered-install");
          },
          runInstaller: async () => {
            throw new Error("unexpected-launch");
          },
        },
      ),
      /registered-install/,
    );
    assert.equal(await readFile(path.join(data, "marker"), "utf8"), "original");
  } finally {
    if (prior === undefined) delete process.env.LOCALAPPDATA;
    else process.env.LOCALAPPDATA = prior;
  }
});
after(async () => await rm(root, { recursive: true, force: true }));

for (const mode of [
  "retry-failure",
  "reinstall-failure",
  "delayed-success",
  "EACCES",
  "EIO",
  "unknown",
  "residue",
  "review-denied",
  "download-denied",
  "download-unclassified",
]) {
  test(`FSF-VF-0076/VF-0081 journey joins Download and proves staging absence: ${mode}`, async () => {
    const owned = await mkdtemp(path.join(root, "fsf-journey-"));
    const originalLocalData = process.env.LOCALAPPDATA;
    const dataRoot = path.join(owned, "com.voxleaf.desktop");
    const options = {
      installedRoot: path.join(owned, "VoxLeaf"),
      installer: path.join(owned, "synthetic-installer.exe"),
      receipt: path.join(owned, "receipt.json"),
      tauriDriver: path.join(owned, "driver.exe"),
      edgeDriver: path.join(owned, "edge.exe"),
      mode: "journey",
      exerciseAcquisitionCorrections: [
        "review-denied",
        "download-denied",
        "download-unclassified",
      ].includes(mode),
    };
    await mkdir(dataRoot);
    await writeFile(path.join(dataRoot, "sentinel"), "original");
    for (const file of [
      options.installer,
      options.tauriDriver,
      options.edgeDriver,
    ])
      await writeFile(file, "synthetic prerequisite");
    let state = "absent";
    let attempts = 0;
    let acknowledged = 0;
    let cancelDownload;
    let uninstallCalls = 0;
    let closeBeforeTerminal = false;
    let rejectedDownloadPolls = 0;
    const pending = [];
    const known = (value) => ({ status: "known", value });
    const hostReport = {
      schemaVersion: 1,
      probeStatus: "complete",
      platform: { operatingSystem: "windows", architecture: "x86_64" },
      processor: { logicalProcessorCount: known(8) },
      memory: {
        totalPhysicalMiB: known(32768),
        availablePhysicalMiB: known(8192),
      },
      providers: {
        cuda: {
          availability: "available",
          deviceClass: "discrete-gpu",
          precisions: { bfloat16: "available" },
          dedicatedMemoryMiB: known(8192),
          availableDedicatedMemoryMiB: known(8192),
        },
      },
      cudaComputeCapability: { status: "known", major: 12, minor: 0 },
    };
    const nativeInvoke = async (command, payload) => {
      if (command === "release_locked_runtime_enabled") return true;
      if (command === "tts_profile_configuration_available") return false;
      if (command === "detect_host_profile_compatibility") return hostReport;
      if (command === "optional_chatterbox_download_diagnostic") return null;
      if (command === "optional_chatterbox_snapshot") {
        if (
          attempts > 0 &&
          mode.startsWith("download-") &&
          ++rejectedDownloadPolls > 1
        )
          throw new Error("synthetic progress timeout guard");
        return { ...ordinaryProfileRequirements, state };
      }
      if (command === "select_optional_chatterbox") {
        if (mode === "review-denied")
          throw "tts-optional-profile-incompatible-host";
        return { state: "confirming", confirmationId: String(attempts + 1) };
      }
      if (command === "cancel_optional_chatterbox") {
        state = "absent";
        cancelDownload?.({ state });
        acknowledged = attempts;
        return { state };
      }
      if (command === "remove_optional_chatterbox") {
        state = "absent";
        return { state };
      }
      assert.equal(command, "download_optional_chatterbox");
      const attempt = ++attempts;
      assert.equal(payload.confirmationId, String(attempt));
      if (mode.startsWith("download-")) {
        state = "confirming";
        acknowledged = attempt;
        throw mode === "download-denied"
          ? "tts-optional-profile-incompatible-host"
          : new Error("synthetic unrecognized native rejection");
      }
      if (attempt === 1) {
        state = "downloading";
        return await new Promise((resolve) => {
          cancelDownload = resolve;
        });
      }
      state = "installed";
      const work = new Promise((resolve, reject) =>
        setTimeout(() => {
          acknowledged = attempt;
          if (
            (mode === "retry-failure" && attempt === 2) ||
            (mode === "reinstall-failure" && attempt === 3)
          )
            reject(new Error("synthetic-terminal-cleanup"));
          else resolve({ state: "installed" });
        }, 60),
      );
      pending.push(work);
      return await work;
    };
    const inspectionFailure = ["EACCES", "EIO", "unknown", "residue"].includes(
      mode,
    );
    process.env.LOCALAPPDATA = owned;
    try {
      const result = await runJourney(
        options,
        { ...process.env, USERPROFILE: owned },
        {
          runInstaller: async () => {
            await mkdir(options.installedRoot);
            await mkdir(dataRoot);
          },
          runUninstaller: async () => {
            uninstallCalls++;
            await rmdir(options.installedRoot);
          },
          runPreflight: async () => ({
            artifact: { executable: options.installer },
          }),
          runBilingualSmoke: async () => {},
          createOrdinarySession: async () => {
            let probeComplete = false;
            const invoke = async (command, payload) => {
              if (command === "select_optional_chatterbox" && !probeComplete)
                throw "tts-optional-profile-busy";
              const result = await nativeInvoke(command, payload);
              if (command === "detect_host_profile_compatibility")
                probeComplete = true;
              return result;
            };
            const context = createContext({
              __TAURI_INTERNALS__: { invoke },
            });
            return {
              client: {
                hasSession: true,
                execute: async (source) =>
                  await runInContext(`(async () => { ${source} })()`, context),
              },
              close: async () => {
                if (attempts > acknowledged) closeBeforeTerminal = true;
              },
            };
          },
          inspectStaging: async () => {
            if (mode === "residue") return {};
            throw Object.assign(new Error("synthetic-inspection"), {
              code: inspectionFailure
                ? mode === "unknown"
                  ? undefined
                  : mode
                : "ENOENT",
            });
          },
        },
      ).then(
        (value) => ({ value }),
        (error) => ({ error }),
      );
      await Promise.allSettled(pending);
      assert.equal(uninstallCalls, 1);
      assert.equal(
        await readFile(path.join(dataRoot, "sentinel"), "utf8"),
        "original",
      );
      if (mode === "review-denied" || mode.startsWith("download-")) {
        const expected =
          mode === "review-denied"
            ? "review-tts-optional-profile-incompatible-host"
            : mode === "download-denied"
              ? "download-tts-optional-profile-incompatible-host"
              : "download-unclassified";
        assert.equal(
          result.error?.message,
          `ordinary-chatterbox-release-host:${expected}`,
        );
        assert.equal(attempts, mode === "review-denied" ? 0 : 1);
        assert.ok(rejectedDownloadPolls <= 1);
        await assert.rejects(readFile(options.receipt), { code: "ENOENT" });
        return;
      }
      if (mode === "delayed-success") {
        assert.equal(result.error, undefined);
        assert.equal(result.value.result, "passed");
        assert.equal(attempts, 3);
        assert.equal(closeBeforeTerminal, false);
      } else {
        assert.ok(
          result.error,
          "must not publish success from an Installed snapshot or unknown absence",
        );
        await assert.rejects(readFile(options.receipt), { code: "ENOENT" });
        assert.equal(
          attempts,
          inspectionFailure ? 1 : mode === "retry-failure" ? 2 : 3,
        );
      }
    } finally {
      await Promise.allSettled(pending);
      if (originalLocalData === undefined) delete process.env.LOCALAPPDATA;
      else process.env.LOCALAPPDATA = originalLocalData;
    }
  });
}

test("FSF-VF-0088 download probe rejects a response error after its barrier", async () => {
  const dataRoot = await mkdtemp(path.join(root, "fsf-probe-"));
  const profileId = "synthetic-profile";
  const partialParent = path.join(
    dataRoot,
    "tts/staging",
    profileId,
    "operation/downloads/runtime",
  );
  await mkdir(partialParent, { recursive: true });
  let reads = 0;
  const diagnostic = {
    source: "github-release",
    artifactIndex: 1,
    stage: "response",
    kind: "http-status",
    osError: null,
  };
  await assert.rejects(
    exerciseOptionalDownloadProbe({
      client: {
        execute: async (source) =>
          source.includes("return globalThis.__voxleafDownloadProbe;")
            ? { state: "failed", peakBytes: 0 }
            : true,
        sendKeys: async () => {
          throw new Error("wrongly-accepted-probe");
        },
        findElement: async () => "fixture",
      },
      dataRoot,
      profileId,
      repositoryRoot,
      invoke: async () => (++reads === 1 ? null : diagnostic),
    }),
    /download-probe-error-not-captured/,
  );
});

for (const variant of [
  "matching",
  "artifact",
  "zero-index",
  "string-index",
  "source",
  "kind",
  "os-error",
  "export",
  "cancel-retention",
]) {
  test(`FSF-VF-0088 matches file-create evidence and preserves export/Cancel: ${variant}`, async () => {
    const dataRoot = await mkdtemp(path.join(root, "fsf-probe-"));
    const profileId = "synthetic-profile";
    await mkdir(
      path.join(
        dataRoot,
        "tts/staging",
        profileId,
        "operation/downloads/runtime",
      ),
      { recursive: true },
    );
    let diagnosticReads = 0;
    let begins = 0;
    let exportPath;
    const diagnostic = {
      source: "github-release",
      artifactIndex: 1,
      stage: "create-file",
      kind: "io",
      osError: 5,
    };
    if (variant === "artifact") diagnostic.artifactIndex = 2;
    if (variant === "zero-index") diagnostic.artifactIndex = 0;
    if (variant === "string-index") diagnostic.artifactIndex = "1";
    if (variant === "source") diagnostic.source = "hugging-face";
    if (variant === "kind") diagnostic.kind = "connection";
    if (variant === "os-error") diagnostic.osError = null;
    const work = exerciseOptionalDownloadProbe({
      client: {
        execute: async (source) => {
          if (source.includes("__voxleafDownloadProbe = null")) begins++;
          if (source === "return globalThis.__voxleafDownloadProbe;")
            return begins === 1
              ? { state: "failed", peakBytes: 0 }
              : {
                  state: "absent",
                  peakBytes: 1_048_576,
                  cancellationRequested: true,
                };
          return true;
        },
        findElement: async () => "fixture",
        sendKeys: async () => {},
        executeCdp: async (_command, { downloadPath }) => {
          exportPath = downloadPath;
        },
        click: async () => {
          await writeFile(
            path.join(exportPath, "voxleaf-download-error.json"),
            JSON.stringify(variant === "export" ? {} : diagnostic),
          );
        },
      },
      dataRoot,
      profileId,
      repositoryRoot,
      invoke: async () => {
        diagnosticReads++;
        if (
          diagnosticReads === 1 ||
          (diagnosticReads === 3 && variant === "cancel-retention")
        )
          return null;
        return diagnostic;
      },
    });
    if (variant === "matching") {
      const result = await work;
      assert.equal(result.passed, true);
      assert.deepEqual(result.exported, diagnostic);
      assert.equal(begins, 2);
    } else {
      await assert.rejects(
        work,
        variant === "export"
          ? /export-mismatch/
          : variant === "cancel-retention"
            ? /cancel-overwrote-error/
            : /error-not-captured/,
      );
    }
  });
}

test("VF-0059 native smoke restores only with confirmed containment", async () => {
  const childPath = path.join(root, "native-receipt.mjs");
  await writeFile(
    childPath,
    `
const result = process.argv[2];
if (result !== "missing") {
  process.send?.({type: "voxleaf-native-cleanup", ok: result === "confirmed"});
}
process.exitCode = 1;
`,
  );
  for (const result of ["missing", "unconfirmed", "confirmed"]) {
    let failure;
    await assert.rejects(
      runNativeSmoke(childPath, [result], process.env, "offline-narration"),
      (error) => {
        failure = error;
        return true;
      },
    );
    let restored = false;
    const finalize = finalizeJourney({
      dataBackup: { root },
      closeSession: async () => {},
      uninstall: async () => {},
      journeyError: failure,
      restoreData: async () => {
        restored = true;
      },
    });
    if (result === "confirmed") await finalize;
    else await assert.rejects(finalize, /recovery-required/);
    assert.equal(restored, result === "confirmed");
  }
});

for (const operation of ["install", "uninstall"]) {
  for (const mode of ["parent", "descendant", "completed"]) {
    test(
      `VF-0040 ${operation} contains owned ${mode} before returning`,
      { skip: process.platform !== "win32" },
      async () => {
        const owned = await mkdtemp(path.join(root, "vf0040-"));
        const executable = path.join(owned, "fixture.exe");
        const installed = path.join(owned, "installed");
        await mkdir(installed);
        const compile = path.join(owned, "compile.ps1");
        await writeFile(
          compile,
          String.raw`
$ErrorActionPreference = 'Stop'
$source = @'
using System;
using System.Diagnostics;
using System.IO;
using System.Threading;
public static class OwnedInstallerFixture {
  public static int Main(string[] args) {
    string root = Environment.GetEnvironmentVariable("VF0040_ROOT");
    string mode = Environment.GetEnvironmentVariable("VF0040_MODE");
    string operation = Environment.GetEnvironmentVariable("VF0040_OPERATION");
    string slot = args[0] == "/S" ? "parent" : args[0].Substring(2);
    File.WriteAllText(Path.Combine(root, slot + ".pid"), Process.GetCurrentProcess().Id.ToString());
    if (slot == "cleanup") {
      Thread.Sleep(mode == "completed" ? 300 : 3200);
      Directory.Delete(Path.Combine(root, "installed"), true);
      return 0;
    }
    if (slot == "child") {
      Thread.Sleep(2600);
      File.WriteAllText(Path.Combine(root, "natural-child"), "finished");
      return 0;
    }
    if (operation == "uninstall") Start(root, "--cleanup");
    if (mode == "descendant") Start(root, "--child");
    if (mode == "parent") {
      Thread.Sleep(2600);
      File.WriteAllText(Path.Combine(root, "natural-parent"), "finished");
    }
    return 0;
  }
  static void Start(string root, string arg) {
    var start = new ProcessStartInfo(Path.Combine(root, "fixture.exe"), arg);
    start.UseShellExecute = false;
    start.CreateNoWindow = true;
    using (Process child = Process.Start(start)) { }
  }
}
'@
Add-Type -TypeDefinition $source -OutputAssembly $args[0] -OutputType ConsoleApplication
`,
        );
        const compiled = spawnSync(
          "powershell.exe",
          ["-NoProfile", "-NonInteractive", "-File", compile, executable],
          { encoding: "utf8", windowsHide: true, timeout: 15000 },
        );
        assert.equal(compiled.status, 0, compiled.stderr);
        await copyFile(executable, path.join(installed, "uninstall.exe"));
        const sentinel = spawn(
          process.execPath,
          ["-e", "setInterval(() => {}, 1000)"],
          { windowsHide: true, stdio: "ignore" },
        );
        await once(sentinel, "spawn");
        const environment = {
          ...process.env,
          VF0040_ROOT: owned,
          VF0040_MODE: mode,
          VF0040_OPERATION: operation,
        };
        let childrenSettled = false;
        try {
          const command =
            operation === "install" ? runInstaller : runUninstaller;
          const target = operation === "install" ? executable : installed;
          const result = command(target, environment, {
            timeoutMilliseconds: mode === "completed" ? 4000 : 800,
          });
          if (mode === "completed") await result;
          else await assert.rejects(result, /installer-timeout/u);
          assert.equal(sentinel.exitCode, null);
          for (const name of [
            "parent",
            ...(mode === "descendant" ? ["child"] : []),
            ...(operation === "uninstall" ? ["cleanup"] : []),
          ]) {
            const pid = Number(
              await readFile(path.join(owned, `${name}.pid`), "utf8"),
            );
            assert.throws(() => process.kill(pid, 0), { code: "ESRCH" });
          }
          childrenSettled = true;
          if (mode !== "completed") {
            await assert.rejects(
              readFile(
                path.join(
                  owned,
                  `natural-${mode === "parent" ? "parent" : "child"}`,
                ),
              ),
              { code: "ENOENT" },
            );
          }
        } finally {
          const sentinelClosed = once(sentinel, "close");
          sentinel.kill();
          await sentinelClosed;
          // The original RED implementation leaves only these finite fixture children.
          // Let their bounded natural lifetime finish before the fixture directory is removed.
          if (!childrenSettled)
            await new Promise((resolve) => setTimeout(resolve, 3600));
        }
      },
    );
  }
}

test("CCF-C04 missing installer helper restores original and permits retry", async () => {
  const owned = await mkdtemp(path.join(root, "ccf-missing-helper-"));
  const originalLocalData = process.env.LOCALAPPDATA;
  const data = path.join(owned, "com.voxleaf.desktop");
  const backup = `${data}.ordinary-chatterbox-harness-backup-${process.pid}`;
  const fixture = path.join(owned, "fixture.exe");
  await mkdir(data);
  await writeFile(path.join(data, "sentinel"), "original");
  await writeFile(fixture, "synthetic non-executable");
  const options = {
    installedRoot: path.join(owned, "VoxLeaf"),
    installer: fixture,
    receipt: path.join(owned, "receipt.json"),
    tauriDriver: fixture,
    edgeDriver: fixture,
    mode: "journey",
  };
  let uninstalls = 0;
  process.env.LOCALAPPDATA = owned;
  try {
    const environment = {
      ...process.env,
      SystemRoot: path.join(owned, "missing-windows"),
    };
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await assert.rejects(
        runJourney(options, environment, {
          runUninstaller: async () => {
            uninstalls += 1;
          },
        }),
        (error) => {
          assert.equal(error.code, "ENOENT");
          assert.match(error.syscall, /^spawn(?: |$)/u);
          return true;
        },
      );
      assert.equal(uninstalls, 0);
      assert.equal(
        await readFile(path.join(data, "sentinel"), "utf8"),
        "original",
      );
      await assert.rejects(readFile(path.join(backup, "sentinel")), {
        code: "ENOENT",
      });
    }
  } finally {
    if (originalLocalData === undefined) delete process.env.LOCALAPPDATA;
    else process.env.LOCALAPPDATA = originalLocalData;
  }
});

for (const restoreSource of [false, true])
  test(`VF-0067 installer remains bound across a fixture revision (restore source: ${restoreSource})`, async () => {
    const owned = await mkdtemp(path.join(root, "vf0067-"));
    const originalLocalData = process.env.LOCALAPPDATA;
    const fixture = path.join(owned, "fixture.exe");
    const executable = path.join(owned, "binary.exe");
    await writeFile(fixture, "synthetic installer bytes");
    await writeFile(executable, "synthetic installed binary");
    const original = await createJourneyReceipt({
      installer: fixture,
      executable,
    });
    const options = {
      installedRoot: path.join(owned, "VoxLeaf"),
      installer: fixture,
      receipt: path.join(owned, "receipt.json"),
      tauriDriver: fixture,
      edgeDriver: fixture,
      mode: "journey",
    };
    let launched;
    let exercised;
    process.env.LOCALAPPDATA = owned;
    try {
      await assert.rejects(
        runJourney(options, process.env, {
          runInstaller: async (file) => {
            launched = file;
            await writeFile(fixture, "next synthetic fixture revision");
            exercised = await readFile(file, "utf8");
            if (restoreSource)
              await writeFile(fixture, "synthetic installer bytes");
          },
          runPreflight: async () => {
            assert.equal(exercised, "synthetic installer bytes");
            const recorded = await createJourneyReceipt({
              installer: launched,
              executable,
            });
            assert.deepEqual(
              recorded.artifact.installer,
              original.artifact.installer,
            );
            throw new Error("fixture-complete");
          },
          runUninstaller: async () => {},
        }),
        /fixture-complete/,
      );
      assert.equal(path.basename(launched), path.basename(fixture));
      assert.notEqual(launched, fixture);
      await assert.rejects(readFile(launched), { code: "ENOENT" });
      assert.equal(
        await readFile(fixture, "utf8"),
        restoreSource
          ? "synthetic installer bytes"
          : "next synthetic fixture revision",
      );
    } finally {
      if (originalLocalData === undefined) delete process.env.LOCALAPPDATA;
      else process.env.LOCALAPPDATA = originalLocalData;
    }
  });

test(
  "VF-0040 uncertain installer containment retains backup before a later safe retry",
  { skip: process.platform !== "win32" },
  async () => {
    const owned = await mkdtemp(path.join(root, "vf0040-uncertain-"));
    const originalLocalData = process.env.LOCALAPPDATA;
    const data = path.join(owned, "com.voxleaf.desktop");
    const backup = `${data}.ordinary-chatterbox-harness-backup-${process.pid}`;
    const fixture = path.join(owned, "fixture.exe");
    await mkdir(data);
    await writeFile(path.join(data, "sentinel"), "original");
    await writeFile(fixture, "synthetic non-executable");
    const options = {
      installedRoot: path.join(owned, "VoxLeaf"),
      installer: fixture,
      receipt: path.join(owned, "receipt.json"),
      tauriDriver: fixture,
      edgeDriver: fixture,
      mode: "journey",
    };
    let uninstalls = 0;
    process.env.LOCALAPPDATA = owned;
    try {
      const helperRoot = path.join(owned, "fake-windows");
      const helperDirectory = path.join(
        helperRoot,
        "System32",
        "WindowsPowerShell",
        "v1.0",
      );
      await mkdir(helperDirectory, { recursive: true });
      // A real process starts, but Node rejects the PowerShell-only arguments
      // without producing a containment receipt.
      await copyFile(
        process.execPath,
        path.join(helperDirectory, "powershell.exe"),
      );
      const environment = {
        ...process.env,
        SystemRoot: helperRoot,
      };
      await assert.rejects(
        runJourney(options, environment, {
          runUninstaller: async () => {
            uninstalls += 1;
          },
        }),
        (error) =>
          error instanceof AggregateError &&
          error.errors.some((item) =>
            item.message.includes("installer-containment-unverified"),
          ),
      );
      assert.equal(uninstalls, 0);
      assert.equal(
        await readFile(path.join(backup, "sentinel"), "utf8"),
        "original",
      );
      await assert.rejects(readFile(path.join(data, "sentinel")), {
        code: "ENOENT",
      });
      // The finite Node fixture has exited without launching an installer.
      // Restore only this owned backup before retrying the real no-spawn route.
      await rename(backup, data);
      await assert.rejects(
        runJourney(options),
        (error) => error.syscall === "spawn owned-installer",
      );
      assert.equal(
        await readFile(path.join(data, "sentinel"), "utf8"),
        "original",
      );
      await assert.rejects(readFile(path.join(backup, "sentinel")), {
        code: "ENOENT",
      });
    } finally {
      if (originalLocalData === undefined) delete process.env.LOCALAPPDATA;
      else process.env.LOCALAPPDATA = originalLocalData;
    }
  },
);

for (const [failedSlot, uncertain] of [
  [1, false],
  [2, false],
  [2, true],
]) {
  test(
    `DCR-14 async reservation error ${failedSlot} runs owned restoration (uncertain=${uncertain})`,
    {
      skip: process.platform !== "win32",
    },
    async () => {
      const owned = await mkdtemp(path.join(root, "dcr-reservation-"));
      const module = new URL(
        "./ordinary-chatterbox-release-host.mjs",
        import.meta.url,
      ).href;
      const script = `
import net from 'node:net';
import {syncBuiltinESMExports} from 'node:module';
import {mkdir,writeFile,readFile,rmdir,access} from 'node:fs/promises';
import path from 'node:path';
const [owned, failedSlot, uncertain] = process.argv.slice(1);
const servers=[];
const create=net.createServer;
net.createServer=()=>{
  const server=create();
  servers.push(server);
  if (servers.length === Number(failedSlot)) {
    server.listen=()=>{
      queueMicrotask(()=>server.emit('error',Object.assign(new Error('synthetic async bind'),{code:'EADDRINUSE'})));
      return server;
    };
  }
  return server;
};
syncBuiltinESMExports();
const {runJourney}=await import(${JSON.stringify(module)});
const data=path.join(owned,'com.voxleaf.desktop');
const backup=data+'.ordinary-chatterbox-harness-backup-'+process.pid;
const installedRoot=path.join(owned,'VoxLeaf');
const installer=path.join(owned,'synthetic-installer.exe');
const driver=path.join(owned,'synthetic-driver.exe');
const receipt=path.join(owned,'receipt.json');
await mkdir(data);
await writeFile(path.join(data,'sentinel'),'original');
await writeFile(installer,'synthetic installer');
await writeFile(driver,'synthetic driver');
let uninstalls=0;
let failure;
try {
  await runJourney({installedRoot,installer,tauriDriver:driver,edgeDriver:driver,receipt,mode:'journey'},process.env,{
    checkInstallRegistration: async()=>{},
    runInstaller: async()=>{await mkdir(installedRoot);await mkdir(data);await writeFile(path.join(data,'sentinel'),'temporary');},
    runPreflight: async()=>({artifact:{executable:installer}}),
    runUninstaller: async()=>{uninstalls++;if(uncertain==='true')throw new Error('synthetic-uninstall-uncertain');await rmdir(installedRoot);},
  });
} catch(error) {failure=error;}
const exists=async(value)=>{try{await access(value);return true;}catch{return false;}};
console.log(JSON.stringify({
  errors: failure instanceof AggregateError ? failure.errors.map((item)=>item.message) : [failure?.message],
  uninstalls, servers:servers.length, retained:servers.some((server)=>server.listening),
  data:await readFile(path.join(data,'sentinel'),'utf8'),
  backup:await exists(backup), original:await exists(backup) ? await readFile(path.join(backup,'sentinel'),'utf8') : null,
  installed:await exists(installedRoot), receipt:await exists(receipt),
}));
`;
      const result = spawnSync(
        process.execPath,
        [
          "--input-type=module",
          "-e",
          script,
          owned,
          String(failedSlot),
          String(uncertain),
        ],
        {
          encoding: "utf8",
          windowsHide: true,
          timeout: 10_000,
          env: { ...process.env, LOCALAPPDATA: owned, USERPROFILE: owned },
        },
      );
      assert.equal(result.error, undefined);
      assert.equal(result.status, 0, result.stderr);
      const outcome = JSON.parse(result.stdout.trim().split(/\r?\n/u).at(-1));
      assert.ok(outcome.errors.some((error) => /driver-port/u.test(error)));
      assert.equal(outcome.uninstalls, 1);
      assert.equal(outcome.servers, 2);
      assert.equal(outcome.retained, false);
      assert.equal(outcome.receipt, false);
      assert.equal(outcome.backup, uncertain);
      assert.equal(outcome.installed, uncertain);
      assert.equal(outcome.data, uncertain ? "temporary" : "original");
      assert.equal(outcome.original, uncertain ? "original" : null);
    },
  );
}

for (const mode of ["missing-driver", "spawn-failure", "uncertain-cleanup"]) {
  test(`SAF-01 ${mode} preserves synthetic original through the journey`, async () => {
    const owned = await mkdtemp(path.join(root, "saf-journey-"));
    const originalLocalData = process.env.LOCALAPPDATA;
    process.env.LOCALAPPDATA = owned;
    const dataRoot = path.join(owned, "com.voxleaf.desktop");
    const backup = `${dataRoot}.ordinary-chatterbox-harness-backup-${process.pid}`;
    const installer = path.join(owned, "synthetic-installer.exe");
    const tauriDriver = path.join(owned, "synthetic-driver.exe");
    const edgeDriver = path.join(owned, "synthetic-edge.exe");
    await mkdir(dataRoot);
    await writeFile(path.join(dataRoot, "sentinel"), "original");
    await writeFile(installer, "not an installer");
    await writeFile(edgeDriver, "synthetic prerequisite");
    if (mode !== "missing-driver")
      await writeFile(tauriDriver, "synthetic prerequisite");
    let installed = false;
    let uninstalled = false;
    const cleanupError = new Error("synthetic-uninstall-uncertain");
    const options = {
      installedRoot: path.join(owned, "VoxLeaf"),
      installer,
      receipt: path.join(owned, "receipt.json"),
      tauriDriver,
      edgeDriver,
      mode: "journey",
    };
    try {
      const result = await runJourney(
        options,
        { ...process.env, USERPROFILE: owned },
        {
          runInstaller: async () => {
            installed = true;
            assert.equal(
              await readFile(path.join(backup, "sentinel"), "utf8"),
              "original",
            );
            await rm(tauriDriver);
            await mkdir(dataRoot);
            await writeFile(path.join(dataRoot, "sentinel"), "temporary");
          },
          runPreflight: async () => ({ artifact: { executable: installer } }),
          runUninstaller: async () => {
            uninstalled = true;
            if (mode === "uncertain-cleanup") throw cleanupError;
          },
        },
      ).catch((error) => error);
      if (mode === "missing-driver") {
        assert.match(result.message, /webdriver-tauri-missing/u);
        assert.equal(installed, false);
        assert.equal(uninstalled, false);
      } else {
        assert.equal(installed, true);
        assert.equal(uninstalled, true);
        if (mode === "uncertain-cleanup") {
          assert(result instanceof AggregateError);
          assert(result.errors.includes(cleanupError));
          assert(result.errors.some((error) => error.code === "ENOENT"));
          assert.equal(
            await readFile(path.join(backup, "sentinel"), "utf8"),
            "original",
          );
          assert.equal(
            await readFile(path.join(dataRoot, "sentinel"), "utf8"),
            "temporary",
          );
          return;
        }
        assert.equal(result.code, "ENOENT");
      }
      assert.equal(
        await readFile(path.join(dataRoot, "sentinel"), "utf8"),
        "original",
      );
      await assert.rejects(readFile(path.join(backup, "sentinel")), {
        code: "ENOENT",
      });
    } finally {
      if (originalLocalData === undefined) delete process.env.LOCALAPPDATA;
      else process.env.LOCALAPPDATA = originalLocalData;
    }
  });
}

for (const { name, noSpawn, ambiguous, cleanupFails } of [
  { name: "C04 installer spawn failure restores original", noSpawn: true },
  {
    name: "C04 ambiguous installer ENOENT retains backup",
    ambiguous: true,
    cleanupFails: true,
  },
  { name: "C23 failed diagnostic preserves primary after cleanup" },
  {
    name: "C23 failed diagnostic and cleanup preserve both errors",
    cleanupFails: true,
  },
]) {
  test(`CCF-${name}`, async () => {
    const owned = await mkdtemp(path.join(root, "ccf-journey-"));
    const originalLocalData = process.env.LOCALAPPDATA;
    const dataRoot = path.join(owned, "com.voxleaf.desktop");
    const backup = `${dataRoot}.ordinary-chatterbox-harness-backup-${process.pid}`;
    const options = {
      installedRoot: path.join(owned, "VoxLeaf"),
      installer: path.join(owned, "synthetic-installer.exe"),
      receipt: path.join(owned, "receipt.json"),
      tauriDriver: path.join(owned, "synthetic-driver.exe"),
      edgeDriver: path.join(owned, "synthetic-edge.exe"),
      mode: "journey",
    };
    await mkdir(dataRoot);
    await writeFile(path.join(dataRoot, "sentinel"), "original");
    for (const fixture of [
      options.installer,
      options.tauriDriver,
      options.edgeDriver,
    ])
      await writeFile(fixture, "synthetic prerequisite");
    if (!noSpawn && !ambiguous) await mkdir(`${options.receipt}.failure.json`);
    const primary = Object.assign(new Error("synthetic-primary"), {
      code: "ENOENT",
    });
    const cleanup = new Error("synthetic-uninstall-uncertain");
    let uninstallCalls = 0;
    process.env.LOCALAPPDATA = owned;
    try {
      await assert.rejects(
        runJourney(
          options,
          { ...process.env, USERPROFILE: owned },
          {
            runInstaller: noSpawn
              ? undefined
              : async () => {
                  await mkdir(options.installedRoot);
                  await mkdir(dataRoot);
                  await writeFile(path.join(dataRoot, "sentinel"), "temporary");
                  if (ambiguous) throw primary;
                },
            runPreflight: async () => {
              throw primary;
            },
            runUninstaller: async () => {
              uninstallCalls += 1;
              if (noSpawn || cleanupFails) throw cleanup;
              await rmdir(options.installedRoot);
            },
          },
        ),
        (error) => {
          if (noSpawn) {
            assert.equal(uninstallCalls, 0);
            assert.match(error.syscall, /^spawn(?: |$)/u);
          } else if (cleanupFails) {
            assert(error instanceof AggregateError);
            assert.deepEqual(error.errors, [primary, cleanup]);
          } else {
            assert.equal(error, primary);
          }
          return true;
        },
      );
      assert.equal(uninstallCalls, noSpawn ? 0 : 1);
      assert.equal(
        await readFile(path.join(dataRoot, "sentinel"), "utf8"),
        cleanupFails ? "temporary" : "original",
      );
      if (cleanupFails) {
        assert.equal(
          await readFile(path.join(backup, "sentinel"), "utf8"),
          "original",
        );
      } else {
        await assert.rejects(readFile(path.join(backup, "sentinel")), {
          code: "ENOENT",
        });
      }
    } finally {
      if (originalLocalData === undefined) delete process.env.LOCALAPPDATA;
      else process.env.LOCALAPPDATA = originalLocalData;
    }
  });
}

for (const mode of ["repeated-close", "failed-startup"]) {
  test(`RAC-03 retains session-close failure after ${mode}`, async () => {
    const profileDirectory = await mkdtemp(path.join(root, "session-profile-"));
    const driverProcess = spawn(
      process.execPath,
      ["-e", "setInterval(() => {}, 1000)"],
      { stdio: "ignore", windowsHide: true },
    );
    await once(driverProcess, "spawn");
    let calls = 0;
    const failure = new Error("synthetic-session-delete");
    const close = createOrdinarySessionCloser({
      client: {
        async deleteSession() {
          if (calls++ === 0) throw failure;
        },
      },
      driverProcess,
      profileDirectory,
    });
    try {
      const firstError = await close().catch((error) => error);
      assert(firstError instanceof AggregateError);
      assert(firstError.errors.includes(failure));
      assert(processTerminated(driverProcess));
      if (mode === "repeated-close") {
        await assert.rejects(close, (error) => error === firstError);
        assert.equal(calls, 1);
      } else {
        let restored = false;
        await assert.rejects(
          () =>
            finalizeJourney({
              dataBackup: {
                root: path.join(root, "unused-root"),
                backup: path.join(root, "retained-backup"),
              },
              journeyError: firstError,
              closeSession: async () => {},
              uninstall: async () => {},
              restoreData: async () => {
                restored = true;
              },
            }),
          (error) =>
            error instanceof AggregateError &&
            error.errors.includes(firstError),
        );
        assert.equal(restored, false);
      }
    } finally {
      if (!processTerminated(driverProcess)) {
        const exited = once(driverProcess, "exit");
        driverProcess.kill();
        await exited;
      }
      await rm(profileDirectory, { recursive: true, force: true });
    }
  });
}

for (const stage of [
  "close",
  "uninstall",
  "absence",
  "restore",
  "success",
  "journey-and-uninstall",
]) {
  test(`RAC-03 finalization preserves recovery data on uncertain ${stage}`, async () => {
    const owned = await mkdtemp(path.join(root, "finalization-"));
    const backup = path.join(owned, "backup");
    const application = path.join(owned, "application");
    await mkdir(backup);
    await mkdir(application);
    await writeFile(path.join(backup, "sentinel"), "original");
    await writeFile(path.join(application, "sentinel"), "temporary");
    const order = [];
    const original =
      stage === "journey-and-uninstall"
        ? new Error("synthetic-journey")
        : undefined;
    const failure = new Error(`synthetic-${stage}`);
    const finish = () =>
      finalizeJourney({
        dataBackup: { root: application, backup },
        journeyError: original,
        closeSession: async () => {
          order.push("close");
          if (stage === "close") throw failure;
        },
        uninstall: async () => {
          order.push("uninstall");
          if (stage === "uninstall" || stage === "journey-and-uninstall")
            throw failure;
          order.push("absence");
          if (stage === "absence") throw failure;
        },
        restoreData: async () => {
          order.push("restore");
          if (stage === "restore") throw failure;
          await rm(application, { recursive: true });
          await rename(backup, application);
        },
      });
    if (stage === "success") {
      await finish();
      assert.deepEqual(order, ["close", "uninstall", "absence", "restore"]);
      assert.equal(
        await readFile(path.join(application, "sentinel"), "utf8"),
        "original",
      );
    } else {
      await assert.rejects(finish, (error) => {
        if (stage !== "restore") assert(!order.includes("restore"));
        assert(error instanceof AggregateError);
        assert(error.errors.includes(failure));
        if (original) assert(error.errors.includes(original));
        assert(error.message.includes(backup));
        return true;
      });
      assert.equal(
        await readFile(path.join(backup, "sentinel"), "utf8"),
        "original",
      );
      assert.equal(
        await readFile(path.join(application, "sentinel"), "utf8"),
        "temporary",
      );
      assert(order.includes("uninstall"));
      if (stage !== "restore") assert(!order.includes("restore"));
    }
  });
}

test("bounded download probe cancels at its first MiB without completing acquisition", async () => {
  let settle;
  const commands = [];
  globalThis.__TAURI_INTERNALS__ = {
    async invoke(command, payload) {
      commands.push(command);
      if (command === "select_optional_chatterbox")
        return { state: "confirming", confirmationId: "1" };
      if (command === "download_optional_chatterbox") {
        assert.equal(payload.confirmationId, "1");
        return await new Promise((resolve) => {
          settle = resolve;
        });
      }
      if (command === "optional_chatterbox_snapshot")
        return {
          downloadedBytes: 1_048_576,
          state: "downloading",
          failure: null,
        };
      if (command === "cancel_optional_chatterbox") {
        settle({ state: "absent" });
        return { state: "absent" };
      }
      throw new Error("unexpected command");
    },
  };
  try {
    const result = await boundedDownloadInPage("synthetic-profile");
    assert.equal(result.cancellationRequested, true);
    assert.equal(result.peakBytes, 1_048_576);
    assert.equal(result.state, "absent");
    assert.equal(
      commands.filter((command) => command === "download_optional_chatterbox")
        .length,
      1,
    );
  } finally {
    delete globalThis.__TAURI_INTERNALS__;
  }
});

test("bounded mode cannot accidentally request the full acquisition corrections", () => {
  const environment = { LOCALAPPDATA: root, USERPROFILE: root };
  assert.equal(
    parseArguments(["--mode", "download-probe"], environment).mode,
    "download-probe",
  );
  assert.throws(
    () =>
      parseArguments(
        ["--mode", "download-probe", "--exercise-acquisition-corrections"],
        environment,
      ),
    /probe-cannot-run-full-corrections/,
  );
});

async function createArtifact({ availability = "downloadable" } = {}) {
  const installed = path.join(
    root,
    `artifact-${Math.random().toString(16).slice(2)}`,
  );
  for (const resource of [
    "resources/tts/voxleaf-piper-core-v1",
    "resources/release/optional/chatterbox",
  ]) {
    await mkdir(path.join(installed, resource), { recursive: true });
  }
  await writeFile(path.join(installed, "voxleaf-desktop.exe"), "synthetic");
  await writeFile(
    path.join(
      installed,
      "resources/tts/voxleaf-piper-core-v1/runtime-manifest-v1.json",
    ),
    "{}",
  );
  await writeFile(
    path.join(
      installed,
      "resources/release/optional/chatterbox/source-manifest-v9.json",
    ),
    "{}",
  );
  await writeFile(
    path.join(
      installed,
      "resources/release/optional/chatterbox/runtime-package-evidence-v9.json",
    ),
    "{}",
  );
  await writeFile(
    path.join(
      installed,
      "resources/release/optional/chatterbox/THIRD-PARTY-NOTICES.md",
    ),
    "synthetic",
  );
  await writeFile(
    path.join(
      installed,
      "resources/release/optional/chatterbox/optional-package-manifest-v9.json",
    ),
    JSON.stringify({
      availability,
      identity: { packageVersion: "9" },
      layout: { installed: "cb/9" },
      runtime: { releaseTag: "chatterbox-runtime-v9" },
      measurements: {
        downloadBytes: 8_240_887_439,
        installedBytes: 8_237_316_655,
        temporaryBytes: 13_272_822_954,
        minimumFreeBytes: 20_000_000_000,
      },
    }),
  );
  return installed;
}

test("ordinary artifact rejects historical identities or a legacy correction in v9", async () => {
  for (const mutate of [
    (manifest) => (manifest.identity.packageVersion = "2"),
    (manifest) => (manifest.identity.packageVersion = "3"),
    (manifest) => (manifest.identity.packageVersion = "4"),
    (manifest) => (manifest.identity.packageVersion = "5"),
    (manifest) => (manifest.identity.packageVersion = "6"),
    (manifest) => (manifest.identity.packageVersion = "7"),
    (manifest) => (manifest.identity.packageVersion = "8"),
    (manifest) => (manifest.layout.installed = "cb/7"),
    (manifest) => (manifest.runtime.releaseTag = "chatterbox-runtime-v7"),
    (manifest) => (manifest.runtimeCorrection = {}),
  ]) {
    const installed = await createArtifact();
    const manifestPath = path.join(
      installed,
      "resources/release/optional/chatterbox/optional-package-manifest-v9.json",
    );
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    mutate(manifest);
    await writeFile(manifestPath, JSON.stringify(manifest));
    await assert.rejects(
      () => validateOrdinaryArtifact(installed),
      /ordinary-manifest-authority/,
    );
  }
});

test("arguments resolve the ordinary package defaults without PATH lookup", () => {
  const environment = { LOCALAPPDATA: root, USERPROFILE: root };
  assert.throws(() => parseArguments([], {}), /installed-root/);
  assert.throws(
    () =>
      parseArguments(
        ["--installed-root", "relative", "--mode", "journey"],
        environment,
      ),
    /installed-root/,
  );
  const journey = parseArguments(["--mode", "journey"], environment);
  assert.equal(journey.exerciseAcquisitionCorrections, false);
  assert.equal(
    parseArguments(
      ["--mode", "journey", "--exercise-acquisition-corrections"],
      environment,
    ).exerciseAcquisitionCorrections,
    true,
  );
  assert.equal(journey.installedRoot, path.join(root, "VoxLeaf"));
  assert.match(journey.installer, /VoxLeaf_0\.1\.0_x64-setup\.exe$/);
  assert.equal(
    journey.tauriDriver,
    path.join(root, ".cargo", "bin", "tauri-driver.exe"),
  );
  assert.equal(
    journey.edgeDriver,
    path.join(root, ".cargo", "bin", "msedgedriver.exe"),
  );
  assert.match(
    journey.receipt,
    /ordinary-chatterbox-journey-evidence-v2\.json$/,
  );
});

test("stage reporting emits only a fixed content-free stage identifier", () => {
  const lines = [];
  const reporter = createStageReporter((line) => lines.push(line));
  reporter.mark("journey-hostile-host-gate");
  assert.deepEqual(lines, [
    "ordinary-chatterbox-release-host:stage=journey-hostile-host-gate\n",
  ]);
  assert.throws(() => reporter.mark("C:\\private\\book.epub"), /stage/);
});

test("native gating retries only the content-free overlapping probe failure", () => {
  assert.equal(
    isRetriableHostGateError(
      new WebDriverClientError("webdriver-command-failed"),
    ),
    true,
  );
  assert.equal(
    isRetriableHostGateError(
      new WebDriverClientError("webdriver-session-timeout"),
    ),
    false,
  );
  assert.equal(
    isRetriableHostGateError({ code: "webdriver-command-failed" }),
    false,
  );
});

test("hostile development variables are removed and the misleading PATH is retained", () => {
  const sanitized = releaseEnvironment({
    PATH: "C:\\Python",
    VOXLEAF_TTS_DEV_ENABLED: "1",
    VOXLEAF_TTS_PIPER_PYTHON: "C:\\Python\\python.exe",
    VOXLEAF_CHATTERBOX_VALIDATION_PACKAGE_ROOT: "C:\\validation",
    PYTHONHOME: "C:\\Python",
  });
  assertNoDevelopmentEnvironment(sanitized);
  assert.equal(sanitized.VOXLEAF_TTS_DEV_ENABLED, undefined);
  assert.match(sanitized.PATH, /voxleaf-ordinary-release-no-path/);
  assert.throws(
    () => assertNoDevelopmentEnvironment({ PATH: "C:\\Windows" }),
    /hostile-path/,
  );
  const hostile = hostileReleaseEnvironment({ SystemRoot: "C:\\Windows" });
  assertHostileDevelopmentEnvironment(hostile);
  assert.equal(hostile.VOXLEAF_TTS_DEV_ENABLED, "1");
  assert.match(
    hostile.VOXLEAF_TTS_CHATTERBOX_PYTHON,
    /voxleaf-ordinary-release-hostile/,
  );
});

test("ordinary artifact validation rejects withheld and incomplete resources", async () => {
  const downloadable = await createArtifact();
  await assert.doesNotReject(() => validateOrdinaryArtifact(downloadable));
  const withheld = await createArtifact({ availability: "withheld" });
  await assert.rejects(
    () => validateOrdinaryArtifact(withheld),
    /ordinary-manifest-authority/,
  );
});

const ordinaryProfileRequirements = Object.freeze({
  profileId: "chatterbox-multilingual-v3-cuda-bf16-default-v4",
  minimumLogicalProcessors: 8,
  minimumTotalRamMiB: 24_576,
  minimumAvailableRamMiB: 7_042,
  minimumTotalDedicatedVramMiB: 5_632,
  minimumAvailableDedicatedVramMiB: 4_668,
});

test("VF-0146 the bounded host gate follows the effective native profile requirement", () => {
  const compatible = {
    schemaVersion: 1,
    probeStatus: "complete",
    platform: { operatingSystem: "windows", architecture: "x86_64" },
    processor: { logicalProcessorCount: { status: "known", value: 8 } },
    memory: {
      totalPhysicalMiB: { status: "known", value: 24_576 },
      availablePhysicalMiB: { status: "known", value: 7_042 },
    },
    cudaComputeCapability: { status: "known", major: 12, minor: 0 },
    providers: {
      cuda: {
        availability: "available",
        deviceClass: "discrete-gpu",
        dedicatedMemoryMiB: { status: "known", value: 5_632 },
        availableDedicatedMemoryMiB: { status: "known", value: 4_668 },
        precisions: { bfloat16: "available" },
      },
    },
  };
  const admitted = (report) =>
    evaluateHostGate(report, ordinaryProfileRequirements);
  assert.equal(admitted(compatible), true);
  for (const value of [4_096, 7_041, 7_042]) {
    assert.equal(
      admitted({
        ...compatible,
        memory: {
          ...compatible.memory,
          availablePhysicalMiB: { status: "known", value },
        },
      }),
      value === 7_042,
    );
  }
  assert.equal(admitted({ ...compatible, probeStatus: "partial" }), false);
  assert.equal(
    admitted({ ...compatible, probeStatus: "permission-denied" }),
    false,
  );
  for (const capability of [
    undefined,
    { status: "unknown" },
    { status: "known", major: 11, minor: 0 },
    { status: "known", major: 12, minor: 1 },
    { status: "known", major: 13, minor: 0 },
  ]) {
    assert.equal(
      admitted({ ...compatible, cudaComputeCapability: capability }),
      false,
    );
  }

  assert.equal(
    admitted({
      ...compatible,
      providers: {
        cuda: {
          ...compatible.providers.cuda,
          availableDedicatedMemoryMiB: { status: "known", value: 4_667 },
        },
      },
    }),
    false,
  );
  assert.equal(
    admitted({
      ...compatible,
      memory: {
        ...compatible.memory,
        availablePhysicalMiB: { status: "unknown" },
      },
    }),
    false,
  );
});

test("WebDriver profile cleanup retries transient Windows file locks", async () => {
  let calls = 0;
  const waits = [];
  await removeWebDriverProfile(
    "C:\\synthetic-profile",
    async () => {
      calls += 1;
      if (calls < 3) {
        const error = new Error("busy");
        error.code = "EBUSY";
        throw error;
      }
    },
    async (milliseconds) => waits.push(milliseconds),
  );
  assert.equal(calls, 3);
  assert.deepEqual(waits, [250, 500]);
});

test("a WebDriver child terminated by signal is already finished", () => {
  assert.equal(processTerminated({ exitCode: null, signalCode: null }), false);
  assert.equal(processTerminated({ exitCode: 0, signalCode: null }), true);
  assert.equal(
    processTerminated({ exitCode: null, signalCode: "SIGTERM" }),
    true,
  );
});

test("uninstall completion requires a stable absent installation root", async () => {
  const observations = [
    "present",
    "missing",
    "missing",
    "missing",
    "missing",
    "missing",
  ];
  const waits = [];
  await waitForStableInstallRootAbsence(
    "C:\\synthetic-install",
    async () => {
      if (observations.shift() === "missing") {
        const error = new Error("missing");
        error.code = "ENOENT";
        throw error;
      }
    },
    async (milliseconds) => waits.push(milliseconds),
  );
  assert.equal(observations.length, 0);
  assert.equal(waits.length, 5);
  assert.ok(waits.every((milliseconds) => milliseconds === 250));
});

test("journey has one ordered ordinary identity path through cancellation, restart, removal, reinstall, and Piper", () => {
  assert.deepEqual(journeySteps(), [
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
});
