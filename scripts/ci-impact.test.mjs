import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { checksFor, selectImpact } from "./ci-impact.mjs";

const before = "1".repeat(40);
const after = "2".repeat(40);
const mergeBase = "3".repeat(40);
const push = { before, after };
const pr = {
  pull_request: { base: { sha: before }, head: { sha: after } },
  sender: { login: "dependabot[bot]" },
};

test("a push selects the union, including deletions and both sides of a move", () => {
  for (const [expected, ...paths] of [
    ["editorial", "README.md", "docs/development/testing.md"],
    [
      "editorial",
      "docs/architecture/system-diagram.md",
      "docs/architecture/system-diagram-compact.md",
    ],
    [
      "editorial",
      "docs/portfolio/assets/reader.jpg",
      "docs/portfolio/assets/voxleaf-cover.png",
    ],
    ["full", "docs/architecture/system-diagram-draft.md"],
    ["full", "docs/portfolio/assets/reader.png"],
    ["short", "apps/desktop/src/App.test.tsx"],
    ["short", "apps/desktop/src/app-reader-restoration.test.ts"],
    ["short", "apps/desktop/src/vite-config.test.ts"],
    ["short", "apps/desktop/src/settings/app-preference-effects.test.tsx"],
    ["short", "apps/desktop/src/settings/narration-settings-actions.test.ts"],
    ["short", "apps/desktop/src/settings/ReaderSettingsDialog.test.tsx"],
    ["short", "apps/desktop/src/integration/package-reader-matrix.test.tsx"],
    ["full", "apps/desktop/src/App.tsx"],
    ["full", "apps/desktop/src/settings/unknown.test.ts"],
    ["full", "apps/desktop/src/integration/unknown.test.tsx"],
    ["short", "docs/portfolio/sample/chapter.xhtml"],
    ["short", "docs/portfolio/sample/spanish.xhtml"],
    ["full", "docs/portfolio/sample/unknown.xhtml"],
    ["short", "apps/desktop/src/file-ingress/local-epub-file.test.ts"],
    ["short", "packages/epub/src/resource/opened-publication.test.ts"],
    ["short", "packages/epub/src/narration/narration-normalizer.test.ts"],
    ["short", "apps/desktop/src/tts/adaptive-buffer-scheduler.test.ts"],
    [
      "short",
      "apps/desktop/src/tts/controls/AdaptivePreparationControls.test.tsx",
    ],
    ["short", "apps/desktop/src/tts/transport/process-client.test.ts"],
    ["short", "apps/desktop/src/reader/SemanticDocument.test.tsx"],
    ["short", "apps/desktop/src/reader/images/SemanticRasterImage.test.tsx"],
    [
      "short",
      "README.md",
      "apps/desktop/src/reader/ReaderPublication.test.tsx",
    ],
    ["reader", "packages/epub/src/archive/archive-inventory.ts"],
    [
      "reader",
      "packages/epub/src/integration/narration-preparation-matrix.test.ts",
    ],
    ["reader", "apps/desktop/tests/browser/foundation.smoke.spec.ts"],
    [
      "reader",
      "apps/desktop/src/styles.css",
      "docs/portfolio/sample/nav.xhtml",
    ],
    ["foundation", "packages/epub/src/narration/narration-normalizer.ts"],
    [
      "foundation",
      "apps/desktop/src/tts/controls/AdaptivePreparationControls.tsx",
    ],
    ["foundation", "apps/desktop/src/tts/transport/process-client.ts"],
    [
      "foundation",
      "apps/desktop/src/tts/AdaptivePreparationControls.tsx",
      "apps/desktop/src/tts/controls/AdaptivePreparationControls.tsx",
    ],
    [
      "foundation",
      "packages/epub/src/narration/narration-normalizer.test.ts",
      "apps/desktop/src/tts/adaptive-buffer-scheduler.ts",
    ],
    [
      "full",
      "apps/desktop/src/tts/controls/AdaptivePreparationControls.test.tsx",
      "pnpm-lock.yaml",
    ],
    ["foundation", "apps/desktop/src-tauri/src/main.rs", "README.md"],
    ["foundation", "apps/desktop/src/file-ingress/local-epub-file.ts"],
    ["foundation", "apps/desktop/src/publication/local-publication-open.ts"],
    [
      "foundation",
      "apps/desktop/src/persistence/reader-position-repository.ts",
    ],
    ["foundation", "apps/desktop/src/reader/images/SemanticRasterImage.tsx"],
    ["foundation", "apps/desktop/src/reader/reader-reflow-restoration.ts"],
    ["foundation", "apps/desktop/src/reader/ReaderPublication.tsx"],
    ["foundation", "apps/desktop/src/reader/SemanticDocument.tsx"],
    ["foundation", "packages/epub/src/resource/raster-resource-catalog.ts"],
    ["foundation", "packages/epub/src/public/open-epub-publication.ts"],
    ["foundation", "packages/epub/src/document/xhtml-projector.ts"],
    ["foundation", "packages/epub/src/security/ingestion-policy.ts"],
    ["full", "docs/development/release-security-and-distribution.md"],
    ["full", "docs/user/windows-release.md", "docs/product/moved.md"],
    ["full", "docs/architecture/narration-normalization-v2.md"],
    ["full", "services/tts/release/core/uv.lock"],
    ["full", "packages/shared/src/index.ts", "apps/desktop/src/styles.css"],
    ["full", ".github/workflows/foundation-checks.yml"],
    ["full", "scripts/ci-impact.mjs"],
    ["full", "packages/epub/unknown"],
    ["full", "packages/epub/src/new-boundary/index.ts"],
    ["full", "README.md\n::error::$(exit 1)"],
    [
      "full",
      "apps/desktop/src/file-ingress/local-epub-file.ts",
      "apps/desktop/src-tauri/Cargo.lock",
    ],
  ]) {
    const selection = selectImpact("push", push, (args) => {
      assert.equal(args[0], "diff");
      assert.ok(args.includes("--no-renames") && args.includes("-z"));
      assert.deepEqual(args.slice(-3), [before, after, "--"]);
      return paths.join("\0") + "\0";
    });
    assert.equal(selection.level, expected, paths.join(", "));
    assert.equal(
      checksFor(selection).shortChromium,
      expected === "short",
      paths.join(", "),
    );
    assert.ok(!selection.reason.includes("::error::"));
  }
});

