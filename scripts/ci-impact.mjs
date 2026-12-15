import { spawnSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// Each level includes all earlier checks. Keep uncertain inputs on the full path.
const reasons = {
  editorial: "editorial documentation or portfolio assets",
  short: "isolated tests or portfolio sample",
  reader: "reader, EPUB or browser matrix",
  foundation: "native, narration or benchmark consumers",
  full: "release, dependency, policy or unclassified input",
};
const levels = Object.keys(reasons);

const desktopUnitTests = new Set([
  "apps/desktop/src/App.test.tsx",
  "apps/desktop/src/app-reader-restoration.test.ts",
  "apps/desktop/src/vite-config.test.ts",
  "apps/desktop/src/settings/app-preference-effects.test.tsx",
  "apps/desktop/src/settings/narration-settings-actions.test.ts",
  "apps/desktop/src/settings/ReaderSettingsDialog.test.tsx",
  "apps/desktop/src/integration/package-reader-matrix.test.tsx",
]);

// These UI inputs do not participate in EPUB preparation. Keep the complete
// browser suite for presentation changes because they can affect geometry.
const presentation = new Set([
  "apps/desktop/src/styles.css",
  "apps/desktop/src/styles/accessibility-and-responsive.css",
  "apps/desktop/src/styles/narration-and-publication-states.css",
  "apps/desktop/src/styles/reader-shell-and-settings.css",
  "apps/desktop/src/styles/reader.css",
  "apps/desktop/src/styles/shell-and-publication.css",
  "apps/desktop/src/reader/ParagraphLeaf.tsx",
  "apps/desktop/src/reader/ReaderErrorBoundary.tsx",
  "apps/desktop/src/reader/ReaderPreferences.tsx",
]);

// Standalone specs outside reader-narration-bugfixes. Keep helpers, new
// specs and the file owning the long journeys on the complete route.
const independentSpecs = new Set([
  "apps/desktop/tests/browser/active-visual-locator.smoke.spec.ts",
  "apps/desktop/tests/browser/foundation.smoke.spec.ts",
  "apps/desktop/tests/browser/large-chapter.smoke.spec.ts",
  "apps/desktop/tests/browser/reader-epub-corrections.smoke.spec.ts",
  "apps/desktop/tests/browser/reader-image-lifecycle.smoke.spec.ts",
  "apps/desktop/tests/browser/reader-reflow-restoration.smoke.spec.ts",
  "apps/desktop/tests/browser/synchronization-feasibility.smoke.spec.ts",
]);

function nativeOrBenchmarkSource(path) {
  return (
    /^apps\/desktop\/src-tauri\/src\/.+\.rs$/u.test(path) ||
    /^services\/tts\/benchmarks\/.+\.py$/u.test(path)
  );
}

function classify(path) {
  if (path === "docs/development/release-security-and-distribution.md") {
    return "full";
  }
  if (
    path === "docs/architecture/system-diagram.md" ||
    path === "docs/architecture/system-diagram-compact.md" ||
    path === "docs/portfolio/assets/reader.jpg" ||
    path === "docs/portfolio/assets/voxleaf-cover.png" ||
    /^(?:README|CONTRIBUTING|SECURITY|AGENTS|docs\/README)\.md$/u.test(path) ||
    /^docs\/(?:development|plans|portfolio|product)\/[^/]+\.md$/u.test(path)
  ) {
    return "editorial";
  }
  if (
    desktopUnitTests.has(path) ||
    /^docs\/portfolio\/sample\/(?:chapter\.xhtml|spanish\.xhtml|nav\.xhtml|package\.opf)$/u.test(
      path,
    ) ||
    /^scripts\/portfolio-sample(?:\.test)?\.mjs$/u.test(path)
  ) {
    return "short";
  }
  // WebView2 covers local files, raster loading and restoration. Narration
  // inputs also belong to frozen benchmark checks.
  if (
    /^packages\/epub\/src\/(?:resource|narration)\/.+\.ts$/u.test(path) ||
    /^apps\/desktop\/src\/tts\/.+\.tsx?$/u.test(path) ||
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
  if (nativeOrBenchmarkSource(path)) {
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
  // Chromium uses Vite with simulated IPC. Only this suite can be shortened
  // for these inputs. Keep native, EPUB and dependency checks at their level.
  const nativeOnly = paths.every(
    (path) =>
      nativeOrBenchmarkSource(path) ||
      path === "services/tts/uv.lock" ||
      path === "apps/desktop/src-tauri/Cargo.toml" ||
      path === "apps/desktop/src-tauri/Cargo.lock",
  );
  let reason = [...affected].map((key) => reasons[key]).join(" + ");
  if (nativeOnly) reason += " (short Chromium for Rust or Python inputs only)";
  if (level === "short") reason += " (short EPUB and Chromium)";
  const readerPR = pr && level === "reader";
  const omitLongChromium =
    readerPR && paths.every((path) => independentSpecs.has(path));
  const shortEpub =
    omitLongChromium ||
    (readerPR && paths.every((path) => presentation.has(path)));
  if (shortEpub) reason += " (short EPUB)";
  if (omitLongChromium)
    reason += " (independent specs, omit three long Chromium journeys)";
  return { level, reason, nativeOnly, shortEpub, omitLongChromium };
}

export function checksFor({
  level,
  nativeOnly = false,
  shortEpub = false,
  omitLongChromium = false,
}) {
  if (!levels.includes(level)) throw new Error("Invalid CI selection");
  const foundation = level === "foundation" || level === "full";
  return {
    foundation,
    frontend: level === "short" || level === "reader",
    code: level !== "editorial",
    short: level === "short" || shortEpub,
    shortChromium: level === "short" || nativeOnly,
    omitLongChromium,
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
  const outputs = Object.entries(checksFor(selection))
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
