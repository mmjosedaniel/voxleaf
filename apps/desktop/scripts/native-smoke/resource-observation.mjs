import { execFile as executeFile } from "node:child_process";
import { Buffer } from "node:buffer";
import { readdir as readDirectory } from "node:fs/promises";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { assertNativeSmokeInvariants } from "../native-smoke-invariants.mjs";

function isLocalApplicationUrl(rawUrl) {
  try {
    const url = new globalThis.URL(rawUrl);
    return (
      url.protocol === "tauri:" ||
      url.protocol === "ipc:" ||
      url.protocol === "data:" ||
      url.protocol === "blob:" ||
      url.hostname === "tauri.localhost" ||
      url.hostname === "ipc.localhost"
    );
  } catch {
    return false;
  }
}

export const externalResourceCountScript = `const isLocal = ${isLocalApplicationUrl};
return performance.getEntriesByType("resource").filter((entry) => !isLocal(entry.name)).length;`;

const OWNERSHIP_FAILURE = "Native owned-process cleanup could not be verified.";
const PROCESS_FAILURE_CODES = new Set([
  "native-process-query-timeout",
  "native-process-query-failed",
  "native-process-output-invalid",
  "native-process-identity-unavailable",
  "native-process-termination-failed",
  "native-process-exit-unverified",
]);

class NativeProcessObservationError extends Error {
  constructor(code) {
    super(OWNERSHIP_FAILURE);
    this.code = code;
  }
}

export function nativeProcessObservationFailureCode(error) {
  return error instanceof NativeProcessObservationError &&
    PROCESS_FAILURE_CODES.has(error.code)
    ? error.code
    : undefined;
}

export function inspectOwnedProcesses(script, execFile = executeFile) {
  return new Promise((resolve, reject) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", script],
      { encoding: "utf8", timeout: 15_000, windowsHide: true },
      (error, stdout) => {
        if (error !== null)
          reject(
            new NativeProcessObservationError(
              error.killed && error.signal === "SIGTERM"
                ? "native-process-query-timeout"
                : "native-process-query-failed",
            ),
          );
        else {
          try {
            resolve(JSON.parse(stdout));
          } catch {
            reject(
              new NativeProcessObservationError(
                "native-process-output-invalid",
              ),
            );
          }
        }
      },
    );
  });
}

function encodedIdentities(records) {
  return Buffer.from(JSON.stringify(records), "utf16le").toString("base64");
}

