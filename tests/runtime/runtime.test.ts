import { describe, expect, it } from "vitest";
import { compileSource } from "../../src/compile.js";
import { Interpreter, type RuntimeIO } from "../../src/runtime/Interpreter.js";

// Compile and run a program with controlled input and output.
function execute(source: string, io: Partial<RuntimeIO> = {}) {
  const { program, diagnostics } = compileSource(source);
  expect(diagnostics).toEqual([]);
  if (program === null) throw new Error("Expected a compiled program.");
  const output: string[] = [];
  const interpreter = new Interpreter(program, { read: () => undefined, write: line => output.push(line), ...io });
  const diagnostic = interpreter.run();
  return { output, diagnostic, interpreter };
}

describe("TAC interpreter", () => {
  it("stops before generating code when a source phase reports errors", () => {
    expect(compileSource("sugod() { @ }")).toMatchObject({ program: null, diagnostics: [{ code: "UNKNOWN_SYMBOL" }] });
    expect(compileSource("sugod() { ipakita(1; }")).toMatchObject({ program: null, diagnostics: [{ code: "PARSE_ERROR" }] });
    expect(compileSource("sugod() { ipakita(missing); }")).toMatchObject({ program: null, diagnostics: [{ code: "UNDECLARED_IDENTIFIER" }] });
  });

  it("reports duplicate functions, parameters, types, and record fields before execution", () => {
    const result = compileSource(`
      buhat walay f(tibuok n, teksto n) {}
      buhat walay f() {}
      matang Estudyante = talaan { tibuok edad; teksto edad; };
      matang Estudyante = tibuok;
      sugod() {}`);
    expect(result.program).toBeNull();
    expect(result.diagnostics.map(({ code, position }) => [code, position.line])).toEqual([
      ["DUPLICATE_DECLARATION", 2], ["DUPLICATE_DECLARATION", 3],
      ["DUPLICATE_DECLARATION", 4], ["DUPLICATE_DECLARATION", 5],
    ]);
  });

  it("lowers expressions to deterministic TAC with their source positions", () => {
    const source = "sugod() { ipakita(1 + 2 * 3); }";
    const result = compileSource(source);
    expect(result).toEqual(compileSource(source));
    expect(result.program?.entry.instructions).toMatchObject([
      { op: "trace", position: { line: 1, column: 11 } },
      { op: "literal", value: 1 }, { op: "literal", value: 2 }, { op: "literal", value: 3 },
      { op: "binary", operator: "*" }, { op: "binary", operator: "+" }, { op: "print" }, { op: "return" },
    ]);
    expect(execute(source).output).toEqual(["7"]);
  });

  it("executes branches, all loop forms, short circuits, and nested scopes", () => {
    const result = execute(`
      sugod() {
        tibuok ihap = 0;
        alang tibuok i gikan 1 hangtod 3 { ihap = ihap + i; }
        samtang (ihap < 8) { ihap = ihap + 1; }
        balik { ihap = ihap - 1; } hangtod (ihap == 6);
        kung (bakak ug 1 / 0 > 2) { ipakita("bad"); }
        apan kung (tinuod o 1 / 0 > 2) {
          tibuok ihap = 99;
          ipakita(tibuok(3.9), ihap);
        } kundili { ipakita("bad"); }
        ipakita(ihap);
      }`);
    expect(result.diagnostic).toBeNull();
    expect(result.output).toEqual(["3 99", "6"]);
  });

  it("isolates recursive call frames and passes array values and references correctly", () => {
    const result = execute(`
      matang Numero = tibuok;
      matang Estudyante = talaan { Numero edad; };
      buhat tibuok factorial(tibuok n) {
        kung (n <= 1) { ibalik 1; }
        ibalik n * factorial(n - 1);
      }
      buhat walay change(Numero[] copia, tudlo tibuok lugar) {
        copia[0] = 9;
        lugar = lugar + 2;
      }
      sugod() {
        tibuok[] numeros = [1, 2];
        Estudyante bata;
        dawat(bata.edad);
        change(numeros, numeros[1]);
        ipakita(numeros[0], numeros[1], factorial(bata.edad));
      }`, { read: () => "5" });
    expect(result.diagnostic).toBeNull();
    expect(result.output).toEqual(["1 4 120"]);
  });

  it.each([
    ["ipakita(10 / divisor);", "RUN_DIVISION_BY_ZERO"],
    ["ipakita(10 % divisor);", "RUN_DIVISION_BY_ZERO"],
    ["ipakita(numeros[2]);", "RUN_ARRAY_BOUNDS"],
    ["numeros[-1] = 4;", "RUN_ARRAY_BOUNDS"],
    ["ipakita(numeros[0.5]);", "RUN_ARRAY_BOUNDS"],
    ["dawat(divisor);", "RUN_INVALID_INPUT"],
  ])("stops safely at %s", (statement, code) => {
    const result = execute(`sugod() {\n  tibuok divisor = 0;\n  tibuok[] numeros = [10, 20];\n  ${statement}\n  ipakita(99);\n}`, { read: () => "abc" });
    expect(result.diagnostic).toMatchObject({ code, position: { line: 4, column: expect.any(Number) }, functionName: "sugod" });
    expect(result.output).toEqual([]);
    expect(result.interpreter.run()).toBe(result.diagnostic);
  });

  it("reports missing input separately from an input adapter failure", () => {
    const source = "sugod() { tibuok n; dawat(n); }";
    expect(execute(source).diagnostic).toMatchObject({ code: "RUN_INVALID_INPUT", message: "No input is available for dawat." });
    expect(execute(source, { read: () => { throw new Error("broken stream"); } }).diagnostic).toMatchObject({ code: "RUN_INPUT_ERROR" });
  });

  it("catches output adapter errors and returns control to the caller", () => {
    const result = execute("sugod() {\n  ipakita(1);\n}", { write: () => { throw new Error("broken stream"); } });
    expect(result.diagnostic).toMatchObject({ code: "RUN_OUTPUT_ERROR", position: { line: 2, column: 3 } });
  });
});
