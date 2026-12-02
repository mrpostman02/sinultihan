import { describe, expect, it } from "vitest";
import { scan } from "../../src/lexer/Lexer.js";
import { Parser, parse } from "../../src/parser/Parser.js";
// Scan and parse a source string for the parser tests.
const source = (text: string) => parse(scan(text).tokens);
describe("parser initial grammar", () => {
  it("constructs the example AST", () => {
    const result = source("sugod() {\n tibuok edad = 18;\n ipakita(edad);\n}");
    expect(result.errors).toEqual([]);
    expect(result.ast).toMatchObject({ kind: "Program", globals: [], main: { kind: "MainFunction", body: [
      { kind: "Declaration", name: "edad", dataType: "tibuok", initializer: { kind: "Literal", value: 18 }, position: { line: 2, column: 2 } },
      { kind: "PrintStatement", arguments: [{ kind: "Identifier", name: "edad" }] }
    ] } });
  });
  it("accepts globals and empty main", () => {
    expect(source('teksto ngalan = "Ana"; buleyano ok = tinuod; sugod() {}').ast?.globals).toHaveLength(2);
  });
  it("accepts local constant declarations", () => {
  const result = source(
    "sugod() { kanunay tibuok MAX = 100; }"
  );

  expect(result.errors).toHaveLength(0);
  expect(result.ast).not.toBeNull();
  expect(result.ast?.main.body[0]?.kind).toBe(
    "ConstantDeclaration"
  );
});
  it("accepts optional variable initializers and required global constant initializers", () => {
    const result = source("kanunay tibuok MAX = 100; tibuok global; sugod() { tibuok edad; }");
    expect(result.errors).toEqual([]);
    expect(result.ast?.globals[0]).toMatchObject({ kind: "ConstantDeclaration", initializer: { value: 100 } });
    expect(result.ast?.globals[1]).toMatchObject({ initializer: null });
    expect(result.ast?.main.body[0]).toMatchObject({ initializer: null });
  });
  it("accepts empty and multiple output arguments", () => {
    const result = source('sugod() { ipakita(); ipakita("Edad:", edad, 18); }');
    expect(result.errors).toEqual([]);
    expect(result.ast?.main.body).toMatchObject([
      { kind: "PrintStatement", arguments: [] },
      { kind: "PrintStatement", arguments: [{ value: "Edad:" }, { name: "edad" }, { value: 18 }] },
    ]);
  });
  it.each(["", "tibuok edad = 18;", "sugod( {}", "sugod()", "sugod() {", "sugod() { tibuok = 18; }", "sugod() { tibuok edad 18; }", "sugod() { tibuok edad = ; }", "sugod() { ipakita(18,); }", "kanunay tibuok MAX; sugod() {}", 
   "sugod() { ipakita(18; }", "sugod() { ipakita(18) }", "sugod() {} sugod() {}", "ipakita(18); sugod() {}"]) ("rejects invalid syntax: %s", text => {
    const result = source(text);
    expect(result.ast).toBeNull();
    expect(result.errors.length).toBeGreaterThanOrEqual(1);
    expect(result.errors[0]?.line).toBeGreaterThan(0);
    expect(result.errors[0]?.column).toBeGreaterThan(0);
  });
  it("locates missing semicolon", () => {
    const result = source("sugod() {\n tibuok edad = 18\n ipakita(edad); }");
    expect(result.errors[0]).toMatchObject({ line: 3, column: 2 });
    expect(result.errors[0]?.message).toContain("';'");
  });
  it("supports repeated parsing", () => {
    const parser = new Parser(scan("sugod() {}").tokens);
    expect(parser.parse()).toEqual(parser.parse());
  });
  it("requires EOF", () => { expect(() => parse([])).toThrow(TypeError); });
});

