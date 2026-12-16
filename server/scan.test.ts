import { describe, expect, it } from "vitest";

import { validateTarget } from "./scan";

describe("validateTarget", () => {
  it("accepts an IPv4 address and a /24 network", () => {
    expect(validateTarget("192.168.1.1")).toBeNull();
    expect(validateTarget("192.168.1.0/24")).toBeNull();
  });

  it("rejects networks broader than /24", () => {
    expect(validateTarget("10.0.0.0/8")).toContain("plus large que /24");
  });

  it("rejects command-line flags and shell characters", () => {
    expect(validateTarget("--script=vuln")).toContain("caractère spécial");
    expect(validateTarget("192.168.1.1; whoami")).toContain("caractère spécial");
  });

  it("accepts a normal hostname", () => {
    expect(validateTarget("router.local")).toBeNull();
  });
});
