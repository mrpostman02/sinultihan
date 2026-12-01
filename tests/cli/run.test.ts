import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// Run a sample through the same command used by the npm script.
function runSample(sample: string, input = "") {
  return spawnSync(process.execPath, ["--import", "tsx", "src/cli/run.ts", `samples/final/${sample}.sin`], { encoding: "utf8", input });
}

describe("run CLI", () => {
  it("prints the demo result and exits successfully", () => {
    const result = runSample("debug");
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe("12");
    expect(result.stderr).toBe("");
  });

  it("reads a valid input line", () => {
    const result = runSample("runtime-errors/invalid-input", "21\r\n");
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe("21");
  });

  it.each([
    ["division-by-zero", "RUN_DIVISION_BY_ZERO", "", 13, "Dili puwede i-divide sa zero."],
    ["array-bounds", "RUN_ARRAY_BOUNDS", "", 13, "Ang index nga 2 wala sa sakop sa array nga adunay 2 ka elemento."],
    ["invalid-input", "RUN_INVALID_INPUT", "hello\n", 5, "Sayop ang input. tibuok ang kinahanglan."],
  ])("prints a Bisaya source diagnostic for %s", (sample, code, input, column, message) => {
    const result = runSample(`runtime-errors/${sample}`, input);
    expect(result.status).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr.trim()).toBe(`samples/final/runtime-errors/${sample}.sin:3:${column}: [${code}] ${message}`);
  });
});
