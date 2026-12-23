import console from "node:console";
import { Buffer } from "node:buffer";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  lstat,
  mkdir,
  readFile,
  readdir,
  realpath,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { StringDecoder } from "node:string_decoder";
import { clearTimeout, setTimeout } from "node:timers";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  BILINGUAL_PORTFOLIO_ARMS,
  modelFreeLifecycleEnvironment,
  nativeRunnerArguments,
} from "./bilingual-portfolio-host.mjs";
import { effectiveFirewallBlockScript } from "./effective-firewall-block.mjs";
import { APP_VERSION } from "./windows-release.mjs";

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
const evidenceRoot = path.join(
  repositoryRoot,
  "tmp/evidence/tts-adapter-layout",
);
const MAX_CONTROL_BYTES = 16_384;
const MAX_AUDIO_BYTES = 1_920_000;
const LOAD_TIMEOUT_MS = 180_000;
const GENERATION_TIMEOUT_MS = 90_000;
const CLEANUP_TIMEOUT_MS = 15_000;
const ARM_TIMEOUT_MS = 30 * 60 * 1_000;
const SERVICE_PREFIX = "runtime/Lib/site-packages/voxleaf_tts/";
const PIPER_MODULES = [
  "__init__.py",
  "engine.py",
  "protocol.py",
  "service.py",
  "adapters/__init__.py",
  "adapters/fake.py",
  "generated/__init__.py",
  "generated/protocol_schemas.py",
  "adapters/piper.py",
  "piper_service.py",
];

function fail(code) {
  throw new Error(`tts-adapter-layout-host:${code}`);
}
function contained(root, target) {
  const relative = path.relative(root, target);
  return (
    relative === "" ||
    (!relative.startsWith(`..${path.sep}`) &&
      relative !== ".." &&
      !path.isAbsolute(relative))
  );
}
function absoluteContained(value, root) {
  if (
    !value ||
    !path.isAbsolute(value) ||
    !contained(root, path.resolve(value))
  )
    fail("path");
  return path.resolve(value);
}
export function parseArguments(args, environment = process.env) {
  const allowed = new Set(["mode", "piper-root", "executable", "receipt"]);
  const values = {};
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    const match = /^--([^=]+)(?:=(.*))?$/u.exec(argument);
    if (!match || !allowed.has(match[1]) || values[match[1]] !== undefined)
      fail("arguments");
    const value = match[2] ?? args[++index];
    if (!value || value.startsWith("--")) fail("arguments");
    values[match[1]] = value;
  }
  const mode = values.mode ?? "preflight";
  if (!["preflight", "candidate", "desktop"].includes(mode)) fail("mode");
  if (!environment.LOCALAPPDATA || !path.isAbsolute(environment.LOCALAPPDATA))
    fail("local-app-data");
  return Object.freeze({
    mode,
    applicationDataRoot: path.join(
      environment.LOCALAPPDATA,
      "com.voxleaf.desktop",
    ),
    piperRoot: absoluteContained(
      values["piper-root"] ??
        path.join(
          repositoryRoot,
          "services/tts/release/core/dist/voxleaf-piper-core-v1",
        ),
      repositoryRoot,
    ),
    executable: absoluteContained(
      values.executable ??
        path.join(
          repositoryRoot,
          "apps/desktop/src-tauri/target/release/voxleaf-desktop.exe",
        ),
      repositoryRoot,
    ),
    receipt: absoluteContained(
      values.receipt ?? path.join(evidenceRoot, `candidate/${mode}.json`),
      evidenceRoot,
    ),
  });
}

