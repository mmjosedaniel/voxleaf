import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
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
    ["short", "docs/portfolio/sample/chapter.xhtml"],
    ["short", "apps/desktop/src/file-ingress/local-epub-file.test.ts"],
    ["short", "packages/epub/src/resource/opened-publication.test.ts"],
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
    assert.ok(!selection.reason.includes("::error::"));
  }
});

test("only editorial changes omit all product suites", () => {
  for (const [level, selected] of [
    ["editorial", []],
    ["short", ["frontend", "code", "short"]],
    ["reader", ["frontend", "code"]],
    ["foundation", ["foundation", "code"]],
    ["full", ["foundation", "code", "audit"]],
  ]) {
    const checks = checksFor(level);
    assert.deepEqual(
      Object.keys(checks).filter((key) => checks[key]),
      selected,
    );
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
  assert.deepEqual(checksFor(result.level), {
    foundation: true,
    frontend: false,
    code: true,
    short: false,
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
    assert.equal(selectImpact(event, {}, assert.fail).level, "full");
  }
  for (const value of [null, "", "README.md", "README.md\0\0", "\uFFFD\0"]) {
    assert.equal(selectImpact("push", push, () => value).level, "full");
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
  assert.throws(() => checksFor("typo"), /Invalid CI selection/);
  const script = fileURLToPath(new URL("./ci-impact.mjs", import.meta.url));
  const failed = spawnSync(process.execPath, [script], {
    env: { ...process.env, GITHUB_EVENT_PATH: script },
    encoding: "utf8",
  });
  assert.notEqual(failed.status, 0);
  assert.match(failed.stderr, /SyntaxError/);
});

test("both workflows keep independent, blocking jobs even if selection fails", () => {
  for (const [workflow, jobs] of [
    ["foundation-checks", 3],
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