test("only editorial changes omit all product suites and isolated reader PRs trim expensive cases", () => {
  for (const [level, selected] of [
    ["editorial", []],
    ["short", ["frontend", "code", "short", "shortChromium"]],
    ["reader", ["frontend", "code"]],
    ["foundation", ["foundation", "code"]],
    ["full", ["foundation", "code", "audit"]],
  ]) {
    const checks = checksFor({ level });
    assert.deepEqual(
      Object.keys(checks).filter((key) => checks[key]),
      selected,
    );
  }

  const css = "apps/desktop/src/styles/reader.css";
  const spec = "apps/desktop/tests/browser/foundation.smoke.spec.ts";
  const owner =
    "apps/desktop/tests/browser/reader-narration-bugfixes.smoke.spec.ts";
  const matrix =
    "packages/epub/src/integration/narration-preparation-matrix.test.ts";
  for (const [level, shortEpub, omitLongChromium, ...paths] of [
    [
      "reader",
      true,
      false,
      css,
      "apps/desktop/src/reader/ReaderPreferences.tsx",
    ],
    ["reader", true, true, spec],
    [
      "reader",
      true,
      true,
      spec,
      "apps/desktop/tests/browser/large-chapter.smoke.spec.ts",
    ],
    ["reader", false, false, owner],
    ["reader", false, false, owner, spec],
    ["reader", false, false, "apps/desktop/tests/browser/new.smoke.spec.ts"],
    ["reader", false, false, spec, css],
    ["reader", false, false, css, matrix],
    [
      "reader",
      false,
      false,
      css,
      "packages/epub/src/archive/archive-inventory.ts",
    ],
    [
      "foundation",
      false,
      false,
      spec,
      "apps/desktop/src/reader/reader-reflow-restoration.ts",
    ],
    ["full", false, false, spec, "apps/desktop/tests/browser/helper.ts"],
    ["full", false, false, spec, "pnpm-lock.yaml"],
  ]) {
    const diff = paths.join("\0") + "\0";
    const selection = selectImpact("pull_request", pr, ([command]) =>
      command === "merge-base" ? mergeBase : diff,
    );
    const complete = checksFor({ level });
    assert.deepEqual(
      checksFor(selection),
      { ...complete, short: shortEpub, omitLongChromium },
      paths.join(", "),
    );
    assert.deepEqual(
      checksFor(selectImpact("push", push, () => diff)),
      complete,
      paths.join(", "),
    );
  }
});

test("only Chromium is shortened for isolated Rust and Python inputs", () => {
  const rust = "apps/desktop/src-tauri/src/ipc/commands.rs";
  const benchmark = "services/tts/benchmarks/runner.py";
  const cargo = "apps/desktop/src-tauri/Cargo.lock";
  const uv = "services/tts/uv.lock";
  for (const [level, shortChromium, ...paths] of [
    ["foundation", true, rust, benchmark],
    ["full", true, uv],
    ["full", true, cargo],
    ["full", true, "apps/desktop/src-tauri/Cargo.toml", benchmark, rust, uv],
    ["full", false, cargo, "apps/desktop/src/App.test.tsx"],
    ["full", false, uv, ".github/workflows/foundation-checks.yml"],
    ["full", false, rust, "pnpm-lock.yaml"],
    ["foundation", false, benchmark, "apps/desktop/src/styles.css"],
    ["full", false, "apps/desktop/src-tauri/build.rs"],
    ["full", false, "services/tts/release/core/uv.lock"],
  ]) {
    for (const [event, payload] of [
      ["push", push],
      ["pull_request", pr],
    ]) {
      const selection = selectImpact(event, payload, ([command]) =>
        command === "merge-base" ? mergeBase : paths.join("\0") + "\0",
      );
      assert.equal(selection.level, level);
      assert.deepEqual(
        checksFor(selection),
        { ...checksFor({ level }), shortChromium },
        paths.join(", "),
      );
      if (shortChromium) assert.match(selection.reason, /short Chromium/);
    }
  }
});

