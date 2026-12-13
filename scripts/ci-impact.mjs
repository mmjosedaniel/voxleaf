import { spawnSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// Each level includes all earlier checks. Keep uncertain inputs on the full path.
const reasons = {
  editorial: "editorial Markdown",
  short: "isolated tests or portfolio sample",
  reader: "reader, EPUB or browser matrix",
  foundation: "native, narration or benchmark consumers",
  full: "release, dependency, policy or unclassified input",
};
const levels = Object.keys(reasons);

function classify(path) {
  if (path === "docs/development/release-security-and-distribution.md") {
    return "full";
  }
  if (
    /^(?:README|CONTRIBUTING|SECURITY|AGENTS|docs\/README)\.md$/u.test(path) ||
    /^docs\/(?:development|plans|portfolio|product)\/[^/]+\.md$/u.test(path)
  ) {
    return "editorial";
  }
  if (
    /^docs\/portfolio\/sample\/(?:chapter\.xhtml|nav\.xhtml|package\.opf)$/u.test(
      path,
    ) ||
    /^scripts\/portfolio-sample(?:\.test)?\.mjs$/u.test(path)
  ) {
    return "short";
  }
  // WebView2 exercises local files, raster loading, and restoration after restart.
  if (
    /^packages\/epub\/src\/resource\/.+\.ts$/u.test(path) ||
    path === "packages/epub/src/public/open-epub-publication.ts" ||
    path === "packages/epub/src/document/xhtml-projector.ts" ||
    path === "packages/epub/src/security/ingestion-policy.ts" ||
    /^apps\/desktop\/src\/(?:file-ingress|publication|persistence|reader\/images)\/.+\.(?:tsx?|css)$/u.test(
      path,
    ) ||
    path === "apps/desktop/src/reader/reader-reflow-restoration.ts" ||
    path === "apps/desktop/src/reader/SemanticDocument.tsx" ||
    path === "apps/desktop/src/reader/ReaderPublication.tsx"
  ) {
    return /\.test\.tsx?$/u.test(path) ? "short" : "foundation";
  }
  // Narration inputs also belong to frozen benchmark checks.
  if (
    /^packages\/epub\/src\/narration\/.+\.ts$/u.test(path) ||
    /^apps\/desktop\/src\/tts\/.+\.tsx?$/u.test(path) ||
    /^apps\/desktop\/src-tauri\/src\/.+\.rs$/u.test(path) ||
    /^services\/tts\/benchmarks\/.+\.py$/u.test(path)
  ) {
    return "foundation";
  }
  // Never filter the dense matrix itself when its own tests change.
  if (
    path ===
      "packages/epub/src/integration/narration-preparation-matrix.test.ts" ||
    /^apps\/desktop\/tests\/browser\/.+\.smoke\.spec\.ts$/u.test(path)
  ) {
    return "reader";
  }
  if (
    /^packages\/epub\/src\/(?:(?:archive|book|container|document|integration|locator|navigation|package|paths|public|security|testing|xml)\/.+|index(?:\.test)?)\.ts$/u.test(
      path,
    ) ||
    /^apps\/desktop\/src\/(?:reader|styles)\/.+\.(?:tsx?|css)$/u.test(path) ||
    path === "apps/desktop/src/styles.css"
  ) {
    return /\.test\.tsx?$/u.test(path) ? "short" : "reader";
  }
  // Includes release inputs, the bundled Windows guide, dependency and CI
  // policy changes, shared contracts, and unknown paths.
  return "full";
}

function git(args) {
  const result = spawnSync("git", args, { maxBuffer: 16 * 1024 * 1024 });
  if (result.error && result.error.code !== "ENOBUFS") throw result.error;
  if (result.error || result.status !== 0) return null;
  return result.stdout.toString("utf8");
}

function validSha(sha) {
  return (
    typeof sha === "string" && /^[0-9a-f]{40}$/u.test(sha) && !/^0+$/u.test(sha)
  );
}

export function selectImpact(event, payload, runGit = git) {
  if (event !== "pull_request" && event !== "push") {
    return { level: "full", reason: "manual, scheduled or unknown event" };
  }
  const pr = event === "pull_request";
  let base = pr ? payload.pull_request?.base?.sha : payload.before;
  const head = pr ? payload.pull_request?.head?.sha : payload.after;
  const fallback = {
    level: "full",
    reason: "missing history or incomplete diff",
  };
  if (!validSha(base) || !validSha(head)) return fallback;
  if (pr) {
    base = runGit(["merge-base", "--all", base, head])?.trim();
    if (!validSha(base)) return fallback;
  }
  // A move is a deletion and an addition. Do not split names on whitespace,
  // interpolate them in a command or write them to workflow logs/outputs.
  const diff = runGit([
    "diff",
    "--no-renames",
    "--no-ext-diff",
    "--ignore-submodules=none",
    "--name-only",
    "-z",
    base,
    head,
    "--",
  ]);
  if (!diff?.endsWith("\0") || diff.includes("\uFFFD")) return fallback;
  const paths = diff.slice(0, -1).split("\0");
  if (paths.includes("")) return fallback;
  const affected = new Set(paths.map(classify));
  const level = levels.findLast((item) => affected.has(item));
  return {
    level,
    reason: [...affected].map((key) => reasons[key]).join(" + "),
  };
}

export function checksFor(level) {
  if (!levels.includes(level)) throw new Error("Invalid CI selection");
  const foundation = level === "foundation" || level === "full";
  return {
    foundation,
    frontend: level === "short" || level === "reader",
    code: level !== "editorial",
    short: level === "short",
    audit: level === "full",
  };
}

if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
  const { GITHUB_EVENT_NAME, GITHUB_EVENT_PATH, GITHUB_OUTPUT } = process.env;
  const selection = selectImpact(
    GITHUB_EVENT_NAME,
    JSON.parse(readFileSync(GITHUB_EVENT_PATH, "utf8")),
  );
  const outputs = Object.entries(checksFor(selection.level))
    .map(([key, value]) => key + "=" + value)
    .join("\n");
  console.log(
    "CI selection: %s (%s). Ubuntu checks evidence. Job gates:\n%s",
    selection.level,
    selection.reason,
    outputs,
  );
  appendFileSync(GITHUB_OUTPUT, outputs + "\n");
}
