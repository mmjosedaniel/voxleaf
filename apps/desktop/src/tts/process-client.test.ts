import { invoke } from "@tauri-apps/api/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  TtsProcessClient,
  TtsProcessClientError,
  type TtsGenerationScope,
} from "./process-client";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

const mockedInvoke = vi.mocked(invoke);

it("VF-0114 preserves provider loss only for an owned Prepare response", async () => {
  mockedInvoke.mockReset();
  mockedInvoke.mockResolvedValueOnce(startControls());
  const client = new TtsProcessClient();
  await client.start("chatterbox-multilingual-v3-cuda-bf16-default-v4", "en");
  mockedInvoke.mockRejectedValueOnce("tts-service-torch-cuda-unavailable");
  await expect(client.prepare()).rejects.toMatchObject({
    code: "tts-service-torch-cuda-unavailable",
  });
  expect(mockedInvoke).toHaveBeenLastCalledWith("prepare_tts_service", {
    serviceInstanceId: SERVICE_INSTANCE_ID,
  });
  mockedInvoke.mockRejectedValueOnce("tts-service-torch-cuda-unavailable");
  await expect(client.health()).rejects.toMatchObject({
    code: "tts-service-unavailable",
  });
  mockedInvoke.mockResolvedValueOnce(shutdownControls());
  await client.shutdown();
  expect(client.observe().state).toBe("stopped");
});

it("VF-0114 suppresses a late typed Prepare failure after shutdown", async () => {
  mockedInvoke.mockReset();
  mockedInvoke.mockResolvedValueOnce(startControls());
  const client = new TtsProcessClient();
  await client.start("chatterbox-multilingual-v3-cuda-bf16-default-v4", "es");
  let rejectPrepare!: (error: unknown) => void;
  mockedInvoke.mockImplementationOnce(
    () =>
      new Promise((_, reject) => {
        rejectPrepare = reject;
      }),
  );
  const pending = expect(client.prepare()).rejects.toMatchObject({
    code: "tts-service-cancelled",
  });
  mockedInvoke.mockResolvedValueOnce(shutdownControls());
  await client.shutdown();
  rejectPrepare("tts-service-torch-cuda-unavailable");
  await pending;
  expect(client.observe().state).toBe("stopped");
});

it("RAF-R1-F1 verified no-child receipt permits explicit retry after spawn rejection", async () => {
  let prerequisiteRestored = false;
  let failedStart: unknown;
  const client = new TtsProcessClient(
    async <T>(command: string, args?: Record<string, unknown>) => {
      if (command === "start_tts_service") {
        if (!prerequisiteRestored) {
          failedStart = args?.startRequestId;
          throw "tts-service-unavailable";
        }
        expect(args?.startRequestId).not.toBe(failedStart);
        return startControls() as T;
      }
      if (command === "shutdown_tts_service") {
        expect(args?.startRequestId).toBe(failedStart);
        return shutdownControls() as T;
      }
      throw "unexpected-command";
    },
  );
  await expect(client.start()).rejects.toMatchObject({
    code: "tts-service-unavailable",
  });
  await client.shutdown();
  expect(client.observe().state).toBe("stopped");
  prerequisiteRestored = true;
  await client.start();
  expect(client.observe().state).toBe("unloaded");
});

it("RAF-15 settled failed start retains exact shutdown ownership until containment succeeds", async () => {
  const calls: Array<{ command: string; args?: Record<string, unknown> }> = [];
  let terminateFails = true;
  const client = new TtsProcessClient(
    async <T>(command: string, args?: Record<string, unknown>) => {
      calls.push({ command, ...(args === undefined ? {} : { args }) });
      if (command === "start_tts_service") throw "tts-service-failed";
      if (command === "shutdown_tts_service") {
        if (terminateFails) throw "tts-service-failed";
        return shutdownControls() as T;
      }
      throw "unexpected-command";
    },
  );
  await expect(client.start()).rejects.toBeInstanceOf(TtsProcessClientError);
  const request = calls[0]!.args!.startRequestId;
  await expect(client.shutdown()).rejects.toBeInstanceOf(TtsProcessClientError);
  expect(client.observe().state).not.toBe("stopped");
  expect(calls.at(-1)).toEqual({
    command: "shutdown_tts_service",
    args: { startRequestId: request },
  });
  terminateFails = false;
  await client.shutdown();
  expect(client.observe().state).toBe("stopped");
  expect(calls.at(-1)!.args).toEqual({ startRequestId: request });
});

