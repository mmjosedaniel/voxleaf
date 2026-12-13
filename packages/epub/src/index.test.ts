import { describe, expect, it } from "vitest";

import * as epubPackage from "@voxleaf/epub";

describe("@voxleaf/epub", () => {
  it("exports only the validated public runtime opener", () => {
    expect(Object.keys(epubPackage)).toEqual(["openEpubPublication"]);
    expect(typeof epubPackage.openEpubPublication).toBe("function");
  });
});
