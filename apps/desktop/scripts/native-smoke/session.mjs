import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { access, rm } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { WebDriverClient } from "../native-webdriver-client.mjs";
import {
  captureOwnedProcessTree,
  terminateOwnedProcesses,
  waitForOwnedProcessesToExit,
} from "./resource-observation.mjs";
import { assert } from "./diagnostics.mjs";

export async function runNativeOperation({ timeoutMs, work, cleanup }) {
  const controller = new globalThis.AbortController();
  const timer = globalThis.setTimeout(
    () =>
      controller.abort(new Error("Native smoke operation deadline exceeded.")),
    timeoutMs,
  );
  let failure;
  let result;
  try {
    result = await work(controller.signal);
  } catch (error) {
    failure = error;
  }
  if (controller.signal.aborted && failure === undefined)
    failure = controller.signal.reason;
  globalThis.clearTimeout(timer);
  // Work has settled before cleanup starts; its cancelled channel is never
  // reused for DELETE, process inspection/termination, or scratch removal.
  controller.abort();
  try {
    await cleanup();
    if (process.connected)
      process.send({ type: "voxleaf-native-cleanup", ok: true }, () => {});
  } catch (error) {
    if (process.connected)
      process.send({ type: "voxleaf-native-cleanup", ok: false }, () => {});
    throw new AggregateError(
      [...(failure === undefined ? [] : [failure]), error],
      "Native smoke cleanup failed.",
      { cause: error },
    );
  }
  if (failure !== undefined) throw failure;
  return result;
}
async function reserveLoopbackPort() {
  const { createServer } = await import("node:net");
  const server = createServer();
  server.unref();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();

  assert(
    typeof address === "object" && address !== null,
    "Native startup smoke could not reserve a loopback port.",
  );
  const port = address.port;
  server.close();
  await once(server, "close");
  return port;
}

async function resolveExecutablePath(executable, desktopRoot) {
  if (path.isAbsolute(executable)) {
    return executable;
  }

  const searchDirectories = [
    desktopRoot,
    ...(process.env.PATH ?? "")
      .split(path.delimiter)
      .map((directory) => directory.replace(/^"|"$/gu, ""))
      .filter((directory) => directory.length > 0),
  ];

  for (const directory of searchDirectories) {
    const candidate = path.resolve(directory, executable);
    try {
      await access(candidate);
      return candidate;
    } catch {
      // Continue through the bounded PATH entries.
    }
  }

  return executable;
}

async function exerciseNativeTtsSupervisorHost(
  executablePath,
  operationSignal,
) {
  await new Promise((resolve, reject) => {
    execFile(
      executablePath,
      ["--voxleaf-tts-service-supervisor-host"],
      {
        timeout: 30_000,
        windowsHide: true,
        signal: operationSignal,
      },
      (error) => {
        if (error === null) {
          resolve();
          return;
        }
        reject(new Error("Native TTS supervisor host matrix failed."));
      },
    );
  });
}

async function stopChild(child) {
  if (
    child.exitCode !== null ||
    child.signalCode !== null ||
    child.pid === undefined
  ) {
    return;
  }

  const observeExit = () =>
    new Promise((resolve) => {
      const finished = () => {
        globalThis.clearTimeout(timer);
        child.off("exit", finished);
        resolve();
      };
      const timer = globalThis.setTimeout(finished, 5_000);
      child.once("exit", finished);
    });
  let exited = observeExit();
  child.kill();
  await exited;

  if (child.exitCode === null && child.signalCode === null) {
    exited = observeExit();
    child.kill("SIGKILL");
    await exited;
  }
  assert(
    child.exitCode !== null || child.signalCode !== null,
    "Native owned-process cleanup could not be verified.",
  );
}

export async function captureCurrentChildProcesses(
  child,
  previous = [],
  capture = captureOwnedProcessTree,
) {
  const processId = child.pid;
  const current = () =>
    child.pid === processId &&
    child.exitCode === null &&
    child.signalCode === null;
  assert(
    Number.isSafeInteger(processId) && processId > 0 && current(),
    "Native owned-process cleanup could not be verified.",
  );
  const observed = await capture(processId, previous);
  assert(current(), "Native owned-process cleanup could not be verified.");
  return observed;
}

export async function closeNativeSessionForRestart(
  driver,
  processes,
  waitForExit = waitForOwnedProcessesToExit,
) {
  await driver.deleteSession();
  await waitForExit(processes);
}

