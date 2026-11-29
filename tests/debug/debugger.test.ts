import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compileSource } from "../../src/compile.js";
import { Debugger } from "../../src/debug/Debugger.js";
import { Interpreter } from "../../src/runtime/Interpreter.js";

const demo = readFileSync("samples/final/debug.sin", "utf8");

// Create a debug session and capture its program output.
function start(source = demo, limit = 1_000) {
  const { program, diagnostics } = compileSource(source);
  expect(diagnostics).toEqual([]);
  if (program === null) throw new Error("Expected a compiled program.");
  const output: string[] = [];
  const interpreter = new Interpreter(program, { read: () => undefined, write: line => output.push(line) }, limit);
  return { debug: new Debugger(interpreter), interpreter, output };
}

describe("source debugger", () => {
  it("traces lines and shows the active function scope and global values", () => {
    const { debug } = start();
    for (const name of ["base", "ihap", "kantidad"]) debug.watch(name);
    expect(debug.start()).toMatchObject({ position: { line: 1, column: 1 } });
    expect(debug.step("into")).toMatchObject({ functionName: "sugod", position: { line: 9 } });
    expect(debug.readWatches()[0]).toEqual({ name: "base", reading: { scope: "global", value: "10" } });
    expect(debug.step("into")).toMatchObject({ position: { line: 10 } });
    expect(debug.readWatches()[1]).toEqual({ name: "ihap", reading: { scope: "local", value: "2" } });
    expect(debug.step("into")).toMatchObject({ functionName: "dugang", position: { line: 4, column: 5 } });
    expect(debug.readWatches()).toEqual([
      { name: "base", reading: { scope: "global", value: "10" } },
      { name: "ihap", reading: null },
      { name: "kantidad", reading: { scope: "local", value: "2" } },
    ]);
    debug.unwatch("kantidad");
    expect(debug.readWatches()).toHaveLength(2);
    expect(debug.step("into")).toMatchObject({ position: { line: 5 } });
    expect(debug.step("into")).toMatchObject({ functionName: "sugod", position: { line: 11 } });
  });

  it("steps over the entire call and updates the caller's watched value", () => {
    const { debug, output } = start();
    debug.watch("ihap");
    debug.start();
    debug.step("over");
    debug.step("over");
    expect(debug.step("over")).toMatchObject({ functionName: "sugod", position: { line: 11 } });
    expect(debug.readWatches()).toEqual([{ name: "ihap", reading: { scope: "local", value: "12" } }]);
    debug.resume();
    expect(output).toEqual(["12"]);
    expect(debug.step("over")).toBeNull();
  });

  it("pauses again when control returns to the same line in a loop", () => {
    const { debug, interpreter } = start("sugod() {\n  samtang (tinuod) {}\n}", 25);
    expect(debug.start()?.position.line).toBe(2);
    expect(debug.step("into")?.position.line).toBe(2);
    debug.resume();
    expect(interpreter.diagnostic).toMatchObject({ code: "RUN_EXECUTION_LIMIT", position: { line: 2 } });
  });
});