export async function hashFile(filename) {
  const digest = createHash("sha256");
  for await (const block of createReadStream(filename)) digest.update(block);
  return digest.digest("hex");
}
async function readJson(filename) {
  return JSON.parse(await readFile(filename, "utf8"));
}
async function fileIdentity(filename) {
  const info = await lstat(filename);
  if (!info.isFile() || info.isSymbolicLink()) fail("artifact-file");
  return { sizeBytes: info.size, sha256: await hashFile(filename) };
}
function samePath(left, right) {
  return (
    path.win32.normalize(left).toLowerCase() ===
    path.win32.normalize(right).toLowerCase()
  );
}
export function verifyRootBinding(root, canonical, symbolicLink) {
  if (symbolicLink || !samePath(root, canonical)) fail("artifact-link");
  return canonical;
}
async function collectFiles(root, relative = "", canonical = root) {
  const result = [];
  for (const name of await readdir(path.join(root, relative))) {
    const filename = path.join(root, relative, name);
    const info = await lstat(filename);
    const actual = await realpath(filename);
    if (
      info.isSymbolicLink() ||
      !contained(canonical, actual) ||
      !samePath(actual, path.join(canonical, relative, name))
    )
      fail("artifact-link");
    const child = path.posix.join(relative.replaceAll(path.sep, "/"), name);
    if (info.isDirectory())
      result.push(...(await collectFiles(root, child, canonical)));
    else if (info.isFile()) result.push(child);
    else fail("artifact-file");
  }
  return result.sort();
}
function safeRelative(value) {
  if (
    typeof value !== "string" ||
    !value ||
    value.includes("\\") ||
    value.includes(":") ||
    value.startsWith("/") ||
    value.split("/").some((part) => !part || part === "." || part === "..")
  )
    fail("artifact-path");
  return value;
}
export async function verifyTree(root, manifest, manifestName) {
  const canonical = verifyRootBinding(
    root,
    await realpath(root),
    (await lstat(root)).isSymbolicLink(),
  );
  verifyRootBinding(
    canonical,
    await realpath(canonical),
    (await lstat(canonical)).isSymbolicLink(),
  );
  if (!Array.isArray(manifest.files) || !manifest.files.length)
    fail("manifest");
  const records = manifest.files;
  const expected = new Map();
  for (const record of records) {
    const relative = safeRelative(record.path);
    if (
      expected.has(relative) ||
      relative === manifestName ||
      !Number.isSafeInteger(record.sizeBytes) ||
      record.sizeBytes < 0 ||
      !/^[a-f0-9]{64}$/u.test(record.sha256)
    )
      fail("manifest");
    expected.set(relative, record);
  }
  const actual = (await collectFiles(root, "", canonical)).filter(
    (relative) => relative !== manifestName,
  );
  if (
    actual.length !== expected.size ||
    actual.some((relative) => !expected.has(relative))
  )
    fail("tree-closure");
  let bytes = 0;
  for (const [relative, expectedIdentity] of expected) {
    const identity = await fileIdentity(path.join(root, relative));
    if (
      identity.sha256 !== expectedIdentity.sha256 ||
      identity.sizeBytes !== expectedIdentity.sizeBytes
    )
      fail("tree-identity");
    bytes += identity.sizeBytes;
  }
  return {
    root,
    canonicalRoot: canonical,
    fileCount: records.length,
    bytes,
    manifestSha256: await hashFile(path.join(root, manifestName)),
  };
}
export function verifyModuleClosure(manifest, expected) {
  const actual = manifest.files
    .filter((record) => record.path.startsWith(SERVICE_PREFIX))
    .map((record) => record.path.slice(SERVICE_PREFIX.length))
    .sort();
  if (JSON.stringify(actual) !== JSON.stringify([...expected].sort()))
    fail("module-closure");
}
function powershell(script) {
  const result = spawnSync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-Command", script],
    {
      encoding: "utf8",
      windowsHide: true,
      timeout: CLEANUP_TIMEOUT_MS,
      env: childEnvironment(process.env),
    },
  );
  if (result.error || result.status !== 0) fail("host-observation");
  return result.stdout.trim();
}
export function assertFirewall(executable) {
  if (powershell(effectiveFirewallBlockScript(executable)) !== "true") {
    fail("firewall");
  }
}
function processes() {
  const output = powershell(
    "$items=@(Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,ExecutablePath,CommandLine,@{Name='CreationDate';Expression={if ($null -ne $_.CreationDate) {$_.CreationDate.ToUniversalTime().ToString('o')}}});ConvertTo-Json -Compress -Depth 3 -InputObject $items",
  );
  return JSON.parse(output);
}
function processKey(item) {
  if (
    !Number.isSafeInteger(item.ProcessId) ||
    item.ProcessId <= 0 ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{7}Z$/u.test(item.CreationDate)
  )
    return null;
  return `${item.ProcessId}:${item.CreationDate}`;
}
export class ProcessTree {
  constructor(snapshot, rootId, arm = "service", child) {
    this.arm = arm;
    this.rootId = rootId;
    this.known = new Map();
    const roots = snapshot.filter((item) => item.ProcessId === rootId);
    if (
      roots.length !== 1 ||
      !processKey(roots[0]) ||
      (child &&
        (roots[0].ParentProcessId !== process.pid ||
          !samePath(roots[0].ExecutablePath ?? "", child.spawnfile ?? "")))
    )
      this.reject("process-identity", roots);
    this.root = processKey(roots[0]);
    this.remember(roots[0]);
    this.observe(snapshot);
  }
  remember(item) {
    const { ProcessId, ParentProcessId, CreationDate } = item;
    this.known.set(processKey(item), {
      ProcessId,
      ParentProcessId,
      CreationDate,
    });
  }
  reject(reason, rows) {
    console.error(
      JSON.stringify({
        arm: this.arm,
        rootPid: this.rootId,
        reason,
        processes: rows.slice(0, 8).map((item) => ({
          pid: item.ProcessId,
          parent: item.ParentProcessId,
          current: item.CreationDate ?? null,
          observed: [...this.known.values()]
            .filter((old) => old.ProcessId === item.ProcessId)
            .slice(-2),
          executable: path.win32.basename(item.ExecutablePath ?? ""),
        })),
      }),
    );
    fail(reason);
  }
  observe(snapshot) {
    const byPid = new Map();
    for (const item of snapshot) {
      if (!byPid.has(item.ProcessId)) byPid.set(item.ProcessId, []);
      byPid.get(item.ProcessId).push(item);
    }
    const live = new Map();
    const admit = (rows) => {
      if (rows.length !== 1 || !processKey(rows[0]))
        this.reject("process-identity", rows);
      return rows[0];
    };
    for (const [key, old] of this.known) {
      const rows = byPid.get(old.ProcessId);
      if (rows && processKey(admit(rows)) === key)
        live.set(old.ProcessId, rows[0]);
    }
    let changed;
    do {
      changed = false;
      for (const item of snapshot) {
        const parent = live.get(item.ParentProcessId);
        if (
          !parent ||
          live.has(item.ProcessId) ||
          item.ProcessId === this.rootId
        )
          continue;
        admit(byPid.get(item.ProcessId));
        if (item.CreationDate < parent.CreationDate) continue;
        live.set(item.ProcessId, item);
        this.remember(item);
        changed = true;
      }
    } while (changed);
    for (const item of snapshot) {
      if (live.has(item.ProcessId)) continue;
      const oldParent = [...this.known.values()].find(
        (old) =>
          old.ProcessId === item.ParentProcessId &&
          (!processKey(item) || old.CreationDate <= item.CreationDate),
      );
      const parent = byPid.get(item.ParentProcessId)?.[0];
      if (
        oldParent &&
        (!parent ||
          !processKey(parent) ||
          !processKey(item) ||
          item.CreationDate < parent.CreationDate)
      )
        this.reject("process-ancestry", [item]);
    }
    return [...live.values()];
  }
}
const processTrees = new WeakMap();
const processArms = new WeakMap();
export function assertNoNetwork(owned, query = powershell) {
  if (!owned.length) return;
  const bindings = owned
    .map((item) => `${item.ProcessId}='${item.CreationDate}'`)
    .join(";");
  const output = query(
    `$expected=@{${bindings}};` +
      "$current=@(Get-CimInstance Win32_Process | Where-Object {$expected.ContainsKey([int]$_.ProcessId)});" +
      "if (@($current | Where-Object {$null -eq $_.CreationDate}).Count) {exit 1};" +
      "$ids=@($current | Where-Object {$_.CreationDate.ToUniversalTime().ToString('o') -eq $expected[[int]$_.ProcessId]} | ForEach-Object {$_.ProcessId});" +
      "$tcp=@(Get-NetTCPConnection -ErrorAction SilentlyContinue | Where-Object {$ids -contains $_.OwningProcess -and " +
      "($_.State -eq 'Listen' -or $_.RemoteAddress -notin @('0.0.0.0','::','127.0.0.1','::1'))});" +
      "$udp=@(Get-NetUDPEndpoint -ErrorAction SilentlyContinue | Where-Object {$ids -contains $_.OwningProcess});" +
      "[Console]::Out.Write(($tcp.Count+$udp.Count))",
  );
  if (output !== "0") fail("network-observation");
}
export function childEnvironment(environment) {
  const sanitized = modelFreeLifecycleEnvironment(environment);
  for (const key of [
    "PYTHONPATH",
    "PYTHONHOME",
    "PYTHONUSERBASE",
    "VIRTUAL_ENV",
    "CONDA_PREFIX",
    "CONDA_DEFAULT_ENV",
  ])
    delete sanitized[key];
  if (process.platform === "win32")
    sanitized.PSModulePath = path.join(
      environment.SystemRoot ?? "C:\\Windows",
      "System32/WindowsPowerShell/v1.0/Modules",
    );
  return {
    ...sanitized,
    PYTHONNOUSERSITE: "1",
    PYTHONDONTWRITEBYTECODE: "1",
    PYTHONUTF8: "1",
    HF_HUB_OFFLINE: "1",
  };
}