it("rejects a late preparation result after shutdown without reviving readiness", async () => {
  let finish!: (value: unknown) => void;
  mockedInvoke.mockReset();
  mockedInvoke.mockResolvedValueOnce(startControls());
  const client = new TtsProcessClient();
  await client.start();
  mockedInvoke.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const preparing = client.prepare();
  const rejected = expect(preparing).rejects.toMatchObject({
    code: "tts-service-cancelled",
  });
  mockedInvoke.mockResolvedValueOnce(shutdownControls());
  await client.shutdown();
  finish(prepareControls());
  await rejected;
  expect(client.observe().state).toBe("stopped");
});

it("VF-0093 retires a confirmed start before its pending reply and isolates the successor", async () => {
  let finish!: (value: unknown) => void;
  mockedInvoke.mockReset();
  mockedInvoke.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const client = new TtsProcessClient();
  const previous = client.start();
  const rejected = expect(previous).rejects.toMatchObject({
    code: "tts-service-cancelled",
  });
  mockedInvoke.mockResolvedValueOnce(shutdownControls());
  let stopped = false;
  const stopping = client.shutdown().then(() => {
    stopped = true;
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  const stoppedBeforeReply = stopped;
  if (!stoppedBeforeReply) {
    finish(startControls());
    await stopping;
    await rejected;
  }
  expect(stoppedBeforeReply).toBe(true);
  await rejected;
  mockedInvoke.mockResolvedValueOnce(startControls());
  await client.start();
  const successor = client.observe();
  finish(
    startControls().map((control) => ({
      ...control,
      serviceInstanceId: "service:synthetic-late-start",
    })),
  );
  await Promise.resolve();
  expect(client.observe()).toEqual(successor);
  expect(mockedInvoke.mock.calls.map(([command]) => command)).toEqual([
    "start_tts_service",
    "shutdown_tts_service",
    "start_tts_service",
  ]);
});

it("contains a child whose start response arrives after shutdown was requested", async () => {
  let finish!: (value: unknown) => void;
  mockedInvoke.mockReset();
  mockedInvoke.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const client = new TtsProcessClient();
  const starting = client.start();
  const rejected = expect(starting).rejects.toMatchObject({
    code: "tts-service-cancelled",
  });
  mockedInvoke
    .mockRejectedValueOnce("tts-service-invalid-state")
    .mockResolvedValue(shutdownControls());
  const stopping = client.shutdown();
  const request = (mockedInvoke.mock.calls[0]![1] as Record<string, unknown>)
    .startRequestId;
  expect(request).toEqual(expect.stringMatching(/^start:/u));
  expect(mockedInvoke).toHaveBeenCalledWith("shutdown_tts_service", {
    startRequestId: request,
  });
  // F08 counterevidence: another book cannot dispatch a replacement start
  // while either the pending start or its shutdown still owns this client.
  await expect(client.start()).rejects.toMatchObject({
    code: "tts-service-invalid-state",
  });
  expect(
    mockedInvoke.mock.calls.filter(
      ([command]) => command === "start_tts_service",
    ),
  ).toHaveLength(1);
  finish(startControls());
  await stopping;
  await rejected;
  expect(mockedInvoke).toHaveBeenCalledWith(
    "shutdown_tts_service",
    expect.anything(),
  );
  expect(client.observe()).toMatchObject({
    state: "stopped",
    serviceInstanceId: undefined,
  });
});
const SERVICE_INSTANCE_ID = "service:synthetic-client-1";

function state(value: string) {
  return {
    schemaVersion: 1,
    protocolVersion: 1,
    kind: "state",
    serviceInstanceId: SERVICE_INSTANCE_ID,
    state: value,
  };
}

function capabilities() {
  return {
    schemaVersion: 1,
    protocolVersion: 1,
    kind: "capabilities",
    serviceInstanceId: SERVICE_INSTANCE_ID,
    report: {
      schemaVersion: 1,
      capabilities: {
        localSpeechGeneration: "unknown",
        streamingGeneration: "unsupported",
        generationCancellation: "unsupported",
        hardwareAcceleration: "unknown",
        cpuFallback: "unsupported",
      },
    },
    cancellationContainment: "identity-invalidation-then-worker-termination",
  };
}

function startControls() {
  return [
    state("handshaking"),
    {
      schemaVersion: 1,
      protocolVersion: 1,
      kind: "handshakeAccepted",
      serviceInstanceId: SERVICE_INSTANCE_ID,
    },
    state("unloaded"),
    capabilities(),
  ];
}

function prepareControls() {
  return [state("loading"), state("warming"), state("ready"), capabilities()];
}

function healthControls() {
  return [state("ready"), capabilities()];
}

function shutdownControls() {
  return [state("stopping"), state("stopped")];
}

function scope(): TtsGenerationScope {
  return {
    sessionId: "session:synthetic-client-1",
    generationId: "generation:synthetic-client-1",
    segmentId: "segment:synthetic-client-1",
  };
}

function cancelControls() {
  return [
    state("cancelling"),
    {
      schemaVersion: 1,
      protocolVersion: 1,
      kind: "cancelled",
      serviceInstanceId: SERVICE_INSTANCE_ID,
      workIdentity: {
        requestId: "request:native-1",
        ...scope(),
      },
    },
    state("stopped"),
  ];
}

function segment() {
  const bookIdentity = {
    scheme: "synthetic-test",
    schemeVersion: 1,
    value: "book-test-001",
  };
  const start = {
    schemaVersion: 1,
    bookIdentity: { ...bookIdentity },
    spineItemId: "spine:chapter-1",
    spineItemIndex: 0,
    anchor: {
      kind: "element-id",
      formatVersion: 1,
      value: "paragraph-1",
      anchorIndex: 0,
    },
    textOffsetCodePoints: 0,
  };
  return {
    schemaVersion: 1,
    segmentId: scope().segmentId,
    bookIdentity,
    sessionId: scope().sessionId,
    generationId: scope().generationId,
    sequence: 0,
    sourceRange: {
      schemaVersion: 1,
      start,
      end: {
        ...start,
        bookIdentity: { ...bookIdentity },
        anchor: { ...start.anchor },
        textOffsetCodePoints: 24,
      },
    },
    text: "Synthetic sensitive narration.",
  };
}

function audioBuffer(sampleCount = 4_800): ArrayBuffer {
  const samples = new Float32Array(sampleCount);
  for (let index = 0; index < samples.length; index += 1) {
    samples[index] = index % 2 === 0 ? 0.25 : -0.25;
  }
  return samples.buffer;
}

async function readyClient(): Promise<TtsProcessClient> {
  mockedInvoke
    .mockResolvedValueOnce(startControls())
    .mockResolvedValueOnce(prepareControls());
  const client = new TtsProcessClient();
  await client.start();
  await client.prepare();
  return client;
}

describe("typed native TTS process client", () => {
  beforeEach(() => {
    mockedInvoke.mockReset();
  });

  it("reports only the content-free exact-demo availability flag", async () => {
    mockedInvoke.mockResolvedValueOnce(true).mockRejectedValueOnce({
      privatePath: "must-not-escape",
    });
    const client = new TtsProcessClient();

    await expect(client.exactDemoAvailability()).resolves.toBe("available");
    await expect(client.exactDemoAvailability()).resolves.toBe("unavailable");
    expect(mockedInvoke).toHaveBeenNthCalledWith(1, "exact_tts_demo_available");
  });

  it("N01 distinguishes profile configuration flags, typed failures and malformed reservations", async () => {
    const checkRequestId = "check:0000000000000001";
    mockedInvoke
      .mockResolvedValueOnce(checkRequestId)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce("check:0000000000000002")
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce("tts-service-busy")
      .mockResolvedValueOnce("check:0000000000000003")
      .mockRejectedValueOnce({ privatePath: "must-not-escape" })
      .mockResolvedValueOnce("check:0000000000000000");
    const client = new TtsProcessClient();
    const profileId = "piper-1-4-2-onnx-cpu-es-es-davefx-medium-v1";
    const check = () => client.beginProfileCheck(profileId).result;
    await expect(check()).resolves.toBe("available");
    await expect(check()).resolves.toBe("unavailable");
    await expect(check()).rejects.toMatchObject({ code: "tts-service-busy" });
    await expect(check()).rejects.toMatchObject({
      code: "tts-service-unavailable",
    });
    await expect(check()).rejects.toMatchObject({
      code: "tts-service-invalid-response",
    });
    expect(mockedInvoke).toHaveBeenCalledTimes(8);
    expect(mockedInvoke).toHaveBeenNthCalledWith(
      2,
      "tts_profile_configuration_available",
      { profileId, checkRequestId },
    );
  });

  it("N01 releases a late reservation once and forbids dispatch even if cancellation fails", async () => {
    let release!: (id: string) => void;
    mockedInvoke
      .mockReturnValueOnce(
        new Promise<string>((resolve) => {
          release = resolve;
        }),
      )
      .mockRejectedValueOnce("tts-service-unavailable");
    const check = new TtsProcessClient().beginProfileCheck("synthetic");
    await Promise.resolve();
    expect(mockedInvoke.mock.calls[0]?.[0]).toBe("reserve_tts_profile_check");
    const retirement = check.cancel();
    expect(check.cancel()).toBe(retirement);
    await expect(check.result).rejects.toMatchObject({
      code: "tts-service-cancelled",
    });
    const checkRequestId = "check:000000000000000a";
    release(checkRequestId);
    await retirement;
    expect(mockedInvoke).toHaveBeenCalledTimes(2);
    expect(mockedInvoke).toHaveBeenLastCalledWith("cancel_tts_profile_check", {
      checkRequestId,
    });
  });

  it("passes only the admitted profile identity and language to native service start", async () => {
    mockedInvoke.mockResolvedValueOnce(startControls());
    const client = new TtsProcessClient();

    await client.start("piper-1-4-2-onnx-cpu-es-es-davefx-medium-v1", "es");

    expect(mockedInvoke).toHaveBeenCalledWith("start_tts_service", {
      startRequestId: expect.stringMatching(/^start:/u),
      profileId: "piper-1-4-2-onnx-cpu-es-es-davefx-medium-v1",
      language: "es",
    });
  });

  it("accepts the exact lifecycle, owns one binary unit, and zeroes it on release", async () => {
    const buffer = audioBuffer();
    mockedInvoke
      .mockResolvedValueOnce(startControls())
      .mockResolvedValueOnce(prepareControls())
      .mockResolvedValueOnce(buffer)
      .mockResolvedValueOnce(healthControls())
      .mockResolvedValueOnce(shutdownControls());
    const client = new TtsProcessClient();

    await expect(client.start()).resolves.toEqual({
      serviceInstanceId: SERVICE_INSTANCE_ID,
      state: "unloaded",
      hasActiveGeneration: false,
      retainedAudioUnits: 0,
    });
    await expect(client.prepare()).resolves.toEqual({
      serviceInstanceId: SERVICE_INSTANCE_ID,
      state: "ready",
      hasActiveGeneration: false,
      retainedAudioUnits: 0,
    });
    await expect(client.synthesize(segment())).resolves.toEqual({
      ...scope(),
      sampleRateHz: 24_000,
      channelCount: 1,
      sampleFormat: "float32-le",
      sampleCountSamples: 4_800,
      payloadBytes: 19_200,
      endOfSegment: true,
    });
    expect(client.observe().retainedAudioUnits).toBe(1);

    const unit = client.takeAudioUnit();
    expect(unit?.payload.byteLength).toBe(19_200);
    expect(client.observe().retainedAudioUnits).toBe(0);
    unit?.release();
    expect(new Uint8Array(buffer).every((value) => value === 0)).toBe(true);
    expect(unit?.payload.byteLength).toBe(0);

    await expect(client.health()).resolves.toEqual({
      serviceInstanceId: SERVICE_INSTANCE_ID,
      state: "ready",
      hasActiveGeneration: false,
      retainedAudioUnits: 0,
    });
    await client.shutdown();
    expect(client.observe()).toEqual({
      serviceInstanceId: undefined,
      state: "stopped",
      hasActiveGeneration: false,
      retainedAudioUnits: 0,
    });
    expect(mockedInvoke.mock.calls.map(([command]) => command)).toEqual([
      "start_tts_service",
      "prepare_tts_service",
      "synthesize_tts_segment",
      "health_tts_service",
      "shutdown_tts_service",
    ]);
  });

  it("rejects reordered or identity-mismatched control responses", async () => {
    mockedInvoke.mockResolvedValueOnce([
      state("unloaded"),
      startControls()[1],
      state("handshaking"),
      capabilities(),
    ]);
    await expect(new TtsProcessClient().start()).rejects.toEqual(
      expect.objectContaining({ code: "tts-service-invalid-response" }),
    );

    mockedInvoke.mockReset();
    const wrongCapability = {
      ...capabilities(),
      serviceInstanceId: "service:stale",
    };
    mockedInvoke.mockResolvedValueOnce([
      ...startControls().slice(0, 3),
      wrongCapability,
    ]);
    const client = new TtsProcessClient();
    await expect(client.start()).rejects.toEqual(
      expect.objectContaining({ code: "tts-service-invalid-response" }),
    );
    expect(client.observe()).toEqual({
      serviceInstanceId: undefined,
      state: "failed",
      hasActiveGeneration: false,
      retainedAudioUnits: 0,
    });
  });

  it.each(["prepare", "health"] as const)(
    "rejects foreign capabilities during %s without committing state",
    async (operation) => {
      mockedInvoke.mockResolvedValueOnce(startControls());
      const client = new TtsProcessClient();
      await client.start();
      if (operation === "health") {
        mockedInvoke.mockResolvedValueOnce(prepareControls());
        await client.prepare();
      }
      const before = client.observe();
      const controls =
        operation === "prepare"
          ? prepareControls()
          : [state("failed"), capabilities()];
      mockedInvoke.mockResolvedValueOnce([
        ...controls.slice(0, -1),
        { ...capabilities(), serviceInstanceId: "service:stale" },
      ]);

      await expect(client[operation]()).rejects.toEqual(
        expect.objectContaining({ code: "tts-service-invalid-response" }),
      );
      expect(client.observe()).toEqual(before);
    },
  );

  it.each([
    ["serialized byte array", () => Array.from(new Uint8Array(16))],
    ["oversized payload", () => new ArrayBuffer(1_920_004)],
    [
      "non-finite PCM",
      () => {
        const buffer = audioBuffer();
        new Float32Array(buffer)[3] = Number.NaN;
        return buffer;
      },
    ],
  ])(
    "CAF-R2.4 rejects a %s without retaining generation or audio",
    async (_label, createResponse) => {
      const client = await readyClient();
      const response = createResponse();
      mockedInvoke.mockResolvedValueOnce(response);

      await expect(client.synthesize(segment())).rejects.toEqual(
        expect.objectContaining({ code: "tts-service-invalid-response" }),
      );
      expect(client.observe().retainedAudioUnits).toBe(0);
      expect(client.observe()).toMatchObject({
        state: "failed",
        hasActiveGeneration: false,
        serviceInstanceId: SERVICE_INSTANCE_ID,
      });
      if (response instanceof ArrayBuffer) {
        expect(new Uint8Array(response).every((value) => value === 0)).toBe(
          true,
        );
      }
    },
  );

  it("permits one active request and rejects concurrent or buffered work", async () => {
    const client = await readyClient();
    let settle: ((value: ArrayBuffer) => void) | undefined;
    mockedInvoke.mockImplementationOnce(
      () =>
        new Promise<ArrayBuffer>((resolve) => {
          settle = resolve;
        }),
    );

    const first = client.synthesize(segment());
    await expect(client.synthesize(segment())).rejects.toEqual(
      expect.objectContaining({ code: "tts-service-busy" }),
    );
    settle?.(audioBuffer());
    await first;
    await expect(client.synthesize(segment())).rejects.toEqual(
      expect.objectContaining({ code: "tts-service-busy" }),
    );
    client.takeAudioUnit()?.release();
  });

  it("invalidates active identity before cancellation and suppresses late bytes", async () => {
    const client = await readyClient();
    const lateBuffer = audioBuffer();
    let settle: ((value: ArrayBuffer) => void) | undefined;
    mockedInvoke.mockImplementation((command) => {
      if (command === "synthesize_tts_segment") {
        return new Promise<ArrayBuffer>((resolve) => {
          settle = resolve;
        });
      }
      if (command === "cancel_tts_generation") {
        return Promise.resolve(cancelControls());
      }
      return Promise.reject("unexpected-command");
    });

    const pending = client.synthesize(segment());
    await client.cancel(scope());
    settle?.(lateBuffer);

    await expect(pending).rejects.toEqual(
      expect.objectContaining({ code: "tts-service-cancelled" }),
    );
    expect(new Uint8Array(lateBuffer).every((value) => value === 0)).toBe(true);
    expect(client.observe()).toEqual({
      serviceInstanceId: undefined,
      state: "stopped",
      hasActiveGeneration: false,
      retainedAudioUnits: 0,
    });
    expect(mockedInvoke).toHaveBeenCalledWith("cancel_tts_generation", {
      scope: scope(),
    });
    expect(mockedInvoke).not.toHaveBeenCalledWith("shutdown_tts_service", {
      serviceInstanceId: SERVICE_INSTANCE_ID,
    });
  });

  it("refuses restart after a foreign cancellation acknowledgement and discards late audio", async () => {
    const client = await readyClient();
    const lateBuffer = audioBuffer();
    let settle: ((value: ArrayBuffer) => void) | undefined;
    const controls = cancelControls();
    mockedInvoke
      .mockImplementationOnce(
        () =>
          new Promise<ArrayBuffer>((resolve) => {
            settle = resolve;
          }),
      )
      .mockResolvedValueOnce([
        controls[0],
        { ...controls[1], serviceInstanceId: "service:stale" },
        controls[2],
      ]);
    const pending = client.synthesize(segment());

    await expect(client.cancel(scope())).rejects.toEqual(
      expect.objectContaining({ code: "tts-service-invalid-response" }),
    );
    expect(client.observe()).toEqual({
      serviceInstanceId: SERVICE_INSTANCE_ID,
      state: "cancelling",
      hasActiveGeneration: false,
      retainedAudioUnits: 0,
    });
    const calls = mockedInvoke.mock.calls.length;
    await expect(client.start()).rejects.toEqual(
      expect.objectContaining({ code: "tts-service-invalid-state" }),
    );
    expect(mockedInvoke).toHaveBeenCalledTimes(calls);
    expect(
      mockedInvoke.mock.calls.some(
        ([command]) => command === "shutdown_tts_service",
      ),
    ).toBe(false);
    settle?.(lateBuffer);
    await expect(pending).rejects.toEqual(
      expect.objectContaining({ code: "tts-service-cancelled" }),
    );
    expect(new Uint8Array(lateBuffer).every((value) => value === 0)).toBe(true);
    expect(client.observe().retainedAudioUnits).toBe(0);
  });

  it("CAF-R2.1 late rejected cancellation cannot shut down a replacement", async () => {
    const client = await readyClient();
    let rejectCancel!: (reason: unknown) => void;
    let deliver!: (value: ArrayBuffer) => void;
    mockedInvoke
      .mockImplementationOnce(
        () =>
          new Promise<ArrayBuffer>((resolve) => {
            deliver = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectCancel = reject;
          }),
      );
    const synthesis = client
      .synthesize(segment())
      .catch((error: unknown) => error);
    const cancellation = client
      .cancel(scope())
      .catch((error: unknown) => error);
    mockedInvoke.mockResolvedValueOnce(shutdownControls());
    await client.shutdown();
    const replace = (controls: ReturnType<typeof startControls>) =>
      controls.map((control) => ({
        ...control,
        serviceInstanceId: "service:replacement",
      }));
    mockedInvoke.mockResolvedValueOnce(replace(startControls()));
    await client.start();
    const before = client.observe();
    const calls = mockedInvoke.mock.calls.length;
    rejectCancel("tts-service-invalid-state");
    await cancellation;
    expect(mockedInvoke.mock.calls.length).toBe(calls);
    expect(client.observe()).toEqual(before);
    deliver(audioBuffer());
    await synthesis;
    mockedInvoke.mockResolvedValueOnce(replace(shutdownControls()));
    await client.shutdown();
  });

  it("contains completed native work before restart and discards late audio", async () => {
    const client = await readyClient();
    const lateBuffer = audioBuffer();
    let deliver: ((value: ArrayBuffer) => void) | undefined;
    let confirmShutdown: ((value: unknown) => void) | undefined;
    mockedInvoke
      .mockImplementationOnce(
        () =>
          new Promise<ArrayBuffer>((resolve) => {
            deliver = resolve;
          }),
      )
      .mockRejectedValueOnce("tts-service-invalid-state")
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            confirmShutdown = resolve;
          }),
      );
    const synthesis = client.synthesize(segment());
    const cancellation = client
      .cancel(scope())
      .catch((error: unknown) => error);
    await Promise.resolve();
    await Promise.resolve();
    expect(mockedInvoke).toHaveBeenCalledWith("shutdown_tts_service", {
      serviceInstanceId: SERVICE_INSTANCE_ID,
    });
    await expect(client.start()).rejects.toEqual(
      expect.objectContaining({ code: "tts-service-invalid-state" }),
    );
    confirmShutdown?.(shutdownControls());
    expect(await cancellation).toEqual(
      expect.objectContaining({ code: "tts-service-invalid-state" }),
    );
    deliver?.(lateBuffer);
    await expect(synthesis).rejects.toEqual(
      expect.objectContaining({ code: "tts-service-cancelled" }),
    );
    expect(new Uint8Array(lateBuffer).every((value) => value === 0)).toBe(true);
    expect(client.observe()).toEqual({
      serviceInstanceId: undefined,
      state: "stopped",
      hasActiveGeneration: false,
      retainedAudioUnits: 0,
    });
    mockedInvoke.mockResolvedValueOnce(startControls());
    await expect(client.start()).resolves.toEqual(
      expect.objectContaining({ state: "unloaded" }),
    );
  });

  it.each(["rejected", "malformed", "mismatched"])(
    "preserves cancellation failure and refuses restart after %s shutdown",
    async (failure) => {
      const client = await readyClient();
      const cancellationError = new TtsProcessClientError(
        "tts-service-invalid-state",
      );
      mockedInvoke
        .mockImplementationOnce(() => new Promise(() => undefined))
        .mockRejectedValueOnce(cancellationError);
      if (failure === "rejected") {
        mockedInvoke.mockRejectedValueOnce("tts-service-unavailable");
      } else {
        mockedInvoke.mockResolvedValueOnce(
          failure === "malformed"
            ? [state("stopping")]
            : [
                state("stopping"),
                { ...state("stopped"), serviceInstanceId: "service:other" },
              ],
        );
      }
      void client.synthesize(segment());
      await expect(client.cancel(scope())).rejects.toBe(cancellationError);
      expect(mockedInvoke).toHaveBeenCalledWith("shutdown_tts_service", {
        serviceInstanceId: SERVICE_INSTANCE_ID,
      });
      expect(client.observe()).toEqual(
        expect.objectContaining({ state: "stopping" }),
      );
      const calls = mockedInvoke.mock.calls.length;
      await expect(client.start()).rejects.toEqual(
        expect.objectContaining({ code: "tts-service-invalid-state" }),
      );
      expect(mockedInvoke).toHaveBeenCalledTimes(calls);
    },
  );

  it.each(["tts-service-timeout", "tts-service-unavailable"])(
    "does not attempt shutdown for cancellation failure %s or an invalid scope",
    async (code) => {
      const client = await readyClient();
      mockedInvoke
        .mockImplementationOnce(() => new Promise(() => undefined))
        .mockRejectedValueOnce(code);
      void client.synthesize(segment());
      const calls = mockedInvoke.mock.calls.length;
      await expect(
        client.cancel({ ...scope(), segmentId: "segment:other" }),
      ).rejects.toEqual(
        expect.objectContaining({ code: "tts-service-invalid-state" }),
      );
      expect(mockedInvoke).toHaveBeenCalledTimes(calls);
      await expect(client.cancel(scope())).rejects.toEqual(
        expect.objectContaining({ code }),
      );
      expect(
        mockedInvoke.mock.calls.some(
          ([command]) => command === "shutdown_tts_service",
        ),
      ).toBe(false);
    },
  );

  it("releases retained bytes on shutdown and maps dynamic native failures safely", async () => {
    const client = await readyClient();
    const buffer = audioBuffer();
    mockedInvoke.mockResolvedValueOnce(buffer);
    await client.synthesize(segment());
    mockedInvoke.mockResolvedValueOnce(shutdownControls());

    await client.shutdown();
    expect(new Uint8Array(buffer).every((value) => value === 0)).toBe(true);

    mockedInvoke.mockRejectedValueOnce(
      "C:\\private\\runtime\\book-title\\failure",
    );
    await expect(client.start()).rejects.toEqual(
      expect.objectContaining({
        code: "tts-service-unavailable",
        message: "The local speech service operation failed.",
      }),
    );
  });

  it("rejects malformed narration before invoking native synthesis", async () => {
    const client = await readyClient();
    const callsBefore = mockedInvoke.mock.calls.length;

    await expect(
      client.synthesize({ ...segment(), text: "", privatePath: "secret" }),
    ).rejects.toBeInstanceOf(TtsProcessClientError);
    expect(mockedInvoke).toHaveBeenCalledTimes(callsBefore);
  });
});
