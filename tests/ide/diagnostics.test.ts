import { describe, expect, it } from "vitest";
import { compileSource } from "../../src/compile.js";
import { sourceOffset } from "../../src/ide/languageService.js";
import { formatIdeDiagnostic } from "../../src/ide/locale.js";
import { Interpreter } from "../../src/runtime/Interpreter.js";

describe("Binisaya IDE diagnostics", () => {
  it.each([
    ["sugod() { @ }", "UNKNOWN_SYMBOL", 'Wala mailhi ang symbol "@".'],
    ["sugod() { ipakita(1; }", "PARSE_ERROR", 'Kinahanglan og ")", pero ";" ang naa.'],
    ["sugod() { ipakita(missing); }", "UNDECLARED_IDENTIFIER", "Wala pa na-declare ang 'missing'."],
  ])("localizes %s and keeps the source location", (source, code, message) => {
    const { diagnostics } = compileSource(source);
    const error = diagnostics[0];
    if (error === undefined) throw new Error("Expected a compiler diagnostic.");
    expect(error.code).toBe(code);
    expect(formatIdeDiagnostic(error, "ceb")).toBe(`1:${error.position.column} [${code}] ${message}`);
    expect(formatIdeDiagnostic(error, "en")).toContain(error.message);
  });

  it.each([
    ["ipakita(1 / 0);", "RUN_DIVISION_BY_ZERO", "Dili puwede i-divide sa zero."],
    ["tibuok[] numeros = [1]; ipakita(numeros[1]);", "RUN_ARRAY_BOUNDS", "Wala sa range ang index nga 1."],
    ["tibuok n; dawat(n);", "RUN_INVALID_INPUT", "Sayop ang input. tibuok ang kinahanglan."],
  ])("localizes the runtime failure from %s", (source, code, message) => {
    const { program, diagnostics } = compileSource(`sugod() { ${source} }`);
    expect(diagnostics).toEqual([]);
    if (program === null) throw new Error("Expected a runnable program.");
    const error = new Interpreter(program, { read: () => "abc", write: () => {} }).run();
    if (error === null) throw new Error("Expected a runtime diagnostic.");
    expect(error.code).toBe(code);
    expect(formatIdeDiagnostic(error, "ceb")).toContain(`[${code}]`);
    expect(formatIdeDiagnostic(error, "ceb")).toContain(message);
    expect(formatIdeDiagnostic(error, "en")).toContain(error.message);
  });
});

describe("IDE error locations", () => {
  it("uses the reported line and column with tabs and Unicode characters", () => {
    const source = '\ufeffsugod() {\n\tipakita("💡"); @\n}';
    const error = compileSource(source).diagnostics[0];
    if (error === undefined) throw new Error("Expected a compiler diagnostic.");
    expect(error.position.line).toBe(2);
    expect(sourceOffset(source, error.position)).toBe(source.indexOf("@"));
  });

  it("skips the byte order mark and stops at the end of the target line", () => {
    const source = "\ufeffone\ntwo\n";
    expect(sourceOffset(source, { line: 1, column: 1 })).toBe(1);
    expect(sourceOffset(source, { line: 1, column: 99 })).toBe(source.indexOf("\n"));
    expect(sourceOffset(source, { line: 3, column: 1 })).toBe(source.length);
  });
});