// Used only for this runner's captured child tree. Names or numeric PIDs alone
// never authorize termination; a freshly opened handle must match both fields.
export async function captureOwnedProcessTree(
  rootProcessId,
  previous = [],
  inspect = inspectOwnedProcesses,
) {
  if (!Number.isSafeInteger(rootProcessId) || rootProcessId <= 0) {
    throw new Error("Native owned-process cleanup could not be verified.");
  }
  const records = await inspect(
    [
      "$ErrorActionPreference='Stop'",
      `$known=ConvertFrom-Json -InputObject ([Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('${encodedIdentities(previous)}')))`,
      "$all=@(Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,CreationDate)",
      "$owned=[Collections.Generic.Dictionary[int,object]]::new()",
      "foreach($record in $known) { if($null -ne $record.pid) {$owned[[int]$record.pid]=$record} }",
      "$pending=[Collections.Generic.Queue[object]]::new()",
      `$roots=@($all | Where-Object {[int]$_.ProcessId -eq ${rootProcessId}}); if($roots.Count -ne 1 -or $roots[0].CreationDate -isnot [DateTime]) {throw 'root identity unavailable'}; $pending.Enqueue(@{pid=${rootProcessId};depth=0;created=$roots[0].CreationDate.ToUniversalTime().Ticks})`,
      "$visited=[Collections.Generic.HashSet[int]]::new()",
      "while($pending.Count -gt 0) {",
      "$candidate=$pending.Dequeue(); $number=[int]$candidate.pid; if(-not $visited.Add($number)) {continue}",
      "$rows=@($all | Where-Object {[int]$_.ProcessId -eq $number}); if($rows.Count -ne 1) {throw 'identity ambiguous'}",
      "$process=Get-Process -Id $number -ErrorAction SilentlyContinue; if($null -eq $process) {throw 'identity unavailable'}",
      "try {",
      "$null=$process.Handle; $createdTicks=$process.StartTime.ToUniversalTime().Ticks; $created=$createdTicks.ToString(); $executable=$process.Path",
      // CIM CreationDate has microsecond precision; StartTime retains 100-ns
      // ticks. Compare the exact integer microsecond interval, not rounded
      // floating-point timestamps or a permissive wall-clock tolerance.
      "if(($createdTicks - ($createdTicks % 10)) -ne [long]$candidate.created) {throw 'identity changed'}",
      "if($null -ne $candidate.parentCreated -and $createdTicks -lt [long]$candidate.parentCreated) {continue}",
      "if([string]::IsNullOrEmpty($executable)) {throw 'identity unavailable'}",
      "if($owned.ContainsKey($number) -and ($owned[$number].created -ne $created -or $owned[$number].executable -ne $executable)) {throw 'identity changed'}",
      "$owned[$number]=@{pid=$number;created=$created;executable=$executable;depth=[int]$candidate.depth}",
      "foreach($child in $all) {if([int]$child.ParentProcessId -eq $number) {if($child.CreationDate -isnot [DateTime]) {throw 'ancestry unavailable'}; $childCreated=$child.CreationDate.ToUniversalTime().Ticks; if(($childCreated + 9) -lt $createdTicks) {continue}; $pending.Enqueue(@{pid=[int]$child.ProcessId;depth=([int]$candidate.depth+1);created=$childCreated;parentCreated=$createdTicks})}}",
      "} finally {$process.Dispose()}",
      "}",
      "ConvertTo-Json -InputObject @($owned.Values) -Compress",
    ].join("; "),
  );
  if (
    !Array.isArray(records) ||
    !records.every(
      (record) =>
        Number.isSafeInteger(record.pid) &&
        record.pid > 0 &&
        typeof record.created === "string" &&
        typeof record.executable === "string" &&
        Number.isSafeInteger(record.depth),
    ) ||
    (previous.length === 0 &&
      !records.some((record) => record.pid === rootProcessId))
  ) {
    throw new Error("Native owned-process cleanup could not be verified.");
  }
  return records;
}

export async function terminateOwnedProcesses(
  records,
  inspect = inspectOwnedProcesses,
) {
  const failures = await inspect(
    [
      "$ErrorActionPreference='Stop'",
      `$known=ConvertFrom-Json -InputObject ([Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('${encodedIdentities(records)}')))`,
      "$timer=[Diagnostics.Stopwatch]::StartNew()",
      "$failures=[Collections.Generic.HashSet[string]]::new()",
      "$pending=[Collections.Generic.List[object]]::new()",
      "try {",
      "foreach($record in ($known | Sort-Object depth -Descending)) {",
      "if($timer.ElapsedMilliseconds -ge 10000){[void]$failures.Add('native-process-exit-unverified'); break}",
      "$process=$null; try {$process=Get-Process -Id ([int]$record.pid) -ErrorAction Stop} catch {if($_.FullyQualifiedErrorId -notlike 'NoProcessFoundForGivenId,*'){[void]$failures.Add('native-process-identity-unavailable')}; continue}",
      "try {",
      "if($process.HasExited){continue}",
      "try {$null=$process.Handle; $created=$process.StartTime.ToUniversalTime().Ticks.ToString(); $executable=$process.Path; if([string]::IsNullOrEmpty($executable)){throw 'identity unavailable'}} catch {if(-not $process.HasExited){[void]$failures.Add('native-process-identity-unavailable')}; continue}",
      "if($created -ne $record.created -or $executable -ne $record.executable){continue}",
      "try {$process.Kill(); $pending.Add($process); $process=$null} catch {if(-not $process.HasExited){[void]$failures.Add('native-process-termination-failed')}}",
      "} catch {[void]$failures.Add('native-process-identity-unavailable')} finally {if($null -ne $process){$process.Dispose()}}",
      "}",
      "foreach($process in $pending) {try {if(-not $process.WaitForExit([int][Math]::Max(0,10000-$timer.ElapsedMilliseconds))){[void]$failures.Add('native-process-exit-unverified')}} catch {[void]$failures.Add('native-process-exit-unverified')}}",
      "} finally {foreach($process in $pending){$process.Dispose()}}",
      "ConvertTo-Json -InputObject @($failures | Sort-Object) -Compress",
    ].join("; "),
  );
  if (
    !Array.isArray(failures) ||
    !failures.every((code) => PROCESS_FAILURE_CODES.has(code))
  ) {
    throw new NativeProcessObservationError("native-process-output-invalid");
  }
  if (failures.length > 0) {
    throw new AggregateError(
      failures.map((code) => new NativeProcessObservationError(code)),
      OWNERSHIP_FAILURE,
    );
  }
}

