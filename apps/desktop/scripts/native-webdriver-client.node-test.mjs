import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import { JSDOM } from "jsdom";

import { selectAdaptiveTtsAlternateProfile } from "./adaptive-tts-profile-selection.mjs";

import {
  runWebDriverElementInteractionWithRetry,
  runWebDriverInteractionWithRetry,
  WebDriverClient,
  WebDriverClientError,
} from "./native-webdriver-client.mjs";
import {
  assertNativeSmokeInvariant,
  assertNativeSmokeInvariants,
  nativeSmokeInvariantFailureCode,
  NativeSmokeInvariantError,
  resolveNativeSmokeExecutable,
} from "./native-smoke-invariants.mjs";

const ELEMENT_KEY = "element-6066-11e4-a52e-4f735466cecf";

test("CAF-R4b.3 readiness requires explicit true", async () => {
  let ready = false;
  const fake = await startServer(() => ({ body: { value: { ready } } }));
  try {
    const client = new WebDriverClient(fake.endpoint);
    assert.equal(await client.isReady(), false);
    ready = true;
    assert.equal(await client.isReady(), true);
  } finally {
    await fake.stop();
  }
});

test("CAF-R5.3 failed DELETE retains exclusive retry ownership", async (t) => {
  let deletes = 0;
  let finish;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  t.mock.method(globalThis, "fetch", async (_url, options) => {
    if (options.method === "DELETE") {
      deletes += 1;
      if (deletes === 1) throw new Error("synthetic transport failure");
      await pending;
      return {
        ok: false,
        json: async () => ({
          value: { error: "invalid session id", message: "absent" },
        }),
      };
    }
    return { ok: true, json: async () => ({ value: { sessionId: "owned" } }) };
  });
  const client = new WebDriverClient("http://127.0.0.1:1");
  await client.createSession("synthetic", "synthetic");
  await assert.rejects(client.deleteSession(), {
    code: "webdriver-request-failed",
  });
  assert.equal(client.hasSession, true);
  await assert.rejects(client.execute("return true"));
  await assert.rejects(client.createSession("replacement", "replacement"));
  const first = client.deleteSession();
  const second = client.deleteSession();
  finish();
  await Promise.all([first, second]);
  assert.equal(deletes, 2);
  assert.equal(client.hasSession, false);
});

test("SAF-13 aborts an active operation request while session cleanup stays independent", async () => {
  let entered;
  const requested = new Promise((resolve) => {
    entered = resolve;
  });
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  const fake = await startServer(async ({ method, path }) => {
    if (path === "/session")
      return { body: { value: { sessionId: "saf-session" } } };
    if (path.endsWith("/execute/sync")) {
      entered();
      await held;
    }
    if (method === "DELETE") return { body: { value: null } };
    return { body: { value: true } };
  });
  const controller = new globalThis.AbortController();
  const client = new WebDriverClient(fake.endpoint, {
    requestTimeoutMs: 150,
    signal: controller.signal,
  });
  try {
    await client.createSession("synthetic.exe", "synthetic-profile");
    const pending = client.execute("return true;");
    const observed = pending.catch((error) => error);
    await requested;
    controller.abort();
    const error = await observed;
    assert.equal(error.code, "webdriver-operation-cancelled");
    await client.deleteSession();
    assert(fake.requests.some(({ method }) => method === "DELETE"));
  } finally {
    release();
    await fake.stop();
  }
});

for (const mode of ["deadline", "user-cancel", "malformed"]) {
  test(`five-pass 5.4 classifies a WebDriver response body: ${mode}`, async (t) => {
    const { promise: bodyStarted, resolve: startBody } =
      Promise.withResolvers();
    const fetch = globalThis.fetch;
    t.mock.method(globalThis, "fetch", async (url, options) => {
      const response = await fetch(url, options);
      if (url.endsWith("/execute/sync")) {
        assert.equal(response.status, 200);
        const readJson = response.json.bind(response);
        t.mock.method(response, "json", () => {
          const pending = readJson();
          startBody();
          return pending;
        });
      }
      return response;
    });
    const fake = await startServer(({ method, path }) => {
      if (path === "/session")
        return { body: { value: { sessionId: "owned" } } };
      if (method === "DELETE") return { body: { value: null } };
      assert.equal(path, "/session/owned/execute/sync");
      return { rawBody: '{"value":', holdBody: mode !== "malformed" };
    });
    const controller = new globalThis.AbortController();
    const client = new WebDriverClient(fake.endpoint, {
      requestTimeoutMs: 500,
      signal: controller.signal,
    });
    try {
      await client.createSession("synthetic.exe", "synthetic-profile");
      const observed = client.execute("return true;").catch((error) => error);
      assert.equal(
        await Promise.race([
          bodyStarted.then(() => true),
          observed.then(() => false),
        ]),
        true,
        "the client began consuming the body after receiving headers",
      );
      if (mode === "user-cancel") controller.abort();
      const error = await observed;
      assert(error instanceof WebDriverClientError);
      assert.equal(
        error.code,
        {
          deadline: "webdriver-request-timeout",
          "user-cancel": "webdriver-operation-cancelled",
          malformed: "webdriver-response-invalid",
        }[mode],
      );
      await client.deleteSession();
      assert.equal(client.hasSession, false);
      assert.equal(
        fake.requests.filter(({ method }) => method === "DELETE").length,
        1,
      );
    } finally {
      await fake.stop();
    }
  });
}

