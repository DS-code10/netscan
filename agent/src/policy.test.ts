import { describe, expect, it } from "vitest";

import { buildExecutionPlan, validateAgentTarget } from "./policy";

describe("agent policy", () => {
  it("accepts private IPv4 and /24 targets", () => {
    expect(validateAgentTarget("192.168.1.1")).toBeNull();
    expect(validateAgentTarget("10.0.0.0/24")).toBeNull();
  });

  it("rejects public and oversized targets", () => {
    expect(validateAgentTarget("8.8.8.8")).toContain("privées");
    expect(validateAgentTarget("192.168.0.0/16")).toContain("/24");
  });

  it("builds a fixed nmap plan without shell syntax", () => {
    const plan = buildExecutionPlan("nmap", "services", "192.168.1.10");
    expect(plan.binary).toBe("nmap");
    expect(plan.args).toContain("--top-ports");
    expect(plan.args.join(" ")).not.toContain(";");
  });

  it("builds a rate-limited masscan plan", () => {
    const plan = buildExecutionPlan("masscan", "quick", "192.168.1.0/24");
    expect(plan.binary).toBe("masscan");
    expect(plan.args).toContain("--max-rate");
    expect(plan.args).toContain("500");
  });
});