async function isolatedImports(root) {
  const script = [
    "import importlib,json,sys;from pathlib import Path",
    `root=Path(${JSON.stringify(root)}).resolve()`,
    `importlib.import_module('voxleaf_tts.piper_service')`,
    "modules={name:str(Path(module.__file__).resolve()) for name,module in sys.modules.items() if name.startswith('voxleaf_tts') and getattr(module,'__file__',None)}",
    "assert all(Path(location).is_relative_to(root) for location in modules.values())",
    "assert Path(sys.executable).resolve()==root/'runtime/python.exe'",
    `assert 'voxleaf_tts.adapters.piper' in modules`,
    `assert not any('voxleaf_tts.adapters.'+name in modules for name in ('chatterbox','qwen'))`,
    "assert not any(name.split('.')[0] in {'piper','chatterbox','qwen_tts','torch','numpy'} for name in sys.modules)",
    "print(json.dumps({'executable':sys.executable,'modules':modules,'isolated':sys.flags.isolated,'userSiteDisabled':sys.flags.no_user_site}))",
  ].join(";");
  const result = spawnSync(
    path.join(root, "runtime/python.exe"),
    ["-I", "-B", "-c", script],
    {
      cwd: root,
      env: childEnvironment(process.env),
      encoding: "utf8",
      timeout: LOAD_TIMEOUT_MS,
      windowsHide: true,
    },
  );
  if (result.error || result.status !== 0) fail("isolated-import");
  const report = JSON.parse(result.stdout);
  if (report.isolated !== 1 || report.userSiteDisabled !== 1)
    fail("isolated-import");
  return report;
}

async function preflight(options) {
  if (process.platform !== "win32") fail("windows-host-required");
  const piperManifest = await readJson(
    path.join(options.piperRoot, "runtime-manifest-v1.json"),
  );
  if (
    (await hashFile(
      path.join(options.piperRoot, "runtime-manifest-v1.json"),
    )) !==
    (await hashFile(
      path.join(
        repositoryRoot,
        "services/tts/release/core/runtime-manifest-v1.json",
      ),
    ))
  )
    fail("piper-authority");
  verifyModuleClosure(piperManifest, PIPER_MODULES);
  const piper = await verifyTree(
    options.piperRoot,
    piperManifest,
    "runtime-manifest-v1.json",
  );
  assertFirewall(path.join(options.piperRoot, "runtime/python.exe"));
  const imports = await isolatedImports(options.piperRoot);
  return {
    piper,
    imports,
    firewall: "exact-program-outbound-block-active",
    options,
  };
}

