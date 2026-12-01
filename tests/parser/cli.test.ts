import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// Run the parser command and capture its output.
const cli = (...args: string[]) => spawnSync(process.execPath, ["--import", "tsx", "src/cli/parse.ts", ...args], { encoding: "utf8" });
describe("parser CLI", () => {
  it("summarizes a valid program and optionally prints JSON", () => {
    const summary = cli("samples/parser/08-full-program.sin");
    expect(summary.status).toBe(0);
    expect(summary.stdout).toContain("Parse result: SUCCESS");
    expect(summary.stdout).toMatch(/AST nodes: [1-9]\d*/);
    expect(summary.stdout).not.toContain('"kind"');
    const ast = cli("samples/parser/01-minimal.sin", "--ast");
    expect(ast.status).toBe(0);
    expect(JSON.parse(ast.stdout.slice(ast.stdout.indexOf("{")))).toMatchObject({ kind: "Program", main: { body: [] } });
  });
  it("reports multiple syntax errors and fails", () => {
    const result = cli("samples/parser/07-syntax-errors.sin");
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("Syntax errors: 3");
    expect(result.stdout).toContain('Kinahanglan og ";" human sa deklarasyon, pero "ipakita" ang naa.');
  });
  it("saves reports and stops on lexical errors", () => {
    const directory = mkdtempSync(join(tmpdir(), "sinultihan-parser-"));
    try {
      const report = join(directory, "report.txt");
      const saved = cli("samples/parser/01-minimal.sin", "--out", report);
      expect(saved.status).toBe(0);
      expect(readFileSync(report, "utf8").trim()).toBe(saved.stdout.trim());
      const badSource = join(directory, "bad.sin");
      writeFileSync(badSource, "sugod() { @ }");
      const bad = cli(badSource);
      expect(bad.status).toBe(1);
      expect(bad.stdout).toContain("Lexical errors: 1");
      expect(bad.stdout).toContain('Wala mailhi ang simbolo "@".');
      expect(bad.stdout).toContain("Syntax errors: not run");
    } finally { rmSync(directory, { recursive: true }); }
  });
  it.each([[], ["missing-file.sin"], ["samples/parser/01-minimal.sin", "--out"], ["samples/parser/01-minimal.sin", "--unknown"]])("rejects invalid arguments or unreadable files: %j", (...args) => {
    const result = cli(...args);
    expect(result.status).toBe(1);
    expect(result.stderr.length).toBeGreaterThan(0);
  });
});
