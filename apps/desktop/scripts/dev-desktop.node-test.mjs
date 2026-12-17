import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  truncateSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

import core from "../../../services/tts/release/core/source-manifest-v1.json" with { type: "json" };
import { configureDevVoices } from "./dev-desktop.mjs";

function workspace(t) {
  const root = mkdtempSync(join(tmpdir(), "voxleaf dev "));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const python = join(
    root,
    "services/tts/release/core/.venv/Scripts/python.exe",
  );
  mkdirSync(dirname(python), { recursive: true });
  writeFileSync(python, "test");
  const roots = {};
  for (const { language, sourceDirectory, artifacts } of core.voices) {
    const directory = join(root, sourceDirectory);
    roots[language] = directory;
    mkdirSync(directory, { recursive: true });
    for (const { filename, sizeBytes } of artifacts) {
      // Only file metadata is needed. No model data is read or copied.
      const path = join(directory, filename);
      writeFileSync(path, "");
      truncateSync(path, sizeBytes);
    }
  }
  const en = {
    VOXLEAF_TTS_PIPER_EN_ENABLED: "1",
    VOXLEAF_TTS_PIPER_EN_PYTHON: python,
    VOXLEAF_TTS_PIPER_EN_MODEL_ROOT: roots.en,
  };
  const es = {
    VOXLEAF_TTS_PIPER_ENABLED: "1",
    VOXLEAF_TTS_PIPER_PYTHON: python,
    VOXLEAF_TTS_PIPER_MODEL_ROOT: roots.es,
  };
  function detect(env = {}) {
    configureDevVoices(root, env);
    return env;
  }
  return { python, roots, en, es, detect };
}

test("only complete voices with the core interpreter are detected", (t) => {
  const { python, roots, en, es, detect } = workspace(t);
  assert.deepEqual(detect(), { ...en, ...es });

  const card = join(roots.es, "MODEL_CARD");
  renameSync(card, card + ".part");
  assert.deepEqual(detect(), en);
  truncateSync(join(roots.en, "en_US-joe-medium.onnx"), 1);
  assert.deepEqual(detect(), {});
  renameSync(card + ".part", card);
  assert.deepEqual(detect(), es);
  rmSync(python);
  assert.deepEqual(detect(), {});
});

test("explicit settings own only their language, including partial and disabled profiles", (t) => {
  const { en, es, detect } = workspace(t);
  for (const manual of [
    { VOXLEAF_TTS_PIPER_ENABLED: "0" },
    { voxleaf_tts_piper_enabled: "" },
    { VOXLEAF_TTS_PIPER_PYTHON: "custom" },
    { VOXLEAF_TTS_PIPER_MODEL_ROOT: "custom" },
    { ...es, VOXLEAF_TTS_PIPER_MODEL_ROOT: "custom" },
  ]) {
    assert.deepEqual(detect({ ...manual }), { ...manual, ...en });
  }
  const manual = { VOXLEAF_TTS_PIPER_EN_ENABLED: "1" };
  assert.deepEqual(detect({ ...manual }), { ...manual, ...es });
});