export function encodeControl(message) {
  const payload = Buffer.from(JSON.stringify(message));
  if (payload.length < 1 || payload.length > MAX_CONTROL_BYTES)
    fail("control-bound");
  const header = Buffer.alloc(12);
  header.write("VLTP");
  header.writeUInt16BE(1, 4);
  header[6] = 1;
  header.writeUInt32BE(payload.length, 8);
  return Buffer.concat([header, payload]);
}
export class FrameReader {
  constructor(stream) {
    this.buffer = Buffer.alloc(0);
    this.records = [];
    this.queuedBytes = 0;
    this.waiter = undefined;
    this.error = undefined;
    this.ended = false;
    stream.on("data", (block) => {
      try {
        this.add(block);
      } catch (error) {
        this.reject(error);
      }
    });
    stream.on("end", () => {
      this.ended = true;
      this.waiter?.reject(new Error("tts-adapter-layout-host:unexpected-eof"));
      this.waiter = undefined;
    });
    stream.on("error", (error) => this.reject(error));
  }
  reject(error) {
    this.error ??= error;
    this.waiter?.reject(this.error);
    this.waiter = undefined;
  }
  add(block) {
    if (this.error) return;
    if (
      this.buffer.length + block.length >
      MAX_AUDIO_BYTES + MAX_CONTROL_BYTES * 64 + 12 * 64
    )
      fail("frame-buffer-bound");
    this.buffer = Buffer.concat([this.buffer, block]);
    while (this.buffer.length >= 12) {
      const header = this.buffer.subarray(0, 12);
      const kind = header[6];
      const size = header.readUInt32BE(8);
      if (
        header.toString("ascii", 0, 4) !== "VLTP" ||
        header.readUInt16BE(4) !== 1 ||
        header[7] !== 0 ||
        ![1, 2].includes(kind) ||
        size < (kind === 1 ? 1 : 4) ||
        size > (kind === 1 ? MAX_CONTROL_BYTES : MAX_AUDIO_BYTES)
      )
        fail("frame-header");
      if (this.buffer.length < 12 + size) return;
      const payload = Buffer.from(this.buffer.subarray(12, 12 + size));
      this.buffer = this.buffer.subarray(12 + size);
      const record = { kind, payload };
      if (this.waiter) {
        const waiter = this.waiter;
        this.waiter = undefined;
        waiter.resolve(record);
      } else {
        if (
          this.records.length >= 64 ||
          this.queuedBytes + payload.length >
            MAX_AUDIO_BYTES + MAX_CONTROL_BYTES * 64
        )
          fail("frame-queue-bound");
        this.records.push(record);
        this.queuedBytes += payload.length;
      }
    }
  }
  async next(timeout = GENERATION_TIMEOUT_MS) {
    if (this.records.length) {
      const record = this.records.shift();
      this.queuedBytes -= record.payload.length;
      return record;
    }
    if (this.error) throw this.error;
    if (this.ended) fail("unexpected-eof");
    if (this.waiter) fail("concurrent-reader");
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiter = undefined;
        reject(new Error("tts-adapter-layout-host:frame-timeout"));
      }, timeout);
      this.waiter = {
        resolve: (record) => {
          clearTimeout(timer);
          resolve(record);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      };
    });
  }
  assertCleanEnd() {
    if (this.error) throw this.error;
    if (!this.ended || this.buffer.length || this.records.length) {
      fail("shutdown-framing");
    }
  }
}
function control(record, instance) {
  if (record.kind !== 1) fail("unexpected-audio");
  const value = JSON.parse(record.payload.toString("utf8"));
  if (
    value.schemaVersion !== 1 ||
    value.protocolVersion !== 1 ||
    (value.kind !== "protocolRejected" && value.serviceInstanceId !== instance)
  )
    fail("control-identity");
  return value;
}
export function assertAudio(metadata, payload, identity) {
  const frame = metadata.frame;
  if (
    metadata.kind !== "audioMetadata" ||
    metadata.sampleFormat !== "float32-le" ||
    metadata.requestId !== identity.requestId ||
    frame?.frameId !== identity.requestId ||
    frame.sessionId !== identity.sessionId ||
    frame.generationId !== identity.generationId ||
    frame.segmentId !== identity.segmentId ||
    frame.schemaVersion !== 1 ||
    frame.sequence !== 0 ||
    frame.sampleRateHz !== 24_000 ||
    frame.channelCount !== 1 ||
    frame.endOfSegment !== true ||
    !Number.isSafeInteger(frame.sampleCountSamples) ||
    frame.sampleCountSamples <= 0 ||
    frame.sampleCountSamples > 480_000 ||
    payload.length !== frame.sampleCountSamples * 4 ||
    metadata.payloadBytes !== payload.length ||
    payload.length > MAX_AUDIO_BYTES
  )
    fail("audio-identity-bound");
  for (let offset = 0; offset < payload.length; offset += 4)
    if (!Number.isFinite(payload.readFloatLE(offset))) fail("audio-finite");
}

const processIO = {
  snapshot: processes,
  now: Date.now,
  pause: delay,
  kill: (pid) =>
    spawnSync("taskkill.exe", ["/PID", String(pid), "/T", "/F"], {
      windowsHide: true,
      timeout: CLEANUP_TIMEOUT_MS,
    }),
};
function childExited(child) {
  return (
    Number.isInteger(child.exitCode) || typeof child.signalCode === "string"
  );
}
export async function terminateTree(
  child,
  tree = processTrees.get(child),
  io = processIO,
) {
  if (!child.pid) return;
  if (!tree) fail("process-identity");
  const live = tree.observe(io.snapshot());
  if (
    !childExited(child) &&
    live.some((item) => processKey(item) === tree.root)
  ) {
    // Recheck immediately; numeric taskkill still cannot provide atomic handle admission.
    const current = tree.observe(io.snapshot());
    const killed =
      !childExited(child) &&
      current.some((item) => processKey(item) === tree.root)
        ? io.kill(child.pid)
        : {};
    if (killed.error) fail("termination");
  }
  const deadline = io.now() + CLEANUP_TIMEOUT_MS;
  let remaining;
  do {
    remaining = tree.observe(io.snapshot());
    if (!remaining.length) return;
    await io.pause(250);
  } while (io.now() < deadline);
  tree.reject("process-cleanup", remaining);
}
export async function withChild(
  child,
  work,
  cleanup = terminateTree,
  observe = cleanup === terminateTree ? processes : null,
) {
  let tree;
  try {
    if (observe) {
      const arm = processArms.get(child);
      const exited = childExited(child);
      const snapshot = exited ? [] : observe();
      if (exited || childExited(child)) {
        console.error(
          JSON.stringify({
            arm: arm ?? "service",
            pid: child.pid,
            reason: "root-already-exited",
          }),
        );
        fail("process-identity");
      }
      tree = new ProcessTree(snapshot, child.pid, arm, child);
      processTrees.set(child, tree);
    }
    return await work(child, tree);
  } finally {
    await cleanup(child, tree);
  }
}