test("resolves one absolute installed executable without accepting ambiguous paths", () => {
  assert.equal(
    resolveNativeSmokeExecutable(
      [
        "--executable=C:\\Users\\tester\\AppData\\Local\\VoxLeaf\\voxleaf-desktop.exe",
      ],
      "C:\\fallback\\voxleaf-desktop.exe",
      "win32",
    ),
    "C:\\Users\\tester\\AppData\\Local\\VoxLeaf\\voxleaf-desktop.exe",
  );
  assert.equal(
    resolveNativeSmokeExecutable(
      [],
      "C:\\fallback\\voxleaf-desktop.exe",
      "win32",
    ),
    "C:\\fallback\\voxleaf-desktop.exe",
  );
  assert.equal(
    resolveNativeSmokeExecutable(
      [
        "--adaptive-tts-exact-host",
        "--executable",
        "C:\\Users\\tester\\AppData\\Local\\VoxLeaf\\voxleaf-desktop.exe",
      ],
      "C:\\fallback\\voxleaf-desktop.exe",
      "win32",
    ),
    "C:\\Users\\tester\\AppData\\Local\\VoxLeaf\\voxleaf-desktop.exe",
  );
  assert.throws(
    () =>
      resolveNativeSmokeExecutable(
        ["--executable=relative.exe"],
        "C:\\fallback\\voxleaf-desktop.exe",
        "win32",
      ),
    /must be an absolute path/u,
  );
  assert.throws(
    () =>
      resolveNativeSmokeExecutable(
        [
          "--executable=C:\\one\\voxleaf-desktop.exe",
          "--executable=C:\\two\\voxleaf-desktop.exe",
        ],
        "C:\\fallback\\voxleaf-desktop.exe",
        "win32",
      ),
    /provided more than once/u,
  );
  for (const arguments_ of [
    ["--executable"],
    ["--executable", "--adaptive-tts-exact-host"],
    ["--executable", "relative.exe"],
  ]) {
    assert.throws(
      () =>
        resolveNativeSmokeExecutable(
          arguments_,
          "C:\\fallback\\voxleaf-desktop.exe",
          "win32",
        ),
      /must be an absolute path/u,
    );
  }
  assert.throws(
    () =>
      resolveNativeSmokeExecutable(
        [
          "--executable=C:\\one\\voxleaf-desktop.exe",
          "--executable",
          "C:\\two\\voxleaf-desktop.exe",
        ],
        "C:\\fallback\\voxleaf-desktop.exe",
        "win32",
      ),
    /provided more than once/u,
  );
});