export async function waitForOwnedProcessesToExit(
  records,
  timeoutMs = 10_000,
  inspect = inspectOwnedProcesses,
) {
  if (
    records.length === 0 ||
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs <= 0 ||
    timeoutMs > 10_000
  ) {
    throw new Error("Native restart process wait is invalid.");
  }
  const exited = await inspect(
    [
      "$ErrorActionPreference='Stop'",
      `$known=ConvertFrom-Json -InputObject ([Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('${encodedIdentities(records)}')))`,
      "$timer=[Diagnostics.Stopwatch]::StartNew(); $exited=$true",
      "foreach($record in $known) {",
      "$process=$null; try {$process=Get-Process -Id ([int]$record.pid) -ErrorAction Stop} catch {if($_.FullyQualifiedErrorId -like 'NoProcessFoundForGivenId,*') {continue}; throw}",
      "try { $null=$process.Handle; if($process.StartTime.ToUniversalTime().Ticks.ToString() -ne $record.created -or $process.Path -ne $record.executable) {continue}",
      `if(-not $process.WaitForExit([int][Math]::Max(0,${timeoutMs}-$timer.ElapsedMilliseconds))) {$exited=$false; break}`,
      "} finally {$process.Dispose()}",
      "}",
      "ConvertTo-Json -InputObject $exited -Compress",
    ].join("; "),
  );
  if (exited !== true) {
    throw new Error("Native restart processes did not exit.");
  }
}