const AUDIT_PREFIX = "VOXLEAF_LAYOUT_AUDIT:";
const AUDIT_KEYS = [
  "writes",
  "networkDenied",
  "processDenied",
  "audioWritesDenied",
  "payloadWritesDenied",
];
// Shared by production bootstrap and real-interpreter tests; no command can execute.
export function pythonAuditPolicy(root, modelRoot) {
  return `import atexit,json,os,sys
from pathlib import Path
root=Path(${JSON.stringify(root)}).resolve()
model_root=Path(${JSON.stringify(modelRoot)}).resolve()
counts=dict.fromkeys(${JSON.stringify(AUDIT_KEYS)},0)
def snapshot(phase):
 sys.stderr.write('\\n${AUDIT_PREFIX}'+json.dumps({'phase':phase,'counts':counts})+'\\n');sys.stderr.flush()
def deny(key):
 counts[key]+=1;snapshot('denial');raise PermissionError('layout-policy-denied')
def audit(event,args):
 if event in ('subprocess.Popen','os.system'):
  deny('processDenied')
 if event in ('socket.connect','socket.bind','socket.getaddrinfo'):
  deny('networkDenied')
 if event=='open' and isinstance(args[0],(str,bytes,os.PathLike)):
  mode,flags=args[1:3]
  writing=(isinstance(mode,str) and any(c in mode for c in 'wax+')) or (isinstance(flags,int) and flags & (os.O_WRONLY|os.O_RDWR|os.O_CREAT|os.O_TRUNC))
  if writing:
   target=Path(os.fsdecode(args[0])).resolve();counts['writes']+=1
   if target.suffix.lower() in ('.wav','.mp3','.ogg','.flac','.pcm','.m4a'):deny('audioWritesDenied')
   if target.is_relative_to(root) or target.is_relative_to(model_root):deny('payloadWritesDenied')
sys.addaudithook(audit)
atexit.register(lambda:snapshot('exit'))
snapshot('activation')
`;
}
export class AuditReader {
  constructor(stream) {
    this.pending = "";
    this.discard = false;
    this.records = 0;
    this.final = false;
    this.decoder = new StringDecoder("utf8");
    stream.on("data", (block) => this.add(this.decoder.write(block)));
    stream.on("end", () => this.add(this.decoder.end()));
  }
  add(text) {
    try {
      for (const character of text) {
        if (character === "\n") {
          if (!this.discard && this.pending.startsWith(AUDIT_PREFIX))
            this.record(this.pending.slice(AUDIT_PREFIX.length));
          this.pending = "";
          this.discard = false;
        } else if (!this.discard) {
          this.pending += character;
          if (this.pending.length > 512) {
            if (this.pending.startsWith(AUDIT_PREFIX))
              fail("audit-record-bound");
            this.pending = "";
            this.discard = true;
          }
        }
      }
    } catch (error) {
      this.error ??= error;
    }
  }
  record(text) {
    const value = JSON.parse(text);
    const counts = value?.counts;
    if (
      !value ||
      Object.keys(value).sort().join() !== "counts,phase" ||
      !counts ||
      Object.keys(counts).sort().join() !== [...AUDIT_KEYS].sort().join() ||
      AUDIT_KEYS.some(
        (key) =>
          !Number.isSafeInteger(counts[key]) ||
          counts[key] < 0 ||
          counts[key] > 4096,
      ) ||
      this.final ||
      ++this.records > 32
    )
      fail("audit-schema");
    if (!this.last) {
      if (
        value.phase !== "activation" ||
        AUDIT_KEYS.some((key) => counts[key] !== 0)
      )
        fail("audit-activation");
    } else {
      if (
        !["denial", "exit"].includes(value.phase) ||
        AUDIT_KEYS.some((key) => counts[key] < this.last[key])
      )
        fail("audit-sequence");
      const denials = AUDIT_KEYS.slice(1).reduce(
        (sum, key) => sum + counts[key] - this.last[key],
        0,
      );
      if (denials !== (value.phase === "denial" ? 1 : 0))
        fail("audit-sequence");
    }
    this.last = counts;
    this.final = value.phase === "exit";
  }
  admit(cleanShutdown) {
    if (this.error) throw this.error;
    if (
      !this.last ||
      (!this.discard && this.pending.startsWith(AUDIT_PREFIX)) ||
      (cleanShutdown && !this.final)
    )
      fail("audit-unavailable");
    if (AUDIT_KEYS.slice(1).some((key) => this.last[key] !== 0))
      fail("filesystem-network-audit");
    return { ...this.last, orderlyExit: this.final };
  }
}
function bootstrap(root, modelRoot) {
  return (
    `import importlib.util,runpy,sys\nfrom pathlib import Path\n` +
    `assert Path(sys.executable).resolve()==Path(${JSON.stringify(root)}).resolve()/'runtime/python.exe'\n` +
    `assert Path(importlib.util.find_spec('voxleaf_tts.piper_service').origin).resolve().is_relative_to(Path(${JSON.stringify(root)}).resolve())\n` +
    pythonAuditPolicy(root, modelRoot) +
    `runpy.run_module('voxleaf_tts.piper_service',run_name='__main__')\n`
  );
}
async function startService(root, modelRoot, language, work) {
  const python = path.join(root, "runtime/python.exe");
  const env = childEnvironment(process.env);
  env.VOXLEAF_TTS_RUNTIME_PIPER_VOICE =
    language === "es" ? "davefx-es" : "joe-en";
  const child = spawn(python, ["-I", "-B", "-c", bootstrap(root, modelRoot)], {
    cwd: modelRoot,
    env,
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true,
  });
  const audit = new AuditReader(child.stderr);
  const reader = new FrameReader(child.stdout);
  const exit = new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code, signal) => resolve({ code, signal }));
  });
  return withChild(child, async () => {
    const result = await work({ child, reader, exit });
    await Promise.race([
      exit,
      delay(CLEANUP_TIMEOUT_MS).then(() => fail("audit-drain-timeout")),
    ]);
    result.audit = audit.admit(result.cleanShutdown === true);
    return result;
  });
}
async function receiveState(
  reader,
  instance,
  desired,
  timeout = LOAD_TIMEOUT_MS,
) {
  const deadline = Date.now() + timeout;
  for (let index = 0; index < 16; index += 1) {
    const value = control(
      await reader.next(Math.max(1, deadline - Date.now())),
      instance,
    );
    if (["error", "protocolRejected"].includes(value.kind))
      fail("service-lifecycle");
    if (value.kind === "state" && value.state === desired) return;
  }
  fail("state-bound");
}

