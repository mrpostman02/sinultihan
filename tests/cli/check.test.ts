import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// Run the checker and capture its report.
const cli = (...args: string[]) =>
    spawnSync(
        process.execPath,
        ["--import", "tsx", "src/cli/check.ts", ...args],
        { encoding: "utf8" }
    );

describe("semantic checker CLI", () => {
    it("accepts a semantically valid program", () => {
        const result = cli("samples/semantic/long-valid.sin");

        expect(result.status).toBe(0);
        expect(result.stdout).toContain("Lexical errors: 0");
        expect(result.stdout).toContain("Syntax errors: 0");
        expect(result.stdout).toContain("Semantic errors: 0");
        expect(result.stdout).toContain("Semantic check: SUCCESS");
    });

    it("reports multiple semantic errors and fails", () => {
        const result = cli("samples/semantic/long-invalid.sin");
        expect(result.status).toBe(1);
        expect(result.stdout).toContain("Lexical errors: 0");
        expect(result.stdout).toContain("Syntax errors: 0");
        expect(result.stdout).toContain("Semantic errors: 23");
        expect(result.stdout).toContain("DUPLICATE_DECLARATION");
        expect(result.stdout).toContain("UNDECLARED_IDENTIFIER");
        expect(result.stdout).toContain("CONSTANT_REASSIGNMENT");
        expect(result.stdout).toContain("Dili puwede usbon ang value sa constant");
        expect(result.stdout).toContain("TYPE_MISMATCH");
        expect(result.stdout).toContain("Semantic check: FAILED");
    });
});
