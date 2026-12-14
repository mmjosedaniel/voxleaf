import { describe, expect, it } from "vitest";

import * as sharedPackage from "@voxleaf/shared";
import {
  FIXED_TEST_IDENTIFIERS,
  createManualClock,
} from "@voxleaf/shared/testing";

describe("@voxleaf/shared", () => {
  it("compares book identities by scheme, scheme version and value", () => {
    const { createBookId, createSchemaVersion, sameBookIdentity } =
      sharedPackage;
    const book = {
      scheme: "synthetic",
      schemeVersion: createSchemaVersion(1),
      value: createBookId("book:one"),
    };

    expect(sameBookIdentity(book, { ...book })).toBe(true);
    expect(sameBookIdentity(book, { ...book, scheme: "other" })).toBe(false);
    expect(
      sameBookIdentity(book, {
        ...book,
        schemeVersion: createSchemaVersion(2),
      }),
    ).toBe(false);
    expect(
      sameBookIdentity(book, { ...book, value: createBookId("book:two") }),
    ).toBe(false);
  });

  it("resolves its production and testing entry points independently", () => {
    expect(sharedPackage.createBookId("book:synthetic-1")).toBe(
      "book:synthetic-1",
    );
    expect(FIXED_TEST_IDENTIFIERS.bookId).toBe("book:test");
    expect(createManualClock(0).nowMs).toBe(0);
    expect(typeof sharedPackage.decodeAudioFrameV1).toBe("function");
    expect(typeof sharedPackage.calculateAudioFrameDurationMs).toBe("function");
    expect(typeof sharedPackage.decodeBufferStatusV1).toBe("function");
    expect(typeof sharedPackage.decodeBookV1).toBe("function");
    expect(typeof sharedPackage.decodeCapabilityReportV1).toBe("function");
    expect(typeof sharedPackage.decodeReadingLocatorV1).toBe("function");
    expect(typeof sharedPackage.decodeLocatorRangeV1).toBe("function");
    expect(typeof sharedPackage.decodeNarrationSegmentV1).toBe("function");
    expect(typeof sharedPackage.createOperationalErrorV1).toBe("function");
    expect(typeof sharedPackage.decodeOperationalErrorV1).toBe("function");
    expect(typeof sharedPackage.decodePersistedReadingStateV1).toBe("function");
    expect(typeof sharedPackage.decodeReadingSessionV1).toBe("function");
    expect(typeof sharedPackage.decodeTtsProtocolControlV1).toBe("function");
    expect(typeof sharedPackage.isGenerationWorkEligible).toBe("function");
    expect(Object.hasOwn(sharedPackage, "FIXED_TEST_IDENTIFIERS")).toBe(false);
  });
});
