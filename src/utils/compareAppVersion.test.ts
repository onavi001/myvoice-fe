import { describe, expect, it } from "vitest";
import { compareSemver, parseVersionCode } from "./compareAppVersion";

describe("compareSemver", () => {
  it.each([
    ["1.1.19", "1.1.19", 0],
    ["1.1.19", "1.1.18", 1],
    ["1.1.9", "1.1.10", -1],
    ["1.2.0", "1.10.0", -1],
    ["2.0.0", "1.99.99", 1],
    ["1.1", "1.1.0", 0],
    ["1.1.0", "1.1.1", -1],
    [" 1.1.19 ", "1.1.19", 0],
    ["1.1.19-beta", "1.1.19", 0],
  ])("compareSemver(%s, %s) = %i", (a, b, expected) => {
    expect(compareSemver(a, b)).toBe(expected);
  });
});

describe("parseVersionCode", () => {
  it.each([
    [42, 42],
    ["42", 42],
    [" 7 ", 7],
    [undefined, 0],
    ["abc", 0],
    [-3, 0],
  ])("parseVersionCode(%s) = %i", (input, expected) => {
    expect(parseVersionCode(input as string | number | undefined)).toBe(expected);
  });
});
