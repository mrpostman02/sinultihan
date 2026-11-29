import { describe, expect, it } from "vitest";
import { compileSource } from "../../src/compile.js";
import { templates, type TemplateName } from "../../src/ide/languageService.js";
import { planTemplate } from "../../src/ide/templateInsertion.js";
import { Interpreter } from "../../src/runtime/Interpreter.js";

// Apply the same source edit that the IDE makes for a template.
function insert(source: string, name: TemplateName, start = source.length, end = start): string {
  const edit = planTemplate(source, name, start, end);
  if (edit.kind !== "insert") throw new Error("Expected a template insertion.");
  return source.slice(0, edit.start) + edit.text + source.slice(edit.end);
}

// Run a program and capture its output.
function run(source: string): string[] {
  const { program, diagnostics } = compileSource(source);
  expect(diagnostics).toEqual([]);
  if (program === null) throw new Error("Expected a runnable program.");
  const output: string[] = [];
  const interpreter = new Interpreter(program, { read: () => undefined, write: line => output.push(line) }, 2_000);
  expect(interpreter.run()).toBeNull();
  return output;
}

describe("IDE template placement", () => {
  it.each(Object.keys(templates) as TemplateName[])("inserts a runnable %s into an empty file", name => {
    run(insert("", name));
  });

  it("puts global declarations before the main block and gives them fresh names", () => {
    const source = "buhat tibuok dugang(tibuok n) { ibalik n; }\nmatang Estudyante = talaan {};\nsugod() {}\n";
    const withFunction = insert(source, "Function");
    const withRecord = insert(withFunction, "Record", withFunction.indexOf("sugod()") + 9);
    expect(withRecord).toMatch(/buhat tibuok dugang2\(.*\)[\s\S]*matang Estudyante2 = talaan[\s\S]*sugod\(\)/);
    run(withRecord);
  });

  it("points to the existing sugod block instead of creating a duplicate", () => {
    const source = "// sugod() is mentioned here\nsugod() { ipakita(1); }";
    expect(planTemplate(source, "Main program", source.length, source.length)).toEqual({
      kind: "mainExists", cursor: source.indexOf("{") + 1,
    });
  });

  it("places a loop inside sugod even when the cursor is outside it", () => {
    const source = "sugod() { ipakita(0); }\n";
    expect(run(insert(source, "For loop"))).toEqual(["0", "1", "2", "3", "4", "5"]);
  });

  it("keeps a statement on the selected blank line inside a function", () => {
    const source = "buhat walay show() {\n    \n}\nsugod() { show(); }";
    const cursor = source.indexOf("    ") + 4;
    const edited = insert(source, "If / else", cursor);
    expect(edited).toContain("show() {\n    kung (tinuod)");
    expect(run(edited)).toEqual(["Tinuod"]);
  });

  it("avoids inserting a statement inside a multiline expression", () => {
    const source = "sugod() {\n    ipakita(\n        \n        0\n    );\n}";
    const cursor = source.indexOf("        ") + 8;
    expect(run(insert(source, "If / else", cursor))).toEqual(["0", "Tinuod"]);
  });

  it("runs while and repeat templates independently of existing variables", () => {
    const source = "sugod() {\n    tibuok ihap = 100;\n    ipakita(ihap);\n}\n";
    const withWhile = insert(source, "While loop");
    expect(run(insert(withWhile, "Repeat until"))).toEqual(["100", "3", "2", "1", "1", "2", "3", "4", "5"]);
  });
});