export async function shutdownService({ send, reader, instance, exit }) {
  send("shutdown");
  await receiveState(reader, instance, "stopped", CLEANUP_TIMEOUT_MS);
  let timer;
  try {
    const exited = await Promise.race([
      exit,
      new Promise((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error("tts-adapter-layout-host:shutdown-timeout")),
          CLEANUP_TIMEOUT_MS,
        );
      }),
    ]);
    if (exited.code !== 0 || exited.signal !== null) fail("shutdown");
    reader.assertCleanEnd();
  } finally {
    clearTimeout(timer);
  }
}
async function prepareService(child, reader, instance) {
  const send = (kind) =>
    child.stdin.write(
      encodeControl({
        schemaVersion: 1,
        protocolVersion: 1,
        kind,
        serviceInstanceId: instance,
      }),
    );
  send("handshake");
  const handshake = [];
  for (let index = 0; index < 4; index += 1)
    handshake.push(control(await reader.next(LOAD_TIMEOUT_MS), instance));
  if (
    handshake.map((item) => item.kind).join(",") !==
      "state,handshakeAccepted,state,capabilities" ||
    handshake[0].state !== "handshaking" ||
    handshake[2].state !== "unloaded" ||
    handshake[3].cancellationContainment !==
      "identity-invalidation-then-worker-termination"
  )
    fail("handshake");
  send("load");
  await receiveState(reader, instance, "warming");
  send("warm");
  await receiveState(reader, instance, "ready");
  const capabilities = control(await reader.next(), instance);
  if (
    capabilities.kind !== "capabilities" ||
    capabilities.report?.capabilities?.localSpeechGeneration !== "supported"
  )
    fail("capabilities");
  return send;
}
async function synthesizeMessage(instance, language, suffix, long = false) {
  const fixture = await readJson(
    path.join(
      repositoryRoot,
      "packages/shared/fixtures/contracts/tts-protocol-control/v1/valid-synthesize.json",
    ),
  );
  fixture.serviceInstanceId = instance;
  fixture.requestId = `request:layout-${suffix}`;
  fixture.segment.sessionId = `session:layout-${suffix}`;
  fixture.segment.generationId = `generation:layout-${suffix}`;
  fixture.segment.segmentId = `segment:layout-${suffix}`;
  const text =
    language === "es"
      ? "Esta es una prueba breve de narración local."
      : "This is a brief local narration test.";
  fixture.segment.text = long ? Array(10).fill(text).join(" ") : text;
  fixture.segment.sourceRange.end.textOffsetCodePoints = [
    ...fixture.segment.text,
  ].length;
  return fixture;
}
function workIdentity(message) {
  return {
    requestId: message.requestId,
    sessionId: message.segment.sessionId,
    generationId: message.segment.generationId,
    segmentId: message.segment.segmentId,
  };
}
export function assertWorkIdentity(observed, expected) {
  const keys = ["requestId", "sessionId", "generationId", "segmentId"];
  if (
    !observed ||
    Object.keys(observed).length !== keys.length ||
    keys.some(
      (key) => !Object.hasOwn(observed, key) || observed[key] !== expected[key],
    )
  )
    fail("completed-identity");
}
async function completeGeneration(reader, instance, identity) {
  const metadata = control(await reader.next(), instance);
  const audio = await reader.next();
  if (audio.kind !== 2) fail("missing-audio");
  assertAudio(metadata, audio.payload, identity);
  const completed = control(await reader.next(), instance);
  if (completed.kind !== "completed") fail("completed-identity");
  assertWorkIdentity(completed.workIdentity, identity);
  await receiveState(reader, instance, "ready", GENERATION_TIMEOUT_MS);
  return {
    payloadBytes: audio.payload.length,
    audioSeconds: audio.payload.length / 96_000,
  };
}
async function candidateArm(root, language) {
  const service = "piper_service";
  const modelRoot = path.join(root, "voices", language);
  const first = await startService(
    root,
    modelRoot,
    language,
    async ({ child, reader }) => {
      const instance = `service:layout-${service}-${language}-1`;
      const started = Date.now();
      await prepareService(child, reader, instance);
      const prepareMs = Date.now() - started;
      assertNoNetwork(processTrees.get(child).observe(processes()));
      const message = await synthesizeMessage(instance, language, "first");
      child.stdin.write(encodeControl(message));
      await receiveState(reader, instance, "generating", GENERATION_TIMEOUT_MS);
      const generationStart = Date.now();
      const generation = await completeGeneration(
        reader,
        instance,
        workIdentity(message),
      );
      const generationMs = Date.now() - generationStart;
      const cancel = await synthesizeMessage(
        instance,
        language,
        "cancel",
        true,
      );
      child.stdin.write(encodeControl(cancel));
      await receiveState(reader, instance, "generating", GENERATION_TIMEOUT_MS);
      child.stdin.write(
        encodeControl({
          schemaVersion: 1,
          protocolVersion: 1,
          kind: "cancel",
          serviceInstanceId: instance,
          workIdentity: workIdentity(cancel),
        }),
      );
      const cleanupStart = Date.now();
      await terminateTree(child);
      // Native cancellation invalidates ownership before terminating the blocked inference tree.
      // Pending records are deliberately discarded; no cancelled identity can reach a player.
      return {
        prepareMs,
        generationMs,
        ...generation,
        cancellationMs: Date.now() - cleanupStart,
        cancellation: "identity-invalidation-then-worker-termination",
        cancelledIdentity: workIdentity(cancel),
        discardedBufferedFrames: reader.records.length,
      };
    },
  );
  const restart = await startService(
    root,
    modelRoot,
    language,
    async ({ child, reader, exit }) => {
      const instance = `service:layout-${service}-${language}-2`;
      const send = await prepareService(child, reader, instance);
      const message = await synthesizeMessage(instance, language, "restart");
      child.stdin.write(encodeControl(message));
      await receiveState(reader, instance, "generating", GENERATION_TIMEOUT_MS);
      const generation = await completeGeneration(
        reader,
        instance,
        workIdentity(message),
      );
      assertNoNetwork(processTrees.get(child).observe(processes()));
      await shutdownService({ send, reader, instance, exit });
      return { ...generation, cleanShutdown: true };
    },
  );
  return { service, language, root, first, restart };
}
async function malformedInput(root) {
  const child = spawn(
    path.join(root, "runtime/python.exe"),
    ["-I", "-B", "-m", "voxleaf_tts.service"],
    {
      cwd: root,
      env: childEnvironment(process.env),
      windowsHide: true,
    },
  );
  const reader = new FrameReader(child.stdout);
  child.stderr.resume();
  const exit = new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code) => resolve(code));
  });
  return withChild(child, async () => {
    const header = Buffer.alloc(12);
    header.write("VLTP");
    header.writeUInt16BE(1, 4);
    header[6] = 1;
    header.writeUInt32BE(MAX_CONTROL_BYTES + 1, 8);
    child.stdin.end(header);
    const rejection = control(await reader.next(CLEANUP_TIMEOUT_MS));
    if (
      rejection.kind !== "protocolRejected" ||
      rejection.reason !== "over-limit"
    )
      fail("malformed-rejection");
    const code = await Promise.race([
      exit,
      delay(CLEANUP_TIMEOUT_MS).then(() => fail("malformed-timeout")),
    ]);
    if (code !== 1) fail("malformed-exit");
    return { reason: rejection.reason, exitCode: code };
  });
}

