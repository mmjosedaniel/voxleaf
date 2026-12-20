import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { execFile, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import console from "node:console";
import { access, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import process from "node:process";
import test from "node:test";
import { fileURLToPath, URL } from "node:url";
import { runInNewContext } from "node:vm";
import { JSDOM } from "jsdom";

import {
  installNarrationLifecycleScript,
  installSynchronizationScript,
  captureHighlightMarkerScript,
  hasFreshSeekTransitionScript,
  stopSynchronizationScript,
} from "./native-smoke/tts-instrumentation.mjs";

import {
  externalResourceCountScript,
  createNativeResourceObservation,
  inspectOwnedProcesses,
  captureOwnedProcessTree,
  terminateOwnedProcesses,
  waitForOwnedProcessesToExit,
} from "./native-smoke/resource-observation.mjs";
import { cleanupSession } from "./native-smoke/session.mjs";
import {
  settleObservations,
  captureCurrentChildProcesses,
  nativeOperationTimeout,
  resolveNativeSmokeCommand,
  runNativeOperation,
  nativeSmokeFailureCodes,
  closeNativeSessionForRestart,
} from "./native-startup-smoke.mjs";
import { createNativeReaderScenarios } from "./native-smoke/reader-scenarios.mjs";
import {
  createNativeTtsScenarios,
  matchingNarrationElapsedMs,
} from "./native-smoke/tts-scenarios.mjs";
import {
  WebDriverClient,
  WebDriverClientError,
} from "./native-webdriver-client.mjs";

test("NOV17 measurement accepts the completed edge for the observed operation only", () => {
  assert.equal(matchingNarrationElapsedMs(1, 1, 32), 32);
  assert.equal(matchingNarrationElapsedMs(1, 2, 1), null);
  assert.equal(matchingNarrationElapsedMs(2, 1, 32), null);
  assert.equal(matchingNarrationElapsedMs(0, 0, 0), null);
  assert.equal(matchingNarrationElapsedMs(4, 4, null), null);
  assert.equal(matchingNarrationElapsedMs(4, 4, -1), null);
});

test("NOV17 delayed observation preserves the first refill and rejects replacement", async () => {
  const cases = [
    [
      {
        playbackIndex: 7,
        activeRefillIndex: 2,
        completedRefillIndex: 1,
        completedRefillMs: 32,
      },
      32,
    ],
    [
      {
        playbackIndex: 7,
        activeRefillIndex: 3,
        completedRefillIndex: 2,
        completedRefillMs: 10,
      },
      null,
    ],
    [
      {
        playbackIndex: 8,
        activeRefillIndex: 2,
        completedRefillIndex: 1,
        completedRefillMs: 10,
      },
      null,
    ],
  ];
  for (const [next, elapsed] of cases) {
    let now = 5_000;
    const subject = createNativeTtsScenarios({
      STARTUP_TIMEOUT_MS: 100,
      now: () => now,
      delay: async () => {
        now += 122;
      },
    });
    const driver = {
      execute: async (script) => {
        assert.match(script, /data-narration-completed-refill-index/);
        return next;
      },
    };
    assert.equal(
      await subject.observeAdaptiveRefill(driver, {
        playbackIndex: 7,
        phase: "buffering",
        activeRefillIndex: 1,
        completedRefillIndex: 0,
        completedRefillMs: null,
      }),
      elapsed,
    );
  }
});

test("PSC-CI restart waits for captured process exit after deleting the session", async () => {
  const events = [];
  let releaseExit;
  const exited = new Promise((resolve) => {
    releaseExit = resolve;
  });
  const processes = [{ pid: 123, created: "exact", executable: "synthetic" }];
  const pending = closeNativeSessionForRestart(
    { deleteSession: async () => events.push("delete") },
    processes,
    async (received) => {
      assert.equal(received, processes);
      events.push("wait-exit");
      await exited;
    },
  ).then(() => events.push("restart-ready"));
  try {
    await new Promise((resolve) => globalThis.setImmediate(resolve));
    assert.deepEqual(events, ["delete", "wait-exit"]);
  } finally {
    releaseExit();
    await pending;
  }
  assert.deepEqual(events, ["delete", "wait-exit", "restart-ready"]);
});

test("PSC-CI restart propagates an unverified exit without admitting a new session", async () => {
  const failure = new Error("Native restart processes did not exit.");
  await assert.rejects(
    closeNativeSessionForRestart(
      { deleteSession: async () => undefined },
      [],
      async () => {
        throw failure;
      },
    ),
    (error) => error === failure,
  );
});

test(
  "PSC-CI restart process wait checks identity, has one deadline and never kills",
  {
    skip: process.platform !== "win32",
  },
  async () => {
    const child = spawn(
      process.execPath,
      ["-e", "setInterval(() => {}, 1000)"],
      {
        stdio: "ignore",
        windowsHide: true,
      },
    );
    const exited = once(child, "exit");
    let timer;
    try {
      await once(child, "spawn");
      const records = await captureOwnedProcessTree(child.pid);
      await assert.rejects(
        waitForOwnedProcessesToExit(records, 25),
        /did not exit/u,
      );
      assert.equal(child.exitCode, null);
      await waitForOwnedProcessesToExit(
        records.map((record) => ({
          ...record,
          created: "0",
        })),
        25,
      );
      assert.equal(child.exitCode, null);
      timer = globalThis.setTimeout(() => child.kill(), 1000);
      await waitForOwnedProcessesToExit(records);
      await exited;
      await waitForOwnedProcessesToExit(records);
    } finally {
      globalThis.clearTimeout(timer);
      if (child.exitCode === null && child.signalCode === null) child.kill();
      await exited;
    }
  },
);

test("PSC-CI preserves fixed startup and cleanup codes without exposing error text", () => {
  const failure = new AggregateError(
    [
      new Error("Tauri WebDriver exited before startup."),
      new AggregateError(
        [new Error("Native owned-process cleanup could not be verified.")],
        "Native smoke cleanup failed.",
      ),
      new Error("private path and publication text"),
    ],
    "Native smoke cleanup failed.",
  );
  assert.deepEqual(nativeSmokeFailureCodes(failure), [
    "native-cleanup-failed",
    "tauri-driver-exited",
    "unexpected-error",
    "native-process-ownership-unverified",
  ]);
});

test("PSC-CI bounds nested failure diagnostics and tolerates cyclic causes", () => {
  const failure = new Error("private path and publication text");
  failure.cause = failure;
  assert.deepEqual(nativeSmokeFailureCodes(failure), ["unexpected-error"]);
  const aggregate = new AggregateError(
    [
      ...Array.from({ length: 15 }, () => failure),
      new Error("Tauri WebDriver exited before startup."),
    ],
    "Native smoke cleanup failed.",
  );
  assert.deepEqual(nativeSmokeFailureCodes(aggregate), [
    "native-cleanup-failed",
    "unexpected-error",
  ]);
});

test("SAF-13 process inspection distinguishes timeout and invalid output without leaking data", async () => {
  for (const [error, code] of [
    [{ killed: true, signal: "SIGTERM" }, "native-process-query-timeout"],
    [null, "native-process-output-invalid"],
  ]) {
    const failure = await inspectOwnedProcesses(
      "synthetic",
      (_file, _args, _options, done) =>
        done(error, "private path and publication text"),
    ).catch((cause) => cause);
    assert.deepEqual(nativeSmokeFailureCodes(failure), [
      "native-process-ownership-unverified",
      code,
    ]);
  }
});

test(
  "SAF-13 termination continues after failure and skips a reused PID",
  {
    skip: process.platform !== "win32",
  },
  async () => {
    const setup = [
      "$visited=[Collections.Generic.List[int]]::new()",
      "function Get-Process { param([int]$Id, $ErrorAction); $process=[pscustomobject]@{Id=$Id; HasExited=$false; Handle=1; StartTime=[DateTime]::new(100,[DateTimeKind]::Utc); Path='synthetic.exe'}; Add-Member -InputObject $process -MemberType ScriptMethod -Name Dispose -Value {}; Add-Member -InputObject $process -MemberType ScriptMethod -Name Kill -Value {$visited.Add($this.Id); if($this.Id -eq 103){throw 'private error'}}; Add-Member -InputObject $process -MemberType ScriptMethod -Name WaitForExit -Value {$true} -PassThru }",
    ].join("; ");
    const records = [
      { pid: 101, created: "100", executable: "synthetic.exe", depth: 0 },
      { pid: 102, created: "90", executable: "synthetic.exe", depth: 1 },
      { pid: 103, created: "100", executable: "synthetic.exe", depth: 2 },
    ];
    const failure = await terminateOwnedProcesses(records, (script) =>
      inspectOwnedProcesses(
        `${setup}; ${script}; if(($visited -join ',') -ne '103,101'){throw 'incorrect owners attempted'}`,
      ),
    ).catch((cause) => cause);
    assert.deepEqual(nativeSmokeFailureCodes(failure), [
      "native-process-ownership-unverified",
      "native-process-termination-failed",
    ]);
  },
);

for (const stage of ["before", "during"]) {
  test(`SAF-R1 does not adopt a root whose ChildProcess exits ${stage} inspection`, async () => {
    const child = {
      pid: 100,
      exitCode: stage === "before" ? 0 : null,
      signalCode: null,
    };
    const previous = [
      { pid: 200, created: "original", executable: "synthetic", depth: 1 },
    ];
    const original = globalThis.structuredClone(previous);
    let inspected = false;
    let resolveInspection;
    const inspection = new Promise((resolve) => {
      resolveInspection = resolve;
    });
    const pending = captureCurrentChildProcesses(child, previous, async () => {
      inspected = true;
      return await inspection;
    });
    const rejected = assert.rejects(
      pending,
      /Native owned-process cleanup could not be verified/u,
    );
    if (stage === "during") {
      assert.equal(inspected, true);
      child.exitCode = 0;
    }
    resolveInspection([
      { pid: 100, created: "reused", executable: "unrelated", depth: 0 },
    ]);
    await rejected;
    if (stage === "before") assert.equal(inspected, false);
    assert.deepEqual(previous, original);
  });
}

function inspectSyntheticProcessSnapshot(fixture) {
  return async (script) => {
    const encoded = Buffer.from(JSON.stringify(fixture), "utf16le").toString(
      "base64",
    );
    const setup = [
      `$fixture=ConvertFrom-Json -InputObject ([Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('${encoded}')))`,
      "function Get-CimInstance { foreach($item in $fixture.snapshot) { [pscustomobject]@{ProcessId=[int]$item.pid;ParentProcessId=[int]$item.parent;CreationDate=$(if($null -ne $item.created){[DateTime]::new([long]$item.created,[DateTimeKind]::Utc)}else{$null})} } }",
      "function Get-Process { param([int]$Id); $items=@($fixture.opened | Where-Object {[int]$_.pid -eq $Id}); if($items.Count -ne 1){return}; $item=$items[0]; $process=[pscustomobject]@{Handle=1;StartTime=[DateTime]::new([long]$item.created,[DateTimeKind]::Utc);Path='C:\\synthetic\\owned.exe'}; Add-Member -InputObject $process -MemberType ScriptMethod -Name Dispose -Value {} -PassThru }",
    ].join("; ");
    return await new Promise((resolve, reject) => {
      execFile(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-Command", `${setup}; ${script}`],
        { encoding: "utf8", timeout: 15_000, windowsHide: true },
        (error, stdout) => {
          if (error !== null)
            reject(
              new Error("Native owned-process cleanup could not be verified.", {
                cause: error,
              }),
            );
          else {
            try {
              resolve(JSON.parse(stdout));
            } catch (error) {
              reject(error);
            }
          }
        },
      );
    });
  };
}

for (const childTick of [3, 9]) {
  test(
    `SAF-R1 resolves overlapping CIM chronology at exact child tick ${childTick}`,
    { skip: process.platform !== "win32" },
    async () => {
      const snapshot = [
        { pid: 100, parent: 1, created: "638000000000000000" },
        { pid: 200, parent: 100, created: "638000000000000000" },
      ];
      const opened = [
        { pid: 100, created: "638000000000000007" },
        { pid: 200, created: `63800000000000000${childTick}` },
      ];
      const result = await captureOwnedProcessTree(
        100,
        [],
        inspectSyntheticProcessSnapshot({ snapshot, opened }),
      );
      assert.deepEqual(
        result.map(({ pid }) => pid).sort((a, b) => a - b),
        childTick === 3 ? [100] : [100, 200],
      );
    },
  );
}

for (const mode of [
  "stale-parent",
  "recycled-child",
  "unknown-child",
  "vanished-child",
  "duplicate-child",
]) {
  test(
    `SAF-R1 excludes ${mode} from process ownership`,
    { skip: process.platform !== "win32" },
    async () => {
      const origin = 638000000000000000n;
      const ticks = (offset) => String(origin + BigInt(offset));
      const snapshot = [
        { pid: 100, parent: 1, created: ticks(0) },
        { pid: 200, parent: 100, created: ticks(1000) },
      ];
      const opened = [
        { pid: 100, created: ticks(7) },
        { pid: 200, created: ticks(1009) },
      ];
      if (mode === "stale-parent") {
        snapshot.push({ pid: 300, parent: 100, created: ticks(-1000) });
        opened.push({ pid: 300, created: ticks(-991) });
      } else if (mode === "recycled-child") {
        snapshot.push(
          { pid: 400, parent: 100, created: ticks(2000) },
          { pid: 401, parent: 400, created: ticks(7000) },
        );
        opened.push(
          { pid: 400, created: ticks(5009) },
          { pid: 401, created: ticks(7003) },
        );
      } else if (mode === "unknown-child") {
        snapshot.push({ pid: 500, parent: 100, created: null });
        opened.push({ pid: 500, created: ticks(10009) });
      } else if (mode === "vanished-child") {
        snapshot.push({ pid: 700, parent: 100, created: ticks(2000) });
      } else {
        snapshot.push(
          { pid: 800, parent: 100, created: ticks(2000) },
          { pid: 800, parent: 100, created: ticks(5000) },
        );
        opened.push({ pid: 800, created: ticks(2009) });
      }
      const previous = [
        {
          pid: 600,
          created: ticks(3333),
          executable: "C:\\synthetic\\previous.exe",
          depth: 2,
        },
      ];
      const pending = captureOwnedProcessTree(
        100,
        previous,
        inspectSyntheticProcessSnapshot({ snapshot, opened }),
      );
      if (mode !== "stale-parent") {
        await assert.rejects(
          pending,
          /Native owned-process cleanup could not be verified/u,
        );
        return;
      }
      const result = await pending;
      assert.deepEqual(
        result.map(({ pid }) => pid).sort((left, right) => left - right),
        [100, 200, 600],
      );
      assert.deepEqual(
        result.find(({ pid }) => pid === 600),
        previous[0],
      );
      assert.equal(result.find(({ pid }) => pid === 200).created, ticks(1009));
    },
  );
}

test(
  "SAF-R1 rejects a root recycled between enumeration and handle acquisition",
  { skip: process.platform !== "win32" },
  async () => {
    const snapshot = [{ pid: 100, parent: 1, created: "638000000000000000" }];
    const opened = [{ pid: 100, created: "638000000000002009" }];
    await assert.rejects(
      captureOwnedProcessTree(
        100,
        [],
        inspectSyntheticProcessSnapshot({ snapshot, opened }),
      ),
      /Native owned-process cleanup could not be verified/u,
    );
  },
);

test("SAF-13 only accepts finite bounded operation deadlines", () => {
  assert.equal(nativeOperationTimeout([]), 1_800_000);
  for (const value of [1, 25, 1_800_000]) {
    assert.equal(
      nativeOperationTimeout([`--operation-timeout-ms=${value}`]),
      value,
    );
  }
  for (const value of ["0", "-1", "Infinity", "1800001", "abc"]) {
    assert.throws(() =>
      nativeOperationTimeout([`--operation-timeout-ms=${value}`]),
    );
  }
  assert.throws(() =>
    nativeOperationTimeout([
      "--operation-timeout-ms=1",
      "--operation-timeout-ms=2",
    ]),
  );
});

test("native smoke selects one primary mode regardless of argument order", () => {
  const modes = [
    "--reader-performance",
    "--adaptive-tts-exact-host",
    "--scrollbar-probe-only",
    "--exercise-nov23-reader",
  ];
  assert.equal(resolveNativeSmokeCommand([]).mode, "startup");
  for (const first of modes) {
    assert.equal(resolveNativeSmokeCommand([first]).mode, first);
    for (const second of modes) {
      if (first !== second)
        assert.throws(
          () => resolveNativeSmokeCommand([first, second]),
          /own mode|mutually exclusive/u,
        );
    }
  }
});

test("native smoke CLI rejects invalid commands before scratch creation or launch", () => {
  const preload = `
    import cp from "node:child_process";
    import fs from "node:fs/promises";
    import { syncBuiltinESMExports } from "node:module";
    const stop = (step) => { console.log(step); throw new Error("probe stopped"); };
    fs.mkdtemp = () => stop("scratch");
    cp.spawn = cp.execFile = () => stop("launch");
    syncBuiltinESMExports();
  `;
  const runner = fileURLToPath(
    new URL("./native-startup-smoke.mjs", import.meta.url),
  );
  function invoke(args) {
    const result = spawnSync(
      process.execPath,
      [
        "--import",
        `data:text/javascript,${encodeURIComponent(preload)}`,
        runner,
        ...args,
      ],
      { encoding: "utf8", timeout: 10_000, windowsHide: true },
    );
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    return result;
  }
  const timeout = "--operation-timeout-ms=25";
  const adaptive = "--adaptive-tts-exact-host";
  const corrections = "--exercise-reader-corrections";
  for (const [args, diagnostic] of [
    [
      ["--operation-timeout-ms=private-input"],
      "Native smoke operation deadline is invalid.",
    ],
    [[timeout, timeout], "Native smoke operation deadline is invalid."],
    [
      ["--reader-performance", adaptive],
      "Native smoke modes are mutually exclusive.",
    ],
    [
      ["--scrollbar-probe-only", adaptive],
      "Native smoke modes are mutually exclusive.",
    ],
    [
      [adaptive, "--tts-profile=retired"],
      "Unknown exact-host TTS profile or language.",
    ],
    [
      [
        adaptive,
        "--tts-profile=piper-1-4-2-onnx-cpu-es-es-davefx-medium-v1",
        "--tts-language=en",
      ],
      "Unknown exact-host TTS profile or language.",
    ],
    [[corrections], "Reader corrections require adaptive TTS mode."],
  ]) {
    const result = invoke(["--executable", process.execPath, ...args]);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr.trim(), diagnostic);
  }
  const valid = invoke([
    `--executable=${process.execPath}`,
    adaptive,
    corrections,
    "--exercise-playback-speeds",
    timeout,
  ]);
  if (process.platform === "win32")
    assert.equal(valid.stdout.trim(), "scratch");
  else assert.match(valid.stderr, /must run on Windows/u);
});

for (const mode of [
  "deadline",
  "session-creation-deadline",
  "normal",
  "cleanup-failure",
  "uncertain-ownership",
  "termination-failure",
]) {
  test(
    `SAF-13 ${mode} settles owned work and cleans a real driver/app/worker tree`,
    { skip: process.platform !== "win32" },
    async () => {
      const owned = await mkdtemp(path.join(tmpdir(), "voxleaf-saf-native-"));
      await writeFile(path.join(owned, "sentinel"), "owned scratch");
      const workerCode = "setInterval(() => {}, 1000)";
      const appCode = `const {spawn}=require('node:child_process'); const worker=spawn(process.execPath,['-e',${JSON.stringify(workerCode)}],{stdio:'ignore',windowsHide:true}); worker.once('spawn',()=>console.log('ready')); setInterval(()=>{},1000);`;
      const driverCode = `const {spawn}=require('node:child_process'); const app=spawn(process.execPath,['-e',${JSON.stringify(appCode)}],{stdio:['ignore','pipe','inherit'],windowsHide:true}); app.stdout.pipe(process.stdout); setInterval(()=>{},1000);`;
      const child = spawn(process.execPath, ["-e", driverCode], {
        stdio: ["ignore", "pipe", "inherit"],
        windowsHide: true,
      });
      const sentinel = spawn(process.execPath, ["-e", workerCode], {
        stdio: "ignore",
        windowsHide: true,
      });
      let identities = [];
      let settled = false;
      let lateWork = false;
      const primary = new Error("synthetic-operation-failure");
      const cleanupFailure = new Error("synthetic-delete-failure");
      let client;
      let sessionCreationObserved = false;
      const server =
        mode === "session-creation-deadline"
          ? createServer(() => {
              sessionCreationObserved = true;
            })
          : undefined;
      try {
        await once(sentinel, "spawn");
        await once(child.stdout, "data");
        identities = await captureOwnedProcessTree(child.pid);
        assert(identities.length >= 3);
        if (mode === "uncertain-ownership") {
          identities = identities.map((record) =>
            record.pid === child.pid
              ? { ...record, created: String(BigInt(record.created) + 10n) }
              : record,
          );
        }
        if (server !== undefined) {
          server.listen(0, "127.0.0.1");
          await once(server, "listening");
        }
        const result = await runNativeOperation({
          timeoutMs: mode === "session-creation-deadline" ? 100 : 30,
          work: async (signal) => {
            try {
              if (mode === "session-creation-deadline") {
                client = new WebDriverClient(
                  `http://127.0.0.1:${server.address().port}`,
                  { signal },
                );
                await client.createSession("synthetic.exe", owned);
                lateWork = true;
              } else if (mode === "deadline") {
                await wait(10_000, undefined, { signal });
                lateWork = true;
              } else if (
                mode === "cleanup-failure" ||
                mode === "termination-failure"
              )
                throw primary;
            } finally {
              settled = true;
            }
          },
          cleanup: async () => {
            assert.equal(settled, true);
            await cleanupSession({
              settleObservations,
              child,
              temporaryDirectory: owned,
              identities,
              terminate:
                mode === "termination-failure"
                  ? async (records) => {
                      await terminateOwnedProcesses(
                        records.filter(({ pid }) => pid !== child.pid),
                      );
                      throw cleanupFailure;
                    }
                  : terminateOwnedProcesses,
              driver: client ?? {
                async deleteSession() {
                  if (mode === "cleanup-failure") throw cleanupFailure;
                },
              },
            });
          },
        }).catch((error) => error);
        assert.equal(lateWork, false);
        assert.equal(sentinel.exitCode, null);
        assert.equal(sentinel.signalCode, null);
        for (const { pid } of identities) {
          assert.throws(() => process.kill(pid, 0), { code: "ESRCH" });
        }
        if (mode === "normal") assert.equal(result, undefined);
        else if (mode === "deadline") assert.equal(result.name, "AbortError");
        else if (mode === "session-creation-deadline") {
          assert.equal(sessionCreationObserved, true);
          assert.equal(client.hasSession, false);
          assert.equal(result.code, "webdriver-operation-cancelled");
        } else if (mode === "uncertain-ownership") {
          assert(result instanceof AggregateError);
          assert(
            result.errors.some((error) => error instanceof AggregateError),
          );
          const codes = nativeSmokeFailureCodes(result);
          assert(codes.includes("native-cleanup-pre-delete-capture"));
          assert(codes.includes("native-cleanup-post-delete-capture"));
        } else {
          assert(result instanceof AggregateError);
          assert(result.errors.includes(primary));
          assert(
            result.errors.some((error) =>
              error.errors?.some(
                (inner) =>
                  inner === cleanupFailure || inner.cause === cleanupFailure,
              ),
            ),
          );
          if (mode === "termination-failure") {
            assert(
              nativeSmokeFailureCodes(result).includes(
                "native-cleanup-tree-termination",
              ),
            );
          }
        }
        if (
          mode === "cleanup-failure" ||
          mode === "uncertain-ownership" ||
          mode === "termination-failure"
        )
          await access(owned);
        else await assert.rejects(access(owned), { code: "ENOENT" });
      } finally {
        if (server !== undefined) {
          server.closeAllConnections();
          server.close();
          await once(server, "close");
        }
        if (child.exitCode === null && child.signalCode === null) {
          const exited = once(child, "exit");
          child.kill();
          await exited;
        }
        if (sentinel.exitCode === null && sentinel.signalCode === null) {
          const exited = once(sentinel, "exit");
          sentinel.kill();
          await exited;
        }
        await rm(owned, { recursive: true, force: true });
      }
    },
  );
}

function smokeAssert(condition, message) {
  if (!condition) throw new Error(message);
}

test("language changes wait for the fieldset and committed selection", async (t) => {
  const dom = new JSDOM(
    `<div class="hardware-compatibility" data-compatibility-status="compatible" data-narration-language="en">
      <fieldset disabled>
        <input type="radio" name="narration-language" value="en" checked>
        <input type="radio" name="narration-language" value="es">
      </fieldset>
    </div>`,
    { runScripts: "outside-only", url: "https://reader.invalid/" },
  );
  t.after(() => dom.window.close());
  const { document, localStorage } = dom.window;
  const owner = document.querySelector(".hardware-compatibility");
  const fieldset = document.querySelector("fieldset");
  const clicks = [];
  fieldset.addEventListener("change", (event) => {
    const language = event.target.value;
    clicks.push(language);
    owner.dataset.narrationLanguage = language;
    localStorage.setItem(
      "voxleaf.narration.language-preference",
      JSON.stringify({ language, schemaVersion: 2 }),
    );
    fieldset.disabled = true;
  });
  const driver = { execute: (script) => new dom.window.Function(script)() };
  const subject = createNativeTtsScenarios({
    assert: smokeAssert,
    waitForCondition: async (_driver, script) => {
      if (!driver.execute(script)) {
        assert.equal(fieldset.disabled, true);
        fieldset.disabled = false;
        assert.equal(driver.execute(script), true);
      }
    },
  });
  await subject.exerciseNarrationLanguagePreference(driver, "es");
  assert.deepEqual(clicks, ["es", "en", "es"]);
});

for (const phaseAtCancel of ["loading", "warming", "ready"]) {
  test(`VF-0159 startup cancellation does not label the sampled phase as interrupted (${phaseAtCancel})`, async () => {
    let clock = 0;
    let phase = "idle";
    let native = {
      schemaVersion: 1,
      serviceInstanceId: null,
      state: "stopped",
    };
    let finishPreparation;
    const internals = {};
    Object.defineProperty(internals, "invoke", {
      value: async (command) => {
        if (command === "tts_service_lifecycle_observation")
          return { ...native };
        if (command === "start_tts_service") {
          native = {
            ...native,
            serviceInstanceId: "service:test",
            state: "unloaded",
          };
          return [
            {
              kind: "handshakeAccepted",
              serviceInstanceId: native.serviceInstanceId,
            },
          ];
        }
        if (command === "prepare_tts_service") {
          native.state = "loading";
          return new Promise((resolve) => {
            finishPreparation = resolve;
          });
        }
        if (command === "shutdown_tts_service") {
          clock += 40;
          native = { ...native, serviceInstanceId: null, state: "stopped" };
          finishPreparation([]);
          return [];
        }
        throw new Error("Unexpected native command");
      },
    });
    const context = {
      __TAURI_INTERNALS__: internals,
      AudioContext: class {},
      performance: { now: () => clock },
      document: {
        querySelector: () => ({
          textContent: "Cancel start",
          getAttribute: (name) =>
            name === "data-narration-phase" ? phase : native.state,
        }),
      },
    };
    const execute = (body) =>
      runInNewContext(`(function() { ${body} })()`, context);
    execute(installNarrationLifecycleScript);
    const driver = {
      execute,
      findElement: async (selector) => selector,
      sendKeys: async (selector) => {
        if (selector.includes('"play"')) {
          phase = "starting";
          await internals.invoke("start_tts_service");
          void internals.invoke("prepare_tts_service");
        } else {
          assert.equal(native.state, "loading");
          native.state = phaseAtCancel;
          await internals.invoke("shutdown_tts_service");
          phase = "idle";
        }
      },
    };
    const subject = createNativeTtsScenarios({
      assert: smokeAssert,
      now: () => clock,
      STARTUP_TIMEOUT_MS: 500,
      WEBDRIVER_SPACE: " ",
      waitForCondition: async (_driver, script, timeout) => {
        const deadline = clock + timeout;
        while (clock <= deadline) {
          if (await execute(script)) return;
          clock += 100;
        }
        throw new Error(`Native observation missed: ${native.state}`);
      },
    });
    const result = await subject.cancelAdaptiveStartup(driver, () => {});
    assert.equal(result.startupNativePhase, "phase-unverified");
    assert.equal(result.startupShutdownMs, 40);
    assert.equal(result.startupCancellationMs, 40);
    assert.equal(native.state, "stopped");
    assert.equal(native.serviceInstanceId, null);
  });
}

const resources = (overrides = {}) =>
  createNativeResourceObservation({
    assert: smokeAssert,
    INTERACTION_TIMEOUT_MS: 500,
    MEBIBYTE: 1_048_576,
    ...overrides,
  });
const metricsFailure = {
  message: "Native reader performance metrics were unavailable.",
};
const narrationFailure = {
  message: "Native synchronized narration proof failed.",
};

for (const fault of ["enumeration", "live-read", "exited", "none"]) {
  test(
    "MAF-02 actual PowerShell rejects incomplete RAM observation: " + fault,
    { skip: process.platform !== "win32" },
    async () => {
      const child = spawn(
        process.execPath,
        ["-e", "setInterval(()=>{},1000)"],
        {
          stdio: "ignore",
          windowsHide: true,
        },
      );
      let identities = [];
      try {
        await once(child, "spawn");
        identities = await captureOwnedProcessTree(child.pid);
        const root = identities.find((record) => record.pid === child.pid);
        assert.ok(root?.created && root.executable && root.depth === 0);
        if (fault === "exited") {
          const exited = once(child, "exit");
          child.kill();
          await exited;
        }
        const setup = [
          "$mafChild=" + child.pid + "; $mafRoot=" + process.pid,
          "$mafRows=@(CimCmdlets\\Get-CimInstance Win32_Process | Where-Object {$_.ProcessId -eq $mafRoot -or $_.ProcessId -eq $mafChild})",
          ...(fault === "exited"
            ? [
                "$mafRows+= [pscustomobject]@{ProcessId=$mafChild;ParentProcessId=$mafRoot}",
              ]
            : []),
          "function Get-CimInstance { [CmdletBinding()]param([Parameter(Position=0)][string]$ClassName,[string]$Filter); if($Filter) { CimCmdlets\\Get-CimInstance $ClassName -Filter $Filter -ErrorAction Stop; return }; " +
            (fault === "enumeration"
              ? "Write-Error 'synthetic enumeration failure';"
              : "") +
            " $mafRows }",
          "function Get-Process { [CmdletBinding()]param([int[]]$Id); foreach($mafId in $Id) { if($mafId -eq $mafChild -and '" +
            fault +
            "' -eq 'live-read') { Write-Error 'synthetic read failure' } else { Microsoft.PowerShell.Management\\Get-Process -Id $mafId -ErrorAction $ErrorActionPreference } } }",
        ].join("; ");
        const observation = resources({
          INTERACTION_TIMEOUT_MS: 15_000,
          execFile: (file, args, options, callback) =>
            execFile(
              file,
              [...args.slice(0, -1), setup + "; " + args.at(-1)],
              options,
              callback,
            ),
        });
        const pending = observation.processWorkingSetBytes(process.pid);
        if (fault === "enumeration" || fault === "live-read")
          await assert.rejects(pending, metricsFailure);
        else assert.ok((await pending) > 0);
      } finally {
        if (identities.length > 0) await terminateOwnedProcesses(identities);
        if (child.exitCode === null && child.signalCode === null) {
          const exited = once(child, "exit");
          child.kill();
          await exited;
        }
        assert.ok(child.exitCode !== null || child.signalCode !== null);
      }
    },
  );
}

test("calculation boundaries preserve nearest-rank p95 and signed DOM deltas", () => {
  const { rounded, percentile95, memoryDelta } = resources();
  assert.equal(rounded(1.236), 1.24);
  assert.equal(rounded(-1.236), -1.24);
  const values = Array.from({ length: 20 }, (_, index) => 20 - index);
  assert.equal(percentile95(values), 19);
  assert.equal(values[0], 20);
  assert.equal(percentile95([0]), 0);
  for (const invalid of [null, [], [-1], [NaN], [Infinity]]) {
    assert.throws(() => percentile95(invalid), narrationFailure);
  }
  const delta = memoryDelta(
    { domNodes: 10, jsHeapBytes: 20, workingSetBytes: 30 },
    { domNodes: 5, jsHeapBytes: 10, workingSetBytes: 31 },
  );
  assert.deepEqual(delta, { domNodes: -5, jsHeapBytes: 0, workingSetBytes: 1 });
  assert.ok(Object.isFrozen(delta));
});

test("audio-file observation traverses directories, ignores links, and preserves read failures", async () => {
  const entry = (name, kind) => ({
    name,
    isDirectory: () => kind === "directory",
    isFile: () => kind === "file",
  });
  const subject = resources({
    readdir: async (directory, options) => {
      assert.deepEqual(options, { withFileTypes: true });
      if (directory === "root")
        return [
          entry("nested", "directory"),
          entry("one.WAV", "file"),
          entry("book.epub", "file"),
          entry("link.mp3", "link"),
        ];
      return [entry("two.pcm", "file"), entry("three.ogg", "file")];
    },
  });
  assert.equal(await subject.generatedAudioFileCount("root"), 3);
  assert.equal(
    await resources({
      readdir: async () => {
        throw Object.assign(new Error(), { code: "ENOENT" });
      },
    }).generatedAudioFileCount("absent"),
    0,
  );
  const denied = Object.assign(new Error("private path"), { code: "EACCES" });
  await assert.rejects(
    resources({
      readdir: async () => {
        throw denied;
      },
    }).generatedAudioFileCount("root"),
    (error) => error === denied,
  );
});

test("URL and performance-log observations retain exact local classification", () => {
  const { isLocalApplicationUrl, inspectPerformanceLogs } = resources();
  const log = (message) => ({ message: JSON.stringify({ message }) });
  function checkUrl(url, local) {
    assert.equal(isLocalApplicationUrl(url), local);
    const count = runInNewContext(
      `(function() { ${externalResourceCountScript} })()`,
      {
        URL,
        performance: {
          getEntriesByType(type) {
            assert.equal(type, "resource");
            return [{ name: url }];
          },
        },
      },
    );
    assert.equal(count, local ? 0 : 1);
    const network = inspectPerformanceLogs([
      log({
        method: "Network.requestWillBeSent",
        params: { request: { url } },
      }),
    ]);
    assert.equal(network.externalRequestCount, count);
  }
  for (const url of [
    "tauri://localhost",
    "ipc://localhost",
    "data:text/plain,synthetic",
    "blob:https://external.invalid/id",
    "http://tauri.localhost/path",
    "https://ipc.localhost/path",
  ])
    checkUrl(url, true);
  for (const url of [
    undefined,
    "relative",
    "http://[",
    "https://example.invalid",
    "http://127.0.0.1",
    "http://tauri.localhost.example.invalid",
  ])
    checkUrl(url, false);
  assert.deepEqual(
    inspectPerformanceLogs([
      log({
        method: "Network.requestWillBeSent",
        params: { request: { url: "tauri://localhost" } },
      }),
      log({
        method: "Network.requestWillBeSent",
        params: { request: { url: "https://external.invalid" } },
      }),
      log({ method: "Network.requestWillBeSent" }),
      log({ method: "Runtime.exceptionThrown" }),
      log({ method: "Log.entryAdded", params: { entry: { level: "error" } } }),
      log({
        method: "Log.entryAdded",
        params: { entry: { level: "warning" } },
      }),
      log({ method: "unknown" }),
    ]),
    { externalRequestCount: 2, runtimeErrorCount: 2 },
  );
  for (const invalid of [null, {}, { message: 1 }, { message: "{" }])
    assert.throws(() => inspectPerformanceLogs([invalid]), {
      message: "Native driver logs were invalid.",
    });
  assert.deepEqual(inspectPerformanceLogs([{ message: "null" }]), {
    externalRequestCount: 0,
    runtimeErrorCount: 0,
  });
});

function controlledSampler() {
  const pending = [];
  const events = [];
  let tick;
  const timer = { unref: () => events.push("unref") };
  const subject = resources({
    execFile: (file, _args, _options, callback) =>
      pending.push({ file, callback }),
    setInterval: (callback, interval) => {
      assert.equal(interval, 5_000);
      tick = callback;
      return timer;
    },
    clearInterval: (value) => {
      assert.equal(value, timer);
      events.push("clear");
    },
  });
  const complete = (index, error = null) => {
    const { file, callback } = pending[index];
    assert.equal(file, "powershell.exe");
    callback(error, "4096");
  };
  return { subject, pending, events, complete, tick: () => tick() };
}

test("sampler starts immediately, unreferences its timer, and drains timed samples on stop", async () => {
  const f = controlledSampler();
  const sampler = f.subject.startAdaptiveResourceSampler(1);
  assert.equal(f.pending.length, 1);
  assert.deepEqual(f.events, ["unref"]);
  f.tick();
  assert.equal(f.pending.length, 2);
  let settled = false;
  const stopping = sampler.stop().then((samples) => {
    settled = true;
    return samples;
  });
  assert.deepEqual(f.events, ["unref", "clear"]);
  f.complete(0);
  await Promise.resolve();
  assert.equal(settled, false);
  f.complete(1);
  const samples = await stopping;
  assert.equal(samples.length, 2);
  assert.equal(samples[0].workingSetBytes, 4096);
  assert.equal(samples[1].workingSetBytes, 4096);
  assert.ok(Object.isFrozen(samples) && samples.every(Object.isFrozen));
});

test("sampler retains immediate or stop-time failure despite another successful sample", async () => {
  for (const failureIndex of [0, 1]) {
    const f = controlledSampler();
    const sampler = f.subject.startAdaptiveResourceSampler(1);
    f.tick();
    const stopping = sampler.stop();
    const rejected = assert.rejects(stopping, metricsFailure);
    for (let index = 0; index < 2; index += 1)
      f.complete(
        index,
        index === failureIndex ? new Error("private hardware detail") : null,
      );
    await rejected;
    assert.deepEqual(f.events, ["unref", "clear"]);
  }
});

test("cleanup admits exact resource bounds and polls at 250 ms before reporting fixed failures", async () => {
  for (const [workingSet, expectedCode] of [
    [100 + 512 * 1_048_576, undefined],
    [101 + 512 * 1_048_576, "native-invariant-cleanup-working-set-released"],
  ]) {
    let clock = 0;
    const waits = [];
    const subject = resources({
      now: () => clock,
      delay: async (ms) => {
        waits.push(ms);
        clock += ms;
      },
      execFile: (file, _args, _options, callback) =>
        callback(null, String(workingSet)),
    });
    const result = subject.waitForAdaptiveResourceCleanup(1, 100);
    if (expectedCode === undefined) {
      assert.equal((await result).releaseMs, 0);
      assert.deepEqual(waits, []);
    } else {
      await assert.rejects(result, (error) => error.code === expectedCode);
      assert.deepEqual(waits, [250, 250]);
    }
  }
});

test("TTS startup polling preserves its interval, timeout, and early failure", async (t) => {
  t.mock.method(console, "error", () => undefined);
  for (const mode of ["playing", "timeout", "failed"]) {
    let clock = 0;
    let calls = 0;
    const waits = [];
    const subject = createNativeTtsScenarios({
      assert: smokeAssert,
      now: () => clock,
      delay: async (ms) => {
        waits.push(ms);
        clock += ms;
      },
    });
    const driver = {
      execute: async () => ({
        failure: "none",
        playIntent: "playing",
        phase:
          mode === "failed"
            ? "failed"
            : mode === "playing" && calls++ > 0
              ? "playing"
              : "preparing",
      }),
    };
    const pending = subject.waitForAdaptivePlaying(driver, 500);
    if (mode === "playing") assert.equal((await pending).phase, "playing");
    else await assert.rejects(pending, narrationFailure);
    assert.deepEqual(
      waits,
      mode === "playing" ? [250] : mode === "failed" ? [] : [250, 250],
    );
  }
});

test("VF-0165 stable playback uses only the newly settled chapter run", async () => {
  for (const [samples, expected] of [
    [[{}, { playbackMs: 60_000 }, { playbackMs: 115_000 }], "stable"],
    [[{}, { playbackMs: 60_000, completedRefillIndex: 1 }], "depleted"],
    [[{}, { playbackMs: 60_000, phase: "complete" }], "range-complete"],
    [[{}, { playbackMs: 115_000, playbackIndex: 3 }], "replacement"],
  ]) {
    let clock = 0;
    const subject = createNativeTtsScenarios({
      assert: smokeAssert,
      STARTUP_TIMEOUT_MS: 1_000,
      now: () => clock,
      delay: async (ms) => {
        clock += ms;
      },
    });
    const driver = {
      execute: async () => {
        assert.ok(samples.length > 0);
        return {
          phase: "playing",
          playIntent: "playing",
          navigationSettling: "false",
          playbackIndex: 2,
          playbackMs: 55_000,
          underruns: 0,
          ...samples.shift(),
        };
      },
    };
    const observation = subject.observeAdaptiveDepletionOrStablePlayback(
      driver,
      1,
    );
    if (expected === "replacement") {
      await assert.rejects(observation, narrationFailure);
    } else {
      const outcome = await observation;
      assert.equal(outcome.kind, expected);
      if (expected === "stable") assert.equal(outcome.playbackDeltaMs, 60_000);
    }
    assert.equal(samples.length, 0);
  }
});

test("VF-0169 speed timing distinguishes output delays from unchanged sentence pauses", async (t) => {
  t.mock.method(console, "error", () => undefined);
  for (const mode of [
    "first-slow",
    "recurring-slow",
    "stale",
    "missing",
    "prompt",
  ]) {
    let selected = 100;
    let active = 100;
    let intentionalWaitMs = 0;
    let transition;
    let sequence = 0;
    const subject = createNativeTtsScenarios({
      assert: smokeAssert,
      STARTUP_TIMEOUT_MS: 1_000,
      percentile95: (values) => Math.max(...values),
      waitForCondition: async (_driver, probe) => {
        if (!probe.includes("data-narration-pending-rate-percent")) return;
        active = selected;
        intentionalWaitMs += 300;
        sequence += 1;
        const handoffMs =
          mode === "recurring-slow" && sequence === 2 ? 251 : 25;
        const preparationMs =
          sequence === 1 ? (mode === "first-slow" ? 1_050 : 200) : 0;
        transition =
          mode === "missing"
            ? undefined
            : {
                sequence: mode === "stale" ? 1 : sequence,
                ratePercent: active,
                preparationMs,
                handoffMs,
                activationMs: preparationMs + handoffMs,
              };
      },
    });
    const driver = {
      execute: async (script) => {
        const match = /speed\.value = (\d+);/.exec(script);
        if (match !== null) {
          selected = Number(match[1]);
          return true;
        }
        return {
          acceptedUnits: 30,
          activeRatePercent: String(active),
          disabled: false,
          failure: "none",
          intentionalWaitMs,
          options: [100, 95, 90, 85, 80, 75],
          pendingRatePercent: active === selected ? "none" : String(selected),
          phase: "playing",
          playbackIndex: 9,
          playbackMs: intentionalWaitMs * 20,
          selectedRatePercent: selected,
          value: selected,
          transition,
        };
      },
    };
    const result = subject.exerciseAdaptivePlaybackSpeedMatrix(
      driver,
      () => undefined,
    );
    if (mode === "prompt") {
      const report = await result;
      assert.equal(report.firstActivationWaitMs, 225);
      assert.equal(report.recurringHandoffOverheadP95Ms, 25);
    } else {
      await assert.rejects(result, narrationFailure);
    }
  }
});

test("leaf polling contains only classified timeouts", async () => {
  const selector = '.paragraph-leaf[data-leaf-anchor="3"]';
  for (const code of [
    "webdriver-condition-timeout",
    "webdriver-request-failed",
  ]) {
    const error = new WebDriverClientError(code);
    const subject = createNativeTtsScenarios({
      waitForCondition: async (_driver, _script, timeout) => {
        assert.ok(_script.includes(JSON.stringify(selector)));
        assert.equal(timeout, 5_000);
        throw error;
      },
    });
    const result = subject.paragraphLeafActivationDelivered({}, selector);
    if (code === "webdriver-condition-timeout")
      assert.equal(await result, false);
    else await assert.rejects(result, (failure) => failure === error);
  }
});

test("highlight identity distinguishes containers and detects replay after DOM replacement", async () => {
  const dom = new JSDOM(
    '<div data-reader-scroll-owner="true"><article class="semantic-document"><p>Alpha <em>Beta</em> Gamma</p></article></div><div class="product-narration"></div>',
    { runScripts: "outside-only" },
  );
  const { window } = dom;
  let frame;
  window.CSS = { highlights: new Map() };
  window.Highlight = Set;
  window.requestAnimationFrame = (callback) => {
    frame = callback;
    return 1;
  };
  window.cancelAnimationFrame = () => {};
  window.Range.prototype.getBoundingClientRect = () => ({
    top: 30,
    bottom: 40,
  });
  window.document.querySelector(
    "[data-reader-scroll-owner]",
  ).getBoundingClientRect = () => ({ top: 0, bottom: 200, height: 200 });
  try {
    window.eval(`(function() { ${installSynchronizationScript} })()`);
    const state = window.__voxleafAdaptiveSynchronizationInstrumentation;
    const paragraph = window.document.querySelector("p");
    const observe = (start, end) => {
      const range = window.document.createRange();
      range.setStart(start, 1);
      range.setEnd(end, 1);
      assert.equal(range.collapsed, false);
      window.CSS.highlights.set("voxleaf-narration-active", new Set([range]));
      frame();
      return state.currentKey;
    };
    const first = observe(
      paragraph.firstChild,
      paragraph.querySelector("em").firstChild,
    );
    assert.equal(
      observe(paragraph.firstChild, paragraph.querySelector("em").firstChild),
      first,
    );
    state.forbiddenKeys.set(first, false);
    const extended = observe(paragraph.firstChild, paragraph.lastChild);
    assert.notEqual(
      extended,
      first,
      "end containers must distinguish passages",
    );
    const next = observe(
      paragraph.querySelector("em").firstChild,
      paragraph.lastChild,
    );
    assert.notEqual(
      next,
      extended,
      "start containers must distinguish passages",
    );
    assert.notEqual(
      next,
      first,
      "equal node offsets must not alias distinct passages",
    );
    assert.equal(state.forbiddenKeys.get(first), true);
    assert.equal(state.stalePlaybackObserved, false);
    paragraph.innerHTML = "Alpha <em>Beta</em> Gamma";
    assert.equal(
      observe(paragraph.firstChild, paragraph.querySelector("em").firstChild),
      first,
      "recreating nodes must not disguise replay of the same passage",
    );
    assert.equal(state.stalePlaybackObserved, true);
    assert.equal(state.rangeValid, true);
    const marker = window.eval(
      `(function() { ${captureHighlightMarkerScript} })()`,
    );
    assert.equal(marker.currentKey, first);
    assert.equal(marker.transitionCount, state.transitionCount);
    assert.equal(state.passagePredecessorEnd.collapsed, true);
    state.stop();
  } finally {
    window.close();
  }
});

test("seek observation catches coalesced transitions, resets queued history, and stops", async () => {
  let current = "false";
  let clock = 0;
  const observers = [];
  const owner = { getAttribute: () => current };
  class FakeMutationObserver {
    constructor(callback) {
      this.callback = callback;
      observers.push(this);
    }
    records = [];
    disconnected = false;
    observe(target, options) {
      assert.equal(target, owner);
      assert.deepEqual(Array.from(options.attributeFilter), [
        "data-narration-navigation-settling",
      ]);
      assert.equal(options.attributeOldValue, true);
    }
    takeRecords() {
      const records = this.records;
      this.records = [];
      return records;
    }
    disconnect() {
      this.disconnected = true;
    }
  }
  const context = {
    CSS: { highlights: new Map() },
    Highlight: class {},
    MutationObserver: FakeMutationObserver,
    document: { querySelector: () => owner },
    performance: { now: () => clock },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => undefined,
  };
  const execute = (body) =>
    runInNewContext(`(function() { ${body} })()`, context);
  assert.equal(execute(installSynchronizationScript), true);
  const state = context.__voxleafAdaptiveSynchronizationInstrumentation;
  const observer = observers[0];
  Object.assign(state, { currentKey: "synthetic", currentDocumentId: 1 });
  observer.records = [{ oldValue: "true" }];
  execute(captureHighlightMarkerScript);
  assert.equal(observer.records.length, 0);
  assert.equal(state.seekDiagnostic.sawTrue, false);
  clock = 7;
  observer.callback([{ oldValue: "false" }, { oldValue: "true" }]);
  assert.equal(state.seekDiagnostic.current, false);
  assert.equal(state.seekDiagnostic.sawTrue, true);
  assert.equal(state.seekDiagnostic.firstTrueElapsedMs, 7);
  assert.equal(state.seekDiagnostic.mutationCount, 2);
  execute(captureHighlightMarkerScript);
  observer.callback([{ oldValue: "false" }]);
  assert.equal(state.seekDiagnostic.sawTrue, false);
  assert.equal(state.seekDiagnostic.firstTrueElapsedMs, null);
  current = "true";
  observer.callback([{ oldValue: "false" }]);
  assert.equal(state.seekDiagnostic.sawTrue, true);
  observer.callback(
    Array.from({ length: 1_100 }, () => ({ oldValue: "false" })),
  );
  assert.equal(state.seekDiagnostic.mutationCount, 1024);
  assert.equal(execute(stopSynchronizationScript), true);
  assert.equal(
    context.__voxleafAdaptiveSynchronizationInstrumentation,
    undefined,
  );
  assert.equal(observer.disconnected, true);
  const stopped = { ...state.seekDiagnostic };
  current = "false";
  observer.callback([{ oldValue: "true" }]);
  assert.deepEqual({ ...state.seekDiagnostic }, stopped);
});

test("next-seek settling requires a fresh transition and retains a coalesced one", async (t) => {
  for (const [mode, expected] of [
    ["coalesced-post-action", true],
    ["no-transition", false],
    ["queued-pre-arm", false],
    ["previous-seek", false],
    ["true-before-arm", false],
    ["stopped-after-transition", false],
  ]) {
    await t.test(mode, () => {
      let current = mode === "true-before-arm" ? "true" : "false";
      const observers = [];
      const owner = { getAttribute: () => current };
      class FakeMutationObserver {
        constructor(callback) {
          this.callback = callback;
          observers.push(this);
        }
        records = [];
        observe(target) {
          assert.equal(target, owner);
        }
        takeRecords() {
          const records = this.records;
          this.records = [];
          return records;
        }
        disconnect() {}
      }
      const context = {
        CSS: { highlights: new Map() },
        Highlight: class {},
        MutationObserver: FakeMutationObserver,
        document: { querySelector: () => owner },
        performance: { now: () => 0 },
        requestAnimationFrame: () => 1,
        cancelAnimationFrame: () => undefined,
      };
      const execute = (body) =>
        runInNewContext(`(function() { ${body} })()`, context);
      execute(installSynchronizationScript);
      const state = context.__voxleafAdaptiveSynchronizationInstrumentation;
      Object.assign(state, { currentKey: "synthetic", currentDocumentId: 1 });
      const observer = observers[0];
      const arm = () => execute(captureHighlightMarkerScript);
      if (mode === "queued-pre-arm") observer.records = [{ oldValue: "true" }];
      if (mode === "previous-seek") {
        arm();
        current = "true";
        observer.callback([{ oldValue: "false" }]);
        current = "false";
        observer.callback([{ oldValue: "true" }]);
      }
      arm();
      if (mode === "coalesced-post-action") {
        current = "true";
        observer.records.push({ oldValue: "false" });
        current = "false";
        observer.records.push({ oldValue: "true" });
        observer.callback(observer.takeRecords());
      }
      if (mode === "stopped-after-transition") {
        current = "true";
        observer.callback([{ oldValue: "false" }]);
        state.stop();
      }
      try {
        assert.equal(execute(hasFreshSeekTransitionScript), expected);
      } finally {
        state.stop();
      }
    });
  }
});

test("reader interaction retries two classified timeouts and propagates other failures once", async (t) => {
  t.mock.method(console, "error", () => undefined);
  for (const code of [
    "webdriver-condition-timeout",
    "webdriver-request-failed",
  ]) {
    let actions = 0;
    const stages = [];
    const error = new WebDriverClientError(code);
    const subject = createNativeReaderScenarios({
      INTERACTION_TIMEOUT_MS: 15_000,
      waitForCondition: async (_driver, script, timeout) => {
        assert.equal(script, "return false;");
        assert.equal(timeout, 15_000);
        throw error;
      },
    });
    await assert.rejects(
      subject.runNativeReaderInteraction({
        action: async () => {
          actions += 1;
        },
        condition: "return false;",
        driver: {
          execute: async () => {
            throw new Error("observation unavailable");
          },
        },
        label: "synthetic",
        setStage: (stage) => stages.push(stage),
      }),
      (failure) => failure === error,
    );
    assert.equal(actions, code === "webdriver-condition-timeout" ? 2 : 1);
    assert.equal(
      stages.at(-1),
      `native reader synthetic (attempt ${actions} of 2)`,
    );
  }
});

test("restoration polling returns exact settlement or the last pending observation at its deadline", async () => {
  for (const settles of [true, false]) {
    let clock = 0;
    let calls = 0;
    const waits = [];
    const subject = createNativeReaderScenarios({
      STARTUP_TIMEOUT_MS: 200,
      now: () => clock,
      delay: async (ms) => {
        waits.push(ms);
        clock += ms;
      },
    });
    const observation = await subject.observeSavedPositionRestoration({
      execute: async () => ({
        status: settles && calls++ > 0 ? "exact" : "pending",
      }),
    });
    assert.equal(observation.status, settles ? "exact" : "pending");
    assert.deepEqual(waits, settles ? [100] : [100, 100]);
  }
});

test("NOV23 publication-link PageDown requires trusted movement on the same focused reader", async (t) => {
  for (const scenario of [
    "measured",
    "stationary",
    "untrusted",
    "focus-lost",
    "replacement",
  ]) {
    await t.test(scenario, async () => {
      const dom = new JSDOM(
        '<div class="reader-viewport"><button class="semantic-internal-link">Synthetic link</button><button>Other</button></div>',
      );
      const { document } = dom.window;
      const viewport = document.querySelector(".reader-viewport");
      const link = viewport.querySelector(".semantic-internal-link");
      const other = viewport.lastElementChild;
      viewport.scrollTop = 40;
      let onKeyDown;
      link.addEventListener = (name, listener, options) => {
        assert.equal(name, "keydown");
        assert.equal(options.once, true);
        onKeyDown = listener;
      };
      const browser = {
        document,
        __novemberReader: {},
      };
      const driver = {
        execute: async (body, args) =>
          runInNewContext(`(function() { ${body} }).apply(null, args)`, {
            ...browser,
            args,
          }),
        findElement: async (selector) => {
          assert.equal(document.querySelector(selector), link);
          return "synthetic-link";
        },
        sendKeys: async (element, key) => {
          assert.equal(element, "synthetic-link");
          assert.equal(key, "\uE00F");
          assert.equal(document.activeElement, link);
          onKeyDown({ key: "PageDown", isTrusted: scenario !== "untrusted" });
          if (scenario === "stationary") return;
          if (scenario === "replacement") {
            const replacement = viewport.cloneNode(true);
            viewport.replaceWith(replacement);
            replacement.scrollTop = 400;
            replacement.querySelector(".semantic-internal-link").focus();
            return;
          }
          viewport.scrollTop = 400;
          if (scenario === "focus-lost") other.focus();
        },
      };
      const subject = createNativeReaderScenarios({
        assert,
        delay: async (duration) => assert.equal(duration, 500),
        OBSERVATION_WINDOW_MS: 500,
        WEBDRIVER_PAGE_DOWN: "\uE00F",
      });
      try {
        if (scenario === "measured") {
          const witness =
            await subject.exerciseNovemberPublicationLinkPageDown(driver);
          assert.equal(witness.trusted, true);
          assert.equal(witness.focusRetained, true);
          assert.equal(witness.moved, true);
        } else {
          await assert.rejects(
            subject.exerciseNovemberPublicationLinkPageDown(driver),
            /Native November PageDown/,
          );
        }
      } finally {
        dom.window.close();
      }
    });
  }
});

function nativeImagePlacementFixture(t, movement, geometryAvailable = true) {
  const dom = new JSDOM(
    `<div class="semantic-reader"><div data-reader-scroll-owner="true">${Array.from(
      { length: 12 },
      (_, index) =>
        `<span class="semantic-raster-host">private-publication-text${index === 0 ? '<img src="blob:private-source">' : '<span class="semantic-raster-placeholder">private-alt</span>'}</span>`,
    ).join("")}</div></div>`,
  );
  t.after(() => dom.window.close());
  const { document } = dom.window;
  const reader = document.querySelector(".semantic-reader");
  const root = reader.querySelector('[data-reader-scroll-owner="true"]');
  const hosts = [...root.querySelectorAll(".semantic-raster-host")];
  const bounds = { top: 10, bottom: 110, left: 20, right: 220 };
  const initialScroll = 42;
  const imageGap = 3500;
  root.scrollTop = initialScroll;
  Object.defineProperties(root, {
    clientWidth: { value: 200 },
    clientHeight: { value: 100 },
  });
  const first = hosts[0].querySelector("img");
  Object.defineProperties(first, {
    complete: { value: true },
    naturalWidth: { value: 1 },
  });
  const scrolls = [];
  const conditions = [];
  const budgets = [];
  const messages = [];
  t.mock.method(console, "error", (message) => messages.push(message));
  let diagnostic = false;
  let stage;
  let clock = 0;
  let frames = 0;
  const requestAnimationFrame = (callback) => {
    frames += 1;
    clock += 1;
    if (movement === "unstable-layout") root.scrollTop += 1;
    if (movement === "initial-reflow" && frames === 1)
      root.scrollTop = initialScroll;
    callback();
  };
  const rect = (value) => {
    if (diagnostic && !geometryAvailable) {
      throw new Error("private-geometry-error");
    }
    return value;
  };
  root.getBoundingClientRect = () => rect(bounds);
  root.scrollTo = ({ top }) => {
    scrolls.push(top);
    if (movement !== "none") root.scrollTop = top;
  };
  for (const [index, host] of hosts.entries()) {
    const top = initialScroll + index * imageGap;
    host.scrollIntoView = () => {
      if (movement !== "none") root.scrollTop = top;
    };
    host.getBoundingClientRect = () =>
      rect({
        ...bounds,
        top: bounds.top + top - root.scrollTop,
        bottom: bounds.bottom + top - root.scrollTop,
      });
  }
  const driver = {
    execute: async (body) =>
      runInNewContext(`(function() { ${body} })()`, {
        document,
        requestAnimationFrame,
      }),
  };
  const failure = new WebDriverClientError("webdriver-condition-timeout");
  const subject = createNativeReaderScenarios({
    assert,
    injectNativeFile: async () => undefined,
    installNativeResourceInstrumentation: async () => undefined,
    nativeResourceInstrumentation: async () => ({ activeObjectUrls: 1 }),
    STARTUP_TIMEOUT_MS: 90_000,
    now: () => clock,
    waitForCondition: async (_driver, body, timeoutMs) => {
      conditions.push(stage);
      budgets.push(timeoutMs);
      clock += 1;
      if (conditions.length === 1) {
        reader.setAttribute("aria-busy", "true");
        assert.equal(await driver.execute(body), false);
        reader.removeAttribute("aria-busy");
        const last = hosts.at(-1);
        document.body.append(last);
        assert.equal(await driver.execute(body), false);
        root.append(last);
      }
      if (
        (movement === "rollback" ||
          (movement === "initial-reflow" && frames < 3)) &&
        root.scrollTop === initialScroll + imageGap
      ) {
        root.scrollTop = initialScroll;
      }
      if ((await driver.execute(body)) !== true) {
        diagnostic = true;
        throw failure;
      }
    },
  });
  return {
    run: () =>
      subject.exerciseNativeImageLifecycle(
        driver,
        "synthetic",
        "dismissal",
        {},
        (value) => {
          stage = value;
        },
      ),
    failure,
    conditions,
    budgets,
    messages,
    scrolls,
    bounds,
    frames: () => frames,
  };
}

test("RPI-CI image visits wait for initial reflow frames", async (t) => {
  const fixture = nativeImagePlacementFixture(t, "initial-reflow");
  await assert.rejects(fixture.run(), (error) => error === fixture.failure);
  assert.ok(fixture.frames() >= 3);
  assert.equal(fixture.conditions.at(-1), "RPI-02 native image 2 decode");
});

test("RPI-CI unstable initial layout fails before any image scroll", async (t) => {
  const fixture = nativeImagePlacementFixture(t, "unstable-layout");
  await assert.rejects(fixture.run(), (error) => error === fixture.failure);
  assert.deepEqual(fixture.scrolls, []);
  assert.equal(fixture.conditions.at(-1), "RPI-02 native image recycling");
});

for (const movement of ["none", "rollback"]) {
  test(`RPI-CI image placement precedes decode when scroll movement is ${movement}`, async (t) => {
    const fixture = nativeImagePlacementFixture(t, movement);
    await assert.rejects(fixture.run(), (error) => error === fixture.failure);
    assert.deepEqual(fixture.scrolls, [42, 3542]);
    assert.equal(fixture.conditions.at(-1), "RPI-02 native image 2 placement");
    assert.ok(!fixture.conditions.includes("RPI-02 native image 2 decode"));
    assert.equal(fixture.messages.length, 1);
    assert.doesNotMatch(fixture.messages[0], /private-/u);
    const { geometry } = JSON.parse(fixture.messages[0].split(": ")[1]);
    assert.equal(geometry.scrollTop, 42);
    assert.ok(geometry.target.top >= geometry.viewport.bottom);
  });
}

for (const geometryAvailable of [true, false]) {
  test(`RPI-CI visible image decode failure preserves the original error with geometry ${geometryAvailable ? "available" : "unavailable"}`, async (t) => {
    const fixture = nativeImagePlacementFixture(
      t,
      "visible",
      geometryAvailable,
    );
    await assert.rejects(fixture.run(), (error) => error === fixture.failure);
    assert.deepEqual(fixture.conditions.slice(-2), [
      "RPI-02 native image 2 placement",
      "RPI-02 native image 2 decode",
    ]);
    assert.deepEqual(fixture.budgets.slice(-2), [90_000, 89_999]);
    assert.equal(fixture.messages.length, 1);
    assert.doesNotMatch(fixture.messages[0], /private-/u);
    const observation = JSON.parse(fixture.messages[0].split(": ")[1]);
    if (geometryAvailable) {
      assert.equal(observation.geometry.scrollTop, 3542);
      assert.equal(observation.geometry.presentation, "loading");
      assert.deepEqual(observation.geometry.target, fixture.bounds);
      assert.deepEqual(observation.geometry.viewport, fixture.bounds);
      assert.equal(observation.resources.activeObjectUrls, 1);
    } else {
      assert.deepEqual(observation, { observation: "unavailable" });
    }
  });
}

test("fresh helper imports perform no process, filesystem, hardware, timer, or console work", async () => {
  const urls = [
    "resource-observation",
    "tts-scenarios",
    "tts-instrumentation",
    "reader-scenarios",
  ].map((name) => new URL(`./native-smoke/${name}.mjs`, import.meta.url).href);
  const script = `
    import cp from "node:child_process";
    import fs from "node:fs/promises";
    import timers from "node:timers/promises";
    import console from "node:console";
    import { syncBuiltinESMExports } from "node:module";
    const forbidden = () => { throw new Error("unexpected import work"); };
    for (const key of ["spawn", "spawnSync", "execFile"]) cp[key] = forbidden;
    for (const key of ["access", "mkdir", "mkdtemp", "open", "readdir", "rm", "writeFile"]) fs[key] = forbidden;
    timers.setTimeout = forbidden;
    globalThis.setInterval = forbidden;
    globalThis.setTimeout = forbidden;
    console.log = forbidden;
    console.error = forbidden;
    syncBuiltinESMExports();
    for (const url of ${JSON.stringify(urls)}) await import(url);
  `;
  await new Promise((resolve, reject) =>
    execFile(
      process.execPath,
      ["--input-type=module", "--eval", script],
      { timeout: 10_000 },
      (error, stdout, stderr) => {
        if (error !== null) {
          reject(error);
          return;
        }
        assert.equal(stdout, "");
        assert.equal(stderr, "");
        resolve();
      },
    ),
  );
});

for (const diagnosticFails of [false, true]) {
  test(`R7-G8 saved-rate diagnostics preserve failure and cleanup (${diagnosticFails})`, async () => {
    const failure = new Error("controlled-predicate-timeout");
    const scripts = [];
    const logged = [];
    let stage = "";
    const originalError = console.error;
    const originalLog = console.log;
    console.error = (message) => logged.push(message);
    console.log = () => {};
    try {
      const subject = createNativeTtsScenarios({
        assert: assert.ok,
        EXERCISE_READER_CORRECTIONS: true,
        injectNativeFile: async () => {},
        waitForCondition: async () => {
          if (!stage.startsWith("VF-0063 ")) throw failure;
        },
      });
      await assert.rejects(
        subject.runAdaptiveTtsExactHostMatrix(
          {
            findElement: async () => "synthetic-control",
            sendKeys: async () => {},
            execute: async (script) => {
              scripts.push(script);
              if (script.includes("const owner =")) {
                if (diagnosticFails) throw new Error("diagnostic-unavailable");
                return { availability: "checking", created: 0, closed: 0 };
              }
              return true;
            },
          },
          "synthetic.epub",
          1,
          (nextStage) => {
            stage = nextStage;
          },
        ),
        (error) => error === failure,
      );
      assert.match(scripts.at(-1), /RateCorrection\?\.restore/u);
      assert.match(scripts.at(-1), /playbackRatePercent: 100/u);
      assert.equal(logged.length, diagnosticFails ? 0 : 1);
      if (!diagnosticFails) assert.match(logged[0], /^READER_RATE_FAILURE /u);
    } finally {
      console.error = originalError;
      console.log = originalLog;
    }
  });
}