export async function cleanupSession({
  settleObservations,
  driver,
  child,
  temporaryDirectory,
  identities = [],
  terminate = terminateOwnedProcesses,
}) {
  const errors = [];
  const attempt = async (action, message) => {
    try {
      await action();
    } catch (error) {
      errors.push(
        message === undefined ? error : new Error(message, { cause: error }),
      );
    }
  };
  if (
    child?.pid !== undefined &&
    identities.length === 0 &&
    (child.exitCode !== null || child.signalCode !== null)
  ) {
    errors.push(
      new Error("Native owned-process cleanup could not be verified."),
    );
  }
  await attempt(settleObservations);
  await attempt(() => driver?.settleRequests?.());
  const capture = async () => {
    if (
      child?.pid !== undefined &&
      child.exitCode === null &&
      child.signalCode === null
    ) {
      identities = await captureCurrentChildProcesses(child, identities);
    }
  };
  await attempt(capture, "Native cleanup pre-DELETE capture failed.");
  await attempt(() => driver?.deleteSession());
  await attempt(capture, "Native cleanup post-DELETE capture failed.");
  await attempt(async () => {
    if (identities.length > 0) await terminate(identities);
  }, "Native cleanup tree termination failed.");
  await attempt(async () => {
    if (child !== undefined) await stopChild(child);
  }, "Native cleanup root stop failed.");
  // Uncertain process ownership retains recovery material rather than deleting
  // a profile that may still be in use.
  if (errors.length === 0) {
    try {
      await rm(temporaryDirectory, {
        force: true,
        maxRetries: 5,
        recursive: true,
        retryDelay: 200,
      });
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length > 0)
    throw new AggregateError(errors, "Native smoke cleanup failed.");
}

// Retain partial ownership from spawn through restart, even when setup fails.
export function createNativeSession({
  desktopRoot,
  executablePath,
  STARTUP_TIMEOUT_MS,
  delay,
  waitForCondition,
  setStage,
  temporaryDirectory,
  settleObservations,
}) {
  let child;
  let driver;
  let identities = [];

  async function waitForDriver(endpoint, spawnState, operationSignal) {
    const deadline = Date.now() + STARTUP_TIMEOUT_MS;
    const readinessClient = new WebDriverClient(endpoint, {
      requestTimeoutMs: 500,
      signal: operationSignal,
    });

    while (Date.now() < deadline) {
      if (spawnState.failed || child.exitCode !== null) {
        throw new Error("Tauri WebDriver exited before startup.");
      }

      if (await readinessClient.isReady()) {
        return;
      }

      await delay(100);
    }

    throw new Error("Tauri WebDriver did not become ready.");
  }

  async function mountSession(profileDirectory, restarting) {
    await driver.createSession(executablePath, profileDirectory);
    await Promise.all([
      driver.executeCdp("Log.enable"),
      driver.executeCdp("Runtime.enable"),
      driver.executeCdp("Network.enable"),
    ]);

    if (restarting) await driver.setWindowRect(320, 640);
    else setStage("application mount");
    await waitForCondition(
      driver,
      `const root = document.querySelector("#root");
       const main = document.querySelector("main");
       return root?.childElementCount > 0 &&
         main !== null &&
         main.getClientRects().length > 0;`,
    );
  }

  async function start(profileDirectory, operationSignal, runSupervisor) {
    const driverPort = await reserveLoopbackPort();
    const nativeDriverPort = await reserveLoopbackPort();
    const endpoint = `http://127.0.0.1:${driverPort}`;
    const tauriDriverPath = await resolveExecutablePath(
      process.env.VOXLEAF_TAURI_DRIVER_PATH ?? "tauri-driver.exe",
      desktopRoot,
    );
    const edgeDriverPath = await resolveExecutablePath(
      process.env.VOXLEAF_EDGE_DRIVER_PATH ?? "msedgedriver.exe",
      desktopRoot,
    );
    operationSignal.throwIfAborted();
    child = spawn(
      tauriDriverPath,
      [
        "--port",
        String(driverPort),
        "--native-port",
        String(nativeDriverPort),
        "--native-driver",
        edgeDriverPath,
      ],
      {
        cwd: desktopRoot,
        env: process.env,
        stdio: "ignore",
        windowsHide: true,
      },
    );
    const spawnState = { failed: false };
    child.once("error", () => {
      spawnState.failed = true;
    });
    driver = new WebDriverClient(endpoint, {
      requestTimeoutMs: STARTUP_TIMEOUT_MS,
      signal: operationSignal,
    });
    setStage("WebDriver process ownership capture");

    if (child.pid !== undefined)
      identities = await captureCurrentChildProcesses(child);
    if (runSupervisor) {
      setStage("native TTS supervisor host matrix");
      await exerciseNativeTtsSupervisorHost(executablePath, operationSignal);
    }
    setStage("WebDriver startup");
    await waitForDriver(endpoint, spawnState, operationSignal);
    setStage("native WebView session creation");
    await mountSession(profileDirectory, false);
    const rootMounted = await driver.execute(
      `return document.querySelector("#root")?.childElementCount > 0;`,
    );
    assert(
      (await driver.findElements(".application-bar-actions button")).length ===
        0,
      "Native Settings were available without an open publication.",
    );
    return { driver, rootProcessId: child.pid, rootMounted };
  }

  async function restart(profileDirectory, operationSignal) {
    identities = await captureCurrentChildProcesses(child, identities);
    const application = identities.find(
      (identity) =>
        path.normalize(identity.executable).toLowerCase() ===
        path.normalize(executablePath).toLowerCase(),
    );
    assert(
      application !== undefined,
      "Native owned-process cleanup could not be verified.",
    );
    // The bridge and its console host remain alive across sessions. Wait
    // only for the captured application subtree, retaining every identity
    // for final cleanup before DELETE can orphan any browser children.
    const retiredProcesses = await captureOwnedProcessTree(application.pid);
    assert(
      retiredProcesses.some(
        (identity) =>
          identity.pid === application.pid &&
          identity.created === application.created &&
          identity.executable === application.executable,
      ),
      "Native owned-process cleanup could not be verified.",
    );
    for (const identity of retiredProcesses) {
      const previous = identities.find((known) => known.pid === identity.pid);
      assert(
        previous === undefined ||
          (previous.created === identity.created &&
            previous.executable === identity.executable),
        "Native owned-process cleanup could not be verified.",
      );
      if (previous === undefined) {
        identities.push({
          ...identity,
          depth: identity.depth + application.depth,
        });
      }
    }
    setStage("native restart process exit");
    await closeNativeSessionForRestart(driver, retiredProcesses);
    operationSignal.throwIfAborted();

    setStage("native restart session creation");
    await mountSession(profileDirectory, true);
  }

  function cleanup() {
    return cleanupSession({
      driver,
      child,
      temporaryDirectory,
      identities,
      settleObservations,
    });
  }

  return { start, restart, cleanup };
}