export function createNativeResourceObservation({
  assert,
  INTERACTION_TIMEOUT_MS,
  MEBIBYTE,
  execFile = executeFile,
  readdir = readDirectory,
  delay = wait,
  now = () => Date.now(),
  setInterval = (...args) => globalThis.setInterval(...args),
  clearInterval = (timer) => globalThis.clearInterval(timer),
  signal = () => undefined,
}) {
  const activeObservations = new Set();
  function executeText(file, args) {
    const pending = new Promise((resolve, reject) => {
      let child;
      const finish = (error, stdout) => {
        if (error !== null) {
          reject(
            new Error("Native reader performance metrics were unavailable."),
          );
          return;
        }
        resolve(stdout);
      };
      child = execFile(
        file,
        args,
        {
          encoding: "utf8",
          windowsHide: true,
          timeout: INTERACTION_TIMEOUT_MS,
          signal: signal(),
        },
        (error, stdout) => {
          if (
            error?.code === "ABORT_ERR" &&
            child?.exitCode === null &&
            child?.signalCode === null
          ) {
            child.once("close", () => finish(error, stdout));
          } else finish(error, stdout);
        },
      );
    });
    activeObservations.add(pending);
    void pending.then(
      () => activeObservations.delete(pending),
      () => activeObservations.delete(pending),
    );
    return pending;
  }

  function rounded(value) {
    return Math.round(value * 100) / 100;
  }

  function percentile95(values) {
    assert(
      Array.isArray(values) &&
        values.length > 0 &&
        values.every((value) => Number.isFinite(value) && value >= 0),
      "Native synchronized narration proof failed.",
    );
    const sorted = [...values].sort((left, right) => left - right);
    return sorted[Math.ceil(sorted.length * 0.95) - 1];
  }

  async function generatedAudioFileCount(rootPath) {
    const audioExtensions = new Set([
      ".aac",
      ".flac",
      ".m4a",
      ".mp3",
      ".ogg",
      ".pcm",
      ".wav",
    ]);
    let count = 0;
    const pending = [rootPath];
    while (pending.length > 0) {
      const current = pending.pop();
      if (current === undefined) {
        continue;
      }
      let entries;
      try {
        entries = await readdir(current, { withFileTypes: true });
      } catch (error) {
        if (error?.code === "ENOENT") {
          continue;
        }
        throw error;
      }
      for (const entry of entries) {
        const entryPath = path.join(current, entry.name);
        if (entry.isDirectory()) {
          pending.push(entryPath);
        } else if (
          entry.isFile() &&
          audioExtensions.has(path.extname(entry.name).toLowerCase())
        ) {
          count += 1;
        }
      }
    }
    return count;
  }

  function memoryDelta(baseline, final) {
    return Object.freeze({
      domNodes: final.domNodes - baseline.domNodes,
      jsHeapBytes: Math.max(0, final.jsHeapBytes - baseline.jsHeapBytes),
      workingSetBytes: Math.max(
        0,
        final.workingSetBytes - baseline.workingSetBytes,
      ),
    });
  }

  async function processWorkingSetBytes(rootProcessId) {
    assert(
      Number.isSafeInteger(rootProcessId) && rootProcessId > 0,
      "Native reader performance metrics were unavailable.",
    );
    const measurementQuery = [
      "$ErrorActionPreference = 'Stop'",
      `$rootProcessId = ${String(rootProcessId)}`,
      "$processes = @(Get-CimInstance Win32_Process -ErrorAction Stop | Select-Object ProcessId, ParentProcessId)",
      "if (-not ($processes | Where-Object { $_.ProcessId -eq $rootProcessId })) { throw 'Root process unavailable' }",
      "$processIds = [System.Collections.Generic.HashSet[int]]::new()",
      "[void]$processIds.Add($rootProcessId)",
      "do { $added = $false; foreach ($candidate in $processes) { if ($processIds.Contains([int]$candidate.ParentProcessId) -and $processIds.Add([int]$candidate.ProcessId)) { $added = $true } } } while ($added)",
      "$sum = [int64]0",
      "foreach ($ownedId in $processIds) { try { $owned = Get-Process -Id $ownedId -ErrorAction Stop; $sum += $owned.WorkingSet64 } catch { $remaining = @(Get-CimInstance Win32_Process -Filter ('ProcessId = ' + $ownedId) -ErrorAction Stop); if ($ownedId -eq $rootProcessId -or $remaining.Count -ne 0) { throw 'Owned process memory unavailable' } } }",
      "[Console]::Out.Write([int64]$sum)",
    ].join("; ");
    const output = await executeText("powershell.exe", [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      measurementQuery,
    ]);
    const workingSetBytes = Number(output.trim());
    assert(
      Number.isSafeInteger(workingSetBytes) && workingSetBytes > 0,
      "Native reader performance metrics were unavailable.",
    );
    return workingSetBytes;
  }

  async function nativeMemorySnapshot(driver, rootProcessId, setStage, label) {
    setStage(`${label} garbage collection`);
    await driver.executeCdp("HeapProfiler.collectGarbage");
    setStage(`${label} performance enablement`);
    await driver.executeCdp("Performance.enable");
    setStage(`${label} performance metrics`);
    const performanceMetrics = await driver.executeCdp(
      "Performance.getMetrics",
    );
    setStage(`${label} DOM counters`);
    const domCounters = await driver.executeCdp("Memory.getDOMCounters");
    const jsHeapBytes = performanceMetrics?.metrics?.find(
      (metric) => metric.name === "JSHeapUsedSize",
    )?.value;
    assert(
      Number.isFinite(jsHeapBytes) &&
        Number.isSafeInteger(domCounters?.nodes) &&
        domCounters.nodes > 0,
      "Native reader performance metrics were unavailable.",
    );
    return Object.freeze({
      domNodes: domCounters.nodes,
      jsHeapBytes: Math.round(jsHeapBytes),
      workingSetBytes: await processWorkingSetBytes(rootProcessId),
    });
  }

  async function nvidiaSnapshot() {
    const output = await executeText("nvidia-smi.exe", [
      "--query-gpu=memory.used,temperature.gpu,power.draw,pstate,utilization.gpu",
      "--format=csv,noheader,nounits",
    ]);
    const fields = output
      .trim()
      .split(/\r?\n/u)[0]
      ?.split(",")
      .map((field) => field.trim());
    const dedicatedMemoryMiB = Number(fields?.[0]);
    const temperatureCelsius = Number(fields?.[1]);
    const powerWatts = Number(fields?.[2]);
    const utilizationPercent = Number(fields?.[4]);
    assert(
      Number.isFinite(dedicatedMemoryMiB) &&
        Number.isFinite(temperatureCelsius) &&
        Number.isFinite(powerWatts) &&
        Number.isFinite(utilizationPercent) &&
        typeof fields?.[3] === "string" &&
        fields[3].length > 0,
      "Native reader performance metrics were unavailable.",
    );
    return Object.freeze({
      dedicatedMemoryMiB,
      temperatureCelsius,
      powerWatts: rounded(powerWatts),
      powerState: fields[3],
      utilizationPercent,
    });
  }

  async function waitForAdaptiveResourceCleanup(
    rootProcessId,
    baselineWorkingSetBytes,
    baselineGpu,
  ) {
    const startedAtMs = now();
    const deadline = startedAtMs + INTERACTION_TIMEOUT_MS;
    let workingSetBytes;
    let gpu;

    do {
      [workingSetBytes, gpu] = await Promise.all([
        processWorkingSetBytes(rootProcessId),
        nvidiaSnapshot(),
      ]);
      if (
        gpu.dedicatedMemoryMiB <= baselineGpu.dedicatedMemoryMiB + 512 &&
        workingSetBytes <= baselineWorkingSetBytes + 512 * MEBIBYTE
      ) {
        return Object.freeze({
          gpu,
          releaseMs: now() - startedAtMs,
          workingSetBytes,
        });
      }
      await delay(250);
    } while (now() < deadline);

    assertNativeSmokeInvariants([
      [
        "cleanup-gpu-released",
        gpu?.dedicatedMemoryMiB <= baselineGpu.dedicatedMemoryMiB + 512,
      ],
      [
        "cleanup-working-set-released",
        workingSetBytes <= baselineWorkingSetBytes + 512 * MEBIBYTE,
      ],
    ]);
    throw new Error("Native synchronized narration cleanup failed.");
  }

  function startAdaptiveResourceSampler(rootProcessId) {
    let failure;
    const samples = [];
    const activeSamples = new Set();
    const sample = async () => {
      try {
        const [workingSetBytes, gpu] = await Promise.all([
          processWorkingSetBytes(rootProcessId),
          nvidiaSnapshot(),
        ]);
        samples.push(
          Object.freeze({
            workingSetBytes,
            gpu,
          }),
        );
      } catch (error) {
        failure = error;
      }
    };
    const startSample = sample();
    activeSamples.add(startSample);
    void startSample.finally(() => activeSamples.delete(startSample));
    const timer = setInterval(() => {
      const pending = sample();
      activeSamples.add(pending);
      void pending.finally(() => activeSamples.delete(pending));
    }, 5_000);
    timer.unref();
    return Object.freeze({
      async stop() {
        clearInterval(timer);
        await Promise.allSettled([...activeSamples]);
        if (failure !== undefined) {
          throw failure;
        }
        assert(
          samples.length > 0,
          "Native reader performance metrics were unavailable.",
        );
        return Object.freeze([...samples]);
      },
    });
  }

  async function installNativeResourceInstrumentation(driver) {
    const installed = await driver.execute(
      `if (globalThis.__voxleafNativeResourceInstrumentation !== undefined) {
       return true;
     }
     const activeIntersectionObservers = new Set();
     const activeObjectUrls = new Set();
     const activeResizeObservers = new Set();
     const instrumentation = {
       activeIntersectionObservers,
       activeObjectUrls,
       activeResizeObservers,
       storageWrites: 0,
     };
     Object.defineProperty(
       globalThis,
       "__voxleafNativeResourceInstrumentation",
       { configurable: false, value: instrumentation },
     );
     const originalCreateObjectUrl = URL.createObjectURL.bind(URL);
     const originalRevokeObjectUrl = URL.revokeObjectURL.bind(URL);
     URL.createObjectURL = (object) => {
       const objectUrl = originalCreateObjectUrl(object);
       activeObjectUrls.add(objectUrl);
       return objectUrl;
     };
     URL.revokeObjectURL = (objectUrl) => {
       activeObjectUrls.delete(objectUrl);
       originalRevokeObjectUrl(objectUrl);
     };
     const OriginalResizeObserver = globalThis.ResizeObserver;
     globalThis.ResizeObserver = class extends OriginalResizeObserver {
       constructor(callback) {
         super(callback);
         activeResizeObservers.add(this);
       }
       disconnect() {
         activeResizeObservers.delete(this);
         super.disconnect();
       }
     };
     const OriginalIntersectionObserver = globalThis.IntersectionObserver;
     globalThis.IntersectionObserver = class extends OriginalIntersectionObserver {
       constructor(callback, options) {
         super(callback, options);
         activeIntersectionObservers.add(this);
       }
       disconnect() {
         activeIntersectionObservers.delete(this);
         super.disconnect();
       }
     };
     const originalSetItem = Storage.prototype.setItem;
     Storage.prototype.setItem = function (key, value) {
       if (key.startsWith("voxleaf.reader.")) {
         instrumentation.storageWrites += 1;
       }
       originalSetItem.call(this, key, value);
     };
     return true;`,
    );
    assert(
      installed === true,
      "Native reader performance metrics were unavailable.",
    );
  }

  async function nativeResourceInstrumentation(driver) {
    const result = await driver.execute(
      `const instrumentation =
       globalThis.__voxleafNativeResourceInstrumentation;
     if (instrumentation === undefined) {
       return undefined;
     }
     return {
       activeIntersectionObservers:
         instrumentation.activeIntersectionObservers.size,
       activeObjectUrls: instrumentation.activeObjectUrls.size,
       activeResizeObservers: instrumentation.activeResizeObservers.size,
       storageWrites: instrumentation.storageWrites,
     };`,
    );
    assert(
      result !== undefined,
      "Native reader performance metrics were unavailable.",
    );
    return result;
  }

  function inspectPerformanceLogs(logs) {
    let externalRequestCount = 0;
    let runtimeErrorCount = 0;

    for (const entry of logs) {
      if (typeof entry?.message !== "string") {
        throw new Error("Native driver logs were invalid.");
      }

      let message;
      try {
        message = JSON.parse(entry.message)?.message;
      } catch {
        throw new Error("Native driver logs were invalid.");
      }

      if (
        message?.method === "Network.requestWillBeSent" &&
        !isLocalApplicationUrl(message.params?.request?.url)
      ) {
        externalRequestCount += 1;
      }
      if (
        message?.method === "Runtime.exceptionThrown" ||
        (message?.method === "Log.entryAdded" &&
          message.params?.entry?.level === "error")
      ) {
        runtimeErrorCount += 1;
      }
    }

    return { externalRequestCount, runtimeErrorCount };
  }

  return {
    async settleObservations() {
      await Promise.allSettled([...activeObservations]);
    },
    rounded,
    percentile95,
    generatedAudioFileCount,
    memoryDelta,
    processWorkingSetBytes,
    nativeMemorySnapshot,
    nvidiaSnapshot,
    waitForAdaptiveResourceCleanup,
    startAdaptiveResourceSampler,
    installNativeResourceInstrumentation,
    nativeResourceInstrumentation,
    isLocalApplicationUrl,
    inspectPerformanceLogs,
  };
}