test("bot PRs use the merge base and cannot bypass dependency checks", () => {
  const result = selectImpact("pull_request", pr, (args) => {
    if (args[0] === "merge-base") {
      assert.deepEqual(args, ["merge-base", "--all", before, after]);
      return mergeBase + "\n";
    }
    assert.deepEqual(args.slice(-3), [mergeBase, after, "--"]);
    return "pnpm-lock.yaml\0";
  });
  assert.equal(result.level, "full");
  assert.deepEqual(checksFor(result), {
    foundation: true,
    frontend: false,
    code: true,
    short: false,
    shortChromium: false,
    omitLongChromium: false,
    audit: true,
  });
});

test("unavailable or ambiguous history, incomplete output and dispatches run everything", () => {
  for (const event of [
    "schedule",
    "workflow_dispatch",
    "push",
    "pull_request",
  ]) {
    const selection = selectImpact(event, {}, assert.fail);
    assert.equal(selection.level, "full");
    assert.equal(checksFor(selection).shortChromium, false);
  }
  for (const value of [null, "", "README.md", "README.md\0\0", "\uFFFD\0"]) {
    const selection = selectImpact("push", push, () => value);
    assert.equal(selection.level, "full");
    assert.equal(checksFor(selection).shortChromium, false);
  }
  assert.equal(
    selectImpact("pull_request", pr, () => before + "\n" + after).level,
    "full",
  );
  assert.equal(
    selectImpact("push", { before: "0".repeat(40), after }, assert.fail).level,
    "full",
  );
});

test("broken selection raises a workflow failure instead of an empty success", () => {
  assert.throws(() => checksFor({ level: "typo" }), /Invalid CI selection/);
  const script = fileURLToPath(new URL("./ci-impact.mjs", import.meta.url));
  const failed = spawnSync(process.execPath, [script], {
    env: { ...process.env, GITHUB_EVENT_PATH: script },
    encoding: "utf8",
  });
  assert.notEqual(failed.status, 0);
  assert.match(failed.stderr, /SyntaxError/);
});

test("Chromium filters select each intended journey exactly once", () => {
  const desktop = new URL("../apps/desktop/", import.meta.url);
  const cli = createRequire(new URL("package.json", desktop)).resolve(
    "@playwright/test/cli",
  );
  const longFilter = "@ci-long-(lazy-image|vf-0048|rcf-16)( |$)";
  const workflow = readFileSync(
    new URL("../.github/workflows/foundation-checks.yml", import.meta.url),
    "utf8",
  );
  assert.ok(workflow.includes("--grep-invert '" + longFilter + "'"));
  const result = spawnSync(
    process.execPath,
    [
      cli,
      "test",
      "--list",
      "--reporter=json",
      "--grep",
      "@ci-short-|" + longFilter,
    ],
    { cwd: desktop, encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
  const { suites } = JSON.parse(result.stdout);
  const specs = suites.flatMap(function collect(suite) {
    return [...suite.specs, ...(suite.suites ?? []).flatMap(collect)];
  });
  const journeys = specs.map((spec) => {
    assert.deepEqual(
      spec.tests.map((item) => item.expectedStatus),
      ["passed"],
    );
    // The Playwright JSON reporter strips the leading @ from tags.
    const tags = spec.tags.filter((tag) => /^ci-(short|long)-/u.test(tag));
    assert.equal(tags.length, 1);
    if (tags[0].startsWith("ci-long-")) {
      assert.match(spec.file, /reader-narration-bugfixes\.smoke\.spec\.ts$/u);
    }
    return [tags[0], spec.title];
  });
  assert.deepEqual(journeys.sort(), [
    [
      "ci-long-lazy-image",
      "renders a local raster first encountered after thirty seconds of real reading time",
    ],
    [
      "ci-long-rcf-16",
      "NCC final RCF-16 device completion retains newer inspected viewport and exact heard checkpoint",
    ],
    [
      "ci-long-vf-0048",
      "VF-0048 LCF completed narration restarts from visible passage and paragraph leaf",
    ],
    [
      "ci-short-ncx",
      "opens an EPUB 2 book and follows its nested NCX target without external requests",
    ],
    [
      "ci-short-pause-resume",
      "RCF-17 paused manual inspection survives typography and Resume follows",
    ],
    [
      "ci-short-stop-reopen",
      "VF-0136 persists trusted PageDown from a focused publication link after Stop",
    ],
  ]);
});

test("both workflows keep independent, blocking jobs even if selection fails", () => {
  for (const [workflow, jobs] of [
    ["foundation-checks", 4],
    ["release-audit", 1],
  ]) {
    const yaml = readFileSync(
      new URL("../.github/workflows/" + workflow + ".yml", import.meta.url),
      "utf8",
    );
    assert.equal(
      yaml.match(/run: node scripts\/ci-impact\.mjs/g)?.length,
      jobs,
    );
    assert.doesNotMatch(
      yaml,
      /^ {4}(?:if|needs|paths(?:-ignore)?):|^\s*continue-on-error:/m,
    );
  }
});