async function startServer(handler) {
  const requests = [];
  const server = createServer(async (request, response) => {
    const chunks = [];

    for await (const chunk of request) {
      chunks.push(chunk);
    }

    const rawBody = Buffer.concat(chunks).toString("utf8");
    const body = rawBody.length === 0 ? undefined : JSON.parse(rawBody);
    requests.push({
      body,
      method: request.method,
      path: request.url,
    });
    const result = await handler(requests.at(-1));
    response.writeHead(result.status ?? 200, {
      "content-type": "application/json",
    });
    if (result.holdBody) {
      response.flushHeaders();
      response.write(result.rawBody);
    } else {
      response.end(result.rawBody ?? JSON.stringify(result.body));
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.equal(typeof address, "object");
  const endpoint = `http://127.0.0.1:${address.port}`;

  return {
    endpoint,
    requests,
    stop: async () => {
      const closed = once(server, "close");
      server.close();
      server.closeAllConnections();
      await closed;
    },
  };
}

test("creates a Tauri session and sends bounded WebDriver commands", async () => {
  const fake = await startServer(({ method, path }) => {
    if (method === "GET" && path === "/status") {
      return { body: { value: { ready: true } } };
    }
    if (method === "POST" && path === "/session") {
      return { body: { value: { sessionId: "fixed-session" } } };
    }
    if (method === "POST" && path.endsWith("/element")) {
      return { body: { value: { [ELEMENT_KEY]: "fixed-element" } } };
    }
    return { body: { value: null } };
  });
  const client = new WebDriverClient(fake.endpoint);

  try {
    assert.equal(await client.isReady(), true);
    await client.createSession(
      "C:\\fixed\\voxleaf-desktop.exe",
      "C:\\fixed\\profile",
    );
    assert.equal(client.hasSession, true);
    const element = await client.findElement("#root");
    await client.sendKeys(element, "C:\\fixed\\synthetic.epub");
    await client.execute("return true;");
    await client.setWindowRect(320, 640);
    await client.executeCdp("Network.enable");
    await client.deleteSession();
    assert.equal(client.hasSession, false);

    assert.deepEqual(fake.requests[1].body, {
      capabilities: {
        alwaysMatch: {
          browserName: "wry",
          "ms:loggingPrefs": {
            browser: "ALL",
            performance: "ALL",
          },
          "tauri:options": {
            application: "C:\\fixed\\voxleaf-desktop.exe",
            webviewOptions: {
              userDataFolder: "C:\\fixed\\profile",
            },
          },
        },
      },
    });
    assert.deepEqual(fake.requests[3].body, {
      text: "C:\\fixed\\synthetic.epub",
      value: Array.from("C:\\fixed\\synthetic.epub"),
    });
    assert.equal(
      fake.requests.some(
        ({ body, path }) =>
          path === "/session/fixed-session/window/rect" &&
          body?.width === 320 &&
          body?.height === 640,
      ),
      true,
    );
    assert.equal(
      fake.requests.some(
        ({ path }) => path === "/session/fixed-session/ms/cdp/execute",
      ),
      true,
    );
  } finally {
    await fake.stop();
  }
});

test("contains transport and protocol details behind fixed error codes", async () => {
  const fake = await startServer(() => ({
    body: {
      value: {
        error: "unknown error",
        message: "private driver detail",
      },
    },
    status: 500,
  }));
  const client = new WebDriverClient(fake.endpoint);

  try {
    await assert.rejects(
      client.createSession(
        "C:\\private\\book-name.exe",
        "C:\\private\\profile",
      ),
      (error) =>
        error instanceof WebDriverClientError &&
        error.message === "webdriver-unknown-error" &&
        !error.message.includes("private"),
    );
  } finally {
    await fake.stop();
  }
});

test("classifies retryable element failures without exposing driver details", async () => {
  for (const [protocolCode, expectedCode] of [
    ["stale element reference", "webdriver-stale-element-reference"],
    ["element not interactable", "webdriver-element-not-interactable"],
  ]) {
    const fake = await startServer(() => ({
      body: {
        value: {
          error: protocolCode,
          message: "private driver detail",
        },
      },
      status: 500,
    }));
    const client = new WebDriverClient(fake.endpoint);
    try {
      await assert.rejects(
        client.createSession(
          "C:\\private\\book-name.exe",
          "C:\\private\\profile",
        ),
        (error) =>
          error instanceof WebDriverClientError &&
          error.code === expectedCode &&
          !error.message.includes("private"),
      );
    } finally {
      await fake.stop();
    }
  }
});

test("classifies known session failures without exposing driver messages", async () => {
  const fake = await startServer(() => ({
    body: {
      value: {
        error: "session not created",
        message:
          "session not created: DevToolsActivePort file does not exist at C:\\private",
      },
    },
    status: 500,
  }));
  const client = new WebDriverClient(fake.endpoint);

  try {
    await assert.rejects(
      client.createSession(
        "C:\\private\\book-name.exe",
        "C:\\private\\profile",
      ),
      (error) =>
        error instanceof WebDriverClientError &&
        error.code === "webdriver-automation-marker-missing" &&
        !error.message.includes("private"),
    );
  } finally {
    await fake.stop();
  }
});

test("fails closed when a response does not contain a W3C session", async () => {
  const fake = await startServer(() => ({
    body: { value: {} },
  }));
  const client = new WebDriverClient(fake.endpoint);

  try {
    await assert.rejects(
      client.createSession(
        "C:\\fixed\\voxleaf-desktop.exe",
        "C:\\fixed\\profile",
      ),
      (error) =>
        error instanceof WebDriverClientError &&
        error.code === "webdriver-session-invalid",
    );
  } finally {
    await fake.stop();
  }
});

test("retries one timed-out interaction once before succeeding", async () => {
  const attempts = [];
  const timeouts = [];
  let actionCount = 0;
  let conditionCount = 0;

  await runWebDriverInteractionWithRetry({
    action: async () => {
      actionCount += 1;
    },
    condition: async () => {
      conditionCount += 1;
      if (conditionCount === 1) {
        throw new WebDriverClientError("webdriver-condition-timeout");
      }
    },
    onAttempt: async (attempt, maximumAttempts) => {
      attempts.push([attempt, maximumAttempts]);
    },
    onConditionTimeout: async (attempt, maximumAttempts) => {
      timeouts.push([attempt, maximumAttempts]);
    },
  });

  assert.equal(actionCount, 2);
  assert.equal(conditionCount, 2);
  assert.deepEqual(attempts, [
    [1, 2],
    [2, 2],
  ]);
  assert.deepEqual(timeouts, [[1, 2]]);
});

test("stops after the second timed-out interaction", async () => {
  const attempts = [];
  const timeouts = [];
  let actionCount = 0;

  await assert.rejects(
    runWebDriverInteractionWithRetry({
      action: async () => {
        actionCount += 1;
      },
      condition: async () => {
        throw new WebDriverClientError("webdriver-condition-timeout");
      },
      onAttempt: async (attempt, maximumAttempts) => {
        attempts.push([attempt, maximumAttempts]);
      },
      onConditionTimeout: async (attempt, maximumAttempts) => {
        timeouts.push([attempt, maximumAttempts]);
      },
    }),
    (error) =>
      error instanceof WebDriverClientError &&
      error.code === "webdriver-condition-timeout",
  );

  assert.equal(actionCount, 2);
  assert.deepEqual(attempts, [
    [1, 2],
    [2, 2],
  ]);
  assert.deepEqual(timeouts, [
    [1, 2],
    [2, 2],
  ]);
});

test("retries one stale element interaction after checking delivery state", async () => {
  let actions = 0;
  let acceptedChecks = 0;
  let retries = 0;
  await runWebDriverElementInteractionWithRetry({
    action: async () => {
      actions += 1;
      if (actions === 1) {
        throw new WebDriverClientError("webdriver-stale-element-reference");
      }
    },
    accepted: async () => {
      acceptedChecks += 1;
      return false;
    },
    onRetry: async () => {
      retries += 1;
    },
  });
  assert.equal(actions, 2);
  assert.equal(acceptedChecks, 1);
  assert.equal(retries, 1);
});

test("accepts a delivered element interaction without sending it twice", async () => {
  let actions = 0;
  await runWebDriverElementInteractionWithRetry({
    action: async () => {
      actions += 1;
      throw new WebDriverClientError("webdriver-element-not-interactable");
    },
    accepted: async () => true,
  });
  assert.equal(actions, 1);
});

test("does not retry unclassified WebDriver interaction failures", async () => {
  let actions = 0;
  await assert.rejects(
    runWebDriverElementInteractionWithRetry({
      action: async () => {
        actions += 1;
        throw new WebDriverClientError("webdriver-command-failed");
      },
      accepted: async () => false,
    }),
    (error) =>
      error instanceof WebDriverClientError &&
      error.code === "webdriver-command-failed",
  );
  assert.equal(actions, 1);
});

test("reports only fixed content-safe native smoke invariant codes", () => {
  assert.doesNotThrow(() =>
    assertNativeSmokeInvariants([
      ["action-contract", true],
      ["cleanup-highlight-cleared", true],
    ]),
  );

  assert.throws(
    () => assertNativeSmokeInvariant(false, "cleanup-gpu-released"),
    (error) =>
      error instanceof NativeSmokeInvariantError &&
      error.message === "Native smoke invariant failed." &&
      nativeSmokeInvariantFailureCode(error) ===
        "native-invariant-cleanup-gpu-released",
  );
  assert.throws(
    () => assertNativeSmokeInvariant(false, "private publication text"),
    (error) =>
      error instanceof TypeError &&
      error.message === "Unknown native smoke invariant." &&
      nativeSmokeInvariantFailureCode(error) === undefined,
  );
});

function alternateProfileFixture(
  t,
  { disabled = false, active = "requested" } = {},
) {
  const dom = new JSDOM(
    `<div class="hardware-compatibility" data-compatibility-profile="${active}"></div>
     <fieldset ${disabled ? "disabled" : ""}>
       <input type="radio" name="hardware-profile" value="requested">
       <input type="radio" name="hardware-profile" value="alternate">
       <input type="radio" name="hardware-profile" value="other">
     </fieldset>`,
    { runScripts: "outside-only" },
  );
  t.after(() => dom.window.close());
  const owner = dom.window.document.querySelector(".hardware-compatibility");
  const input = dom.window.document.querySelector('[value="alternate"]');
  const fieldset = dom.window.document.querySelector("fieldset");
  const clicks = [];
  for (const candidate of dom.window.document.querySelectorAll("input")) {
    candidate.addEventListener("click", () => clicks.push(candidate.value));
  }
  const driver = {
    async execute(script) {
      return new dom.window.Function(script).call(dom.window);
    },
  };
  const run = (waitForCondition, now = () => 0) =>
    selectAdaptiveTtsAlternateProfile({
      driver,
      profileId: "requested",
      waitForCondition,
      assert: (condition, message) => {
        if (!condition) throw new Error(message);
      },
      timeoutMs: 90_000,
      now,
    });
  return { owner, input, fieldset, clicks, driver, run };
}

test("alternate selection waits for inherited enablement then one click and activation", async (t) => {
  const f = alternateProfileFixture(t, { disabled: true });
  let release;
  let entered;
  const waiting = new Promise((resolve) => {
    entered = resolve;
  });
  const ready = new Promise((resolve) => {
    release = resolve;
  });
  let clock = 0;
  const budgets = [];
  const pending = f.run(
    async (driver, script, budget) => {
      budgets.push(budget);
      if (budgets.length === 1) {
        assert.equal(f.input.disabled, false);
        assert.equal(await driver.execute(script), false);
        entered();
        await ready;
        assert.equal(await driver.execute(script), true);
      } else {
        assert.deepEqual(f.clicks, ["alternate"]);
        assert.equal(await driver.execute(script), false);
        f.owner.setAttribute("data-compatibility-profile", "alternate");
        assert.equal(await driver.execute(script), true);
      }
    },
    () => clock,
  );
  await waiting;
  assert.deepEqual(f.clicks, []);
  f.fieldset.disabled = false;
  clock = 30_000;
  release();
  await pending;
  assert.deepEqual(budgets, [90_000, 60_000]);
  assert.deepEqual(f.clicks, ["alternate"]);
});

test("already-active alternate does not wait or click", async (t) => {
  const f = alternateProfileFixture(t, { active: "alternate", disabled: true });
  const result = await f.run(() => assert.fail("unexpected wait"));
  assert.equal(result.changed, false);
  assert.equal(result.profileId, "alternate");
  assert.deepEqual(f.clicks, []);
});

test("missing alternate retains the fixed assertion and performs no wait or click", async (t) => {
  const f = alternateProfileFixture(t);
  f.input.remove();
  f.fieldset.querySelector('[value="other"]').remove();
  await assert.rejects(
    f.run(() => assert.fail("unexpected wait")),
    {
      message: "Native synchronized narration proof failed.",
    },
  );
  assert.deepEqual(f.clicks, []);
});

test("enablement rejected or lost before the click stops without retry", async (t) => {
  for (const rejected of [false, true]) {
    const f = alternateProfileFixture(t);
    const error = new WebDriverClientError("webdriver-condition-timeout");
    let waits = 0;
    await assert.rejects(
      f.run(async (driver, script) => {
        waits += 1;
        if (rejected) throw error;
        assert.equal(await driver.execute(script), true);
        f.fieldset.disabled = true;
      }),
      (failure) =>
        rejected
          ? failure === error
          : failure.message === "Native synchronized narration proof failed.",
    );
    assert.equal(waits, 1);
    assert.deepEqual(f.clicks, []);
  }
});

test("activation rejection preserves one click and cannot renew the shared budget", async (t) => {
  const f = alternateProfileFixture(t);
  const error = new WebDriverClientError("webdriver-condition-timeout");
  let clock = 0;
  const budgets = [];
  await assert.rejects(
    f.run(
      async (driver, script, budget) => {
        budgets.push(budget);
        if (budgets.length === 1) {
          assert.equal(await driver.execute(script), true);
          clock = 90_000;
        } else {
          assert.equal(await driver.execute(script), false);
          throw error;
        }
      },
      () => clock,
    ),
    (failure) => failure === error,
  );
  assert.deepEqual(budgets, [90_000, 0]);
  assert.deepEqual(f.clicks, ["alternate"]);
});
