import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { scan } from "../../src/lexer/Lexer.js";
import { Parser, parse } from "../../src/parser/Parser.js";
// Scan and parse a program for the grammar tests.
function source(text: string) {
  const lexical = scan(text);
  expect(lexical.errors).toEqual([]);
  return parse(lexical.tokens);
}
// Parse an expression inside a print statement.
function expression(text: string) {
  const result = source(`sugod() { ipakita(${text}); }`);
  expect(result.errors).toEqual([]);
  const statement = result.ast!.main.body[0]!;
  if (statement.kind !== "PrintStatement") throw new Error("Expected print");
  return statement.arguments[0];
}
describe("complete parser grammar", () => {
  it.each([
    "01-minimal", "02-declarations", "03-functions", "04-control-flow", "05-expressions", "06-arrays-records", "08-full-program",
  ])("parses integration fixture %s", name => {
    const result = source(readFileSync(`samples/parser/${name}.sin`, "utf8"));
    expect(result.errors).toEqual([]);
    expect(result.ast?.kind).toBe("Program");
  });
  it("preserves multiplication precedence and grouping", () => {
    expect(expression("1 + 2 * 3")).toMatchObject({ operator: "+", left: { value: 1 }, right: { operator: "*", left: { value: 2 }, right: { value: 3 } } });
    expect(expression("(1 + 2) * 3")).toMatchObject({ operator: "*", left: { operator: "+" }, right: { value: 3 } });
  });
  it.each(["a + b - c", "a * b / c", "a % b * c", "a == b != c", "a ug b ug c", "a o b o c"])("associates left: %s", text => {
    expect(expression(text)).toMatchObject({ kind: "BinaryExpression", left: { kind: "BinaryExpression" }, right: { name: "c" } });
  });
  it("orders all precedence levels", () => {
    expect(expression("a o b ug c == d < e + f * -g")).toMatchObject({ operator: "o", right: { operator: "ug", right: { operator: "==", right: { operator: "<", right: { operator: "+", right: { operator: "*", right: { operator: "-", operand: { name: "g" } } } } } } } });
    expect(expression("dili dili aktibo o admin")).toMatchObject({ operator: "o", left: { operator: "dili", operand: { operator: "dili" } } });
  });
  it("retains types, reference parameters, returns and source spans", () => {
    const result = source("buhat walay f(tudlo Estudyante[] klase, tibuok n) { ibalik; } sugod() {}");
    expect(result.errors).toEqual([]);
    expect(result.ast!.globals[0]).toMatchObject({ kind: "FunctionDeclaration", returnType: { kind: "VoidType" }, parameters: [
      { mode: "reference", type: { kind: "ArrayType", elementType: { kind: "UserDefinedType", name: "Estudyante" } } },
      { mode: "value", type: { kind: "PrimitiveType", name: "tibuok" } },
    ], body: { statements: [{ kind: "ReturnStatement", value: null }] }, span: { start: { line: 1, column: 1 } } });
  });
  it.each(["[]", "[1, 2]", "hello()", "dugang(1, f())", "bata.ngalan", "numeros[i + 1]", "tibuok(9.99)", "'A'", "tinuod", "bakak"])("accepts primary %s", text => {
    expect(expression(text)).toBeDefined();
  });
  it.each([
    "matang X = talaan {}; sugod() {}",
    "matang X = Estudyante[]; sugod() { X x; Estudyante[] e; tibuok[] n = []; }",
    "buhat walay f() {} sugod() { f(); ipakita(); {} }",
    "sugod() { kung (tinuod) {} }",
    "sugod() { kung (tinuod) {} kundili {} }",
    "sugod() { kung (tinuod) {} apan kung (bakak) {} apan kung (tinuod) {} }",
    "sugod() { samtang (tinuod) {} alang tibuok i gikan -1 hangtod 2 + 3 {} balik {} hangtod (bakak); }",
    'sugod() { tibuok n = "twenty"; x = 10; dawat(x); ibalik; unknown(1); }',
  ])("accepts optional syntax without semantic checking: %s", text => {
    expect(source(text).errors).toEqual([]);
  });
  it.each([
    "matang X tibuok; sugod() {}", "matang X = talaan { tibuok x }; sugod() {}",
    "matang X = talaan { tibuok x = 1; }; sugod() {}", "matang X = talaan {} sugod() {}",
    "buhat f() {} sugod() {}", "buhat walay f(tibuok) {} sugod() {}", "buhat walay f(tibuok x,) {} sugod() {}",
    "buhat walay[] f() {} sugod() {}", "sugod(tibuok n) {}",
    "sugod() { Estudyante[] = []; }", "sugod() { tibuok n[3]; }", "sugod() { tibuok[][] n; }",
    "sugod() { x = ; }", "sugod() { 5 = x; }", "sugod() { f() = 1; }",
    "sugod() { dawat(10); }", "sugod() { dawat(x, y); }", "sugod() { dawat(x + 1); }",
    "sugod() { kung tinuod {} }", "sugod() { kung (tinuod) {} apan {} }", "sugod() { kung (tinuod) {} kundili kung (bakak) {} }",
    "sugod() { samtang (tinuod) ipakita(); }",
    "sugod() { alang (tibuok i = 0; i < 5; i = i + 1) {} }",
    "sugod() { alang tipik i gikan 1 hangtod 5 {} }", "sugod() { alang tibuok i = 1 hangtod 5 {} }",
    "sugod() { alang tibuok i gikan 1 {} }", "sugod() { balik {} hangtod (tinuod) }",
    "sugod() { balik {} (tinuod); }", "sugod() { ibalik 1 }",
    "sugod() { ipakita(1 +); }", "sugod() { ipakita(+1); }", "sugod() { ipakita([1,]); }",
    "sugod() { ipakita(a < b < c); }", "sugod() { ipakita(a >= b <= c); }",
    "sugod() { ipakita(tibuok()); }", "sugod() { ipakita(x[]); }", "sugod() { ipakita(x.); }",
    "sugod() { ipakita(x[0].a); }", "sugod() { f(1,); }", "sugod() { f(1) }",
    "sugod() {} tibuok extra;",
  ])("rejects malformed grammar: %s", text => {
    const result = source(text);
    expect(result.ast).toBeNull();
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]).toMatchObject({ line: expect.any(Number), column: expect.any(Number), found: expect.any(String) });
  });
  it("recovers and reports later errors after malformed blocks", () => {
    const result = source(readFileSync("samples/parser/07-syntax-errors.sin", "utf8"));
    expect(result.ast).toBeNull();
    expect(result.errors.map(error => error.line)).toEqual([3, 4, 7]);
  });
  it("recovers at declaration and top-level boundaries", () => {
    const result = source("kanunay tibuok MAX; matang X = tibuok; buhat walay f() { x = ; y = ; } sugod() { z = ; }");
    expect(result.errors).toHaveLength(4);
  });
  it("always progresses across bad tokens, braces and EOF", () => {
    for (const text of ["sugod() { ; ; ; }", "sugod() { kanunay tibuok n = 1; }", "} } } sugod() {}", "sugod() { kung ( {}", "sugod() { ipakita(", "buhat walay f( sugod() {}"])
      expect(source(text).errors.length).toBeGreaterThan(0);
  });
  it("resets errors on repeated parsing and rejects invalid EOF streams", () => {
    const parser = new Parser(scan("sugod() { x = ; y = ; }").tokens);
    expect(parser.parse()).toEqual(parser.parse());
    const tokens = scan("sugod() {}").tokens;
    expect(() => parse(tokens.slice(0, -1))).toThrow(TypeError);
    expect(() => parse([...tokens, tokens[tokens.length - 1]!])).toThrow(TypeError);
  });
});