async function audioFileSnapshot(roots) {
  const records = [];
  async function visit(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const target = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) fail("filesystem-link");
      if (entry.isDirectory()) await visit(target);
      else if (/\.(?:wav|mp3|ogg|flac|pcm|m4a)$/iu.test(entry.name)) {
        const info = await lstat(target);
        records.push(`${target}:${info.size}:${info.mtimeMs}`);
      }
    }
  }
  for (const root of roots) {
    const info = await lstat(root).catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
    if (!info) continue;
    if (info.isSymbolicLink()) fail("filesystem-link");
    await visit(root);
  }
  return {
    count: records.length,
    identity: createHash("sha256")
      .update(records.sort().join("\n"))
      .digest("hex"),
  };
}
export function selectAdapterLayoutArms(portfolio) {
  const requiredPairs = [
    ["piper-1-4-2-onnx-cpu-es-es-davefx-medium-v1", "es"],
    ["piper-1-4-2-onnx-cpu-en-us-joe-medium-v1", "en"],
  ];
  return requiredPairs.map(([profileId, language]) => {
    const matches = portfolio.filter(
      (arm) => arm.profileId === profileId && arm.language === language,
    );
    if (matches.length !== 1) fail("desktop-arm");
    return matches[0];
  });
}
export async function desktopEvidence(binary, root = repositoryRoot) {
  const native = path.join(root, "apps/desktop/src-tauri");
  const historical = await readJson(
    path.join(native, "release/windows-package-evidence-v4.json"),
  );
  const matches = (record) =>
    record?.package?.applicationBinary?.sha256 === binary.sha256 &&
    record.package.applicationBinary.sizeBytes === binary.sizeBytes;
  if (matches(historical)) return historical;

  const name = `VoxLeaf_${APP_VERSION}_x64-setup.exe`;
  const installer = path.join(native, "target/release/bundle/nsis", name);
  try {
    const record = await readJson(`${installer}.evidence.json`);
    const build = await readJson(`${installer}.build-authority.json`);
    if (
      matches(record) &&
      record.application.version === APP_VERSION &&
      record.application.identifier === "com.voxleaf.desktop" &&
      record.package.target === "nsis" &&
      record.package.installer.fileName === name &&
      record.payload.releaseLockedRuntime === true &&
      build.schemaVersion === 1 &&
      build.binarySha256 === binary.sha256 &&
      build.installerSha256 === record.package.installer.sha256 &&
      build.authority.releaseConfigSha256 ===
        record.authority.releaseConfigSha256 &&
      build.authority.piperRuntimeManifestSha256 ===
        record.authority.piperRuntimeManifestSha256 &&
      build.authority.releaseConfigSha256 ===
        (await hashFile(path.join(native, "tauri.release.conf.json"))) &&
      build.authority.piperRuntimeManifestSha256 ===
        (await hashFile(
          path.join(root, "services/tts/release/core/runtime-manifest-v1.json"),
        )) &&
      build.installerSha256 === (await hashFile(installer))
    )
      return record;
  } catch {
    fail("desktop-binary-identity");
  }
  fail("desktop-binary-identity");
}
async function desktop(options) {
  const binary = await fileIdentity(options.executable);
  const expected = await desktopEvidence(binary);
  const desktopRoot = path.dirname(options.executable);
  const observedRoots = [desktopRoot, options.applicationDataRoot];
  const audioBefore = await audioFileSnapshot(observedRoots);
  const piperRoot = path.join(
    desktopRoot,
    "resources/tts/voxleaf-piper-core-v1",
  );
  const manifest = await readJson(
    path.join(piperRoot, "runtime-manifest-v1.json"),
  );
  const piper = await verifyTree(
    piperRoot,
    manifest,
    "runtime-manifest-v1.json",
  );
  if (piper.manifestSha256 !== expected.authority.piperRuntimeManifestSha256)
    fail("desktop-piper-identity");
  verifyModuleClosure(manifest, PIPER_MODULES);
  const python = path.join(piperRoot, "runtime/python.exe");
  assertFirewall(python);
  const arms = selectAdapterLayoutArms(BILINGUAL_PORTFOLIO_ARMS);
  const results = [];
  for (const arm of arms) {
    const seen = new Map();
    let requestedRuntimeObserved = false;
    let ownership;
    const observedInterpreters = new Set();
    const child = spawn(
      process.execPath,
      [
        path.join(
          repositoryRoot,
          "apps/desktop/scripts/native-startup-smoke.mjs",
        ),
        `--executable=${options.executable}`,
        ...nativeRunnerArguments(arm),
      ],
      {
        cwd: repositoryRoot,
        env: childEnvironment(process.env),
        stdio: "inherit",
        windowsHide: true,
      },
    );
    processArms.set(child, `${arm.profileId}:${arm.language}`);
    await withChild(child, async (_, tree) => {
      ownership = tree;
      let settled = false;
      let outcome;
      child.once("exit", (code, signal) => {
        outcome = { code, signal };
        settled = true;
      });
      child.once("error", () => {
        outcome = { code: 1 };
        settled = true;
      });
      const deadline = Date.now() + ARM_TIMEOUT_MS;
      while (!settled) {
        if (Date.now() > deadline) fail("desktop-timeout");
        const snapshot = processes();
        const owned = tree.observe(snapshot);
        for (const item of owned)
          if (/python(?:w)?\.exe$/iu.test(item.ExecutablePath ?? "")) {
            if (
              !samePath(item.ExecutablePath, python) ||
              !item.CommandLine?.includes("voxleaf_tts.piper_service")
            )
              fail("desktop-runtime-binding");
            requestedRuntimeObserved = true;
            observedInterpreters.add(item.ExecutablePath);
            if (!seen.has(processKey(item)))
              seen.set(
                processKey(item),
                new ProcessTree(snapshot, item.ProcessId, tree.arm),
              );
          }
        // WebDriver's own loopback listeners are allowed; the model tree has none.
        for (const pythonTree of seen.values())
          assertNoNetwork(pythonTree.observe(snapshot));
        await delay(1_000);
      }
      if (
        outcome.code !== 0 ||
        outcome.signal !== null ||
        !requestedRuntimeObserved
      )
        fail("desktop-arm-result");
    });
    const remaining = ownership.observe(processes());
    if (remaining.length)
      ownership.reject("desktop-process-cleanup", remaining);
    results.push({
      profileId: arm.profileId,
      language: arm.language,
      python,
      observedInterpreters: [...observedInterpreters],
      observedChildren: new Set([...seen.values()].map((item) => item.rootId))
        .size,
      status: "passed",
    });
  }
  if ((await fileIdentity(options.executable)).sha256 !== binary.sha256)
    fail("desktop-artifact-drift");
  await verifyTree(piperRoot, manifest, "runtime-manifest-v1.json");
  const audioAfter = await audioFileSnapshot(observedRoots);
  if (JSON.stringify(audioAfter) !== JSON.stringify(audioBefore))
    fail("desktop-audio-filesystem-drift");
  return {
    binary,
    piper,
    arms: results,
    audioFilesystem: { before: audioBefore, after: audioAfter },
  };
}

export async function run(args = process.argv.slice(2)) {
  const options = parseArguments(args);
  const before = await preflight(options);
  const result = {
    schemaVersion: 1,
    mode: options.mode,
    distribution: { published: false, admitted: false },
    bindings: before,
  };
  if (options.mode === "candidate") {
    result.malformed = await malformedInput(options.piperRoot);
    result.arms = [];
    for (const language of ["es", "en"])
      result.arms.push(await candidateArm(options.piperRoot, language));
  } else if (options.mode === "desktop")
    result.desktop = await desktop(options);
  const after = await preflight(options);
  if (JSON.stringify(before) !== JSON.stringify(after)) fail("artifact-drift");
  result.status = "passed";
  await mkdir(path.dirname(options.receipt), { recursive: true });
  await writeFile(options.receipt, JSON.stringify(result, null, 2) + "\n", {
    flag: "wx",
  });
  console.log(`tts-adapter-layout-host:${options.mode}:passed`);
}
if (
  process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url
) {
  try {
    await run();
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : "tts-adapter-layout-host:failed",
    );
    process.exitCode = 1;
  }
}
